/* Yenga Area - video upload client (yau-media.js)
 *
 * Browser-la compress pannitu, compressed MP4 mattum Cloudflare R2-ku anuppum.
 * Dashboard already use panra window.YAU_MEDIA API-yai thirumba kodukkum:
 *   uploadVideo(file, 'post' | 'story')  -> { asset_id, post_image_url, story_media_path, ... }
 *   linkAsset(assetId, { post_id } | { story_id })
 *   cancelAsset(assetId)
 *   playUrl(assetId)                     -> URL for <video src>
 *
 * Needs: window.__sb (Supabase client) - dashboard already sets it.
 */
(function () {
  'use strict';

  // ====== CONFIG (inga mattum maathunga) ======
  var API_BASE = window.YAU_VIDEO_API_BASE || 'https://yenga-area-ulla-varatha--80-s-90-s-kids.vrpaidata.workers.dev';
  var MUXER_SRC = 'https://cdn.jsdelivr.net/npm/mp4-muxer@5.1.3/build/mp4-muxer.js';

  var MAX_SOURCE_BYTES = 150 * 1024 * 1024;   // 150 MiB
  var MAX_STORY_SOURCE_BYTES = 50 * 1024 * 1024; // story source video max 50 MB (then compressed)
  var STORY_MIN_S = 0.5, STORY_MAX_S = 59;
  var MAX_DURATION_S = 179;                   // strict 2m59s maximum
  var MAX_OUTPUT_BYTES = 64 * 1024 * 1024;    // Worker MAX_COMPRESSED_BYTES-oda match aganum
  var MAX_FPS = 30;
  var MAX_SHORT_SIDE = 1080;                  // 1080p cap
  var AUDIO_BPS = 128000;
  var SRC_BPS = Infinity;                    // source bitrate: output kabhi idha vida adhigam aagaadhu
  var CAP_SHORT = MAX_SHORT_SIDE;            // reel (<60s) => 720p cap
  var STORE_RATIO = 0.15;                     // stored size = 15% of source (85% reduction), unless the quality floor needs more
  var REEL_RATIO = 0.45;                     // reel: source size-oda 45% (55% kuraivu), quality floor-ku keezhe pogaadhu
  var LOW_SHORT_SIDE = 480;   // low rendition (slow networks)
  var LOW_VIDEO_BPS = 800000;
  var PLAYBACK_RATE = 1;                      // 1 = safest. 2 vachaa vegama aagum, aana frame drop aagalaam
  var KEEP_ORIGINAL = true;                   // post videos are already compressed by the Studio; do not convert them a second time
  var SKIP_IF_ALREADY_SMALL = true;           // already kammi bitrate MP4 na compress pannaadhe

  // Quality floor: do not chase a file-size target below these bitrates.
  // These are conservative starting points, not a guarantee of perceptual quality.
  // Quality-first ladder (egress is free; storage is protected by 7-day / 24-hour expiry).
  function minimumQualityBps(shortSide) {
    if (shortSide >= 1000) return 3000000; // 1080p
    if (shortSide >= 700) return 1500000;  // 720p
    return 800000;
  }

  var HQ = false;
  function targetVideoBps(shortSide) {
    if (shortSide >= 1000) return 6000000;
    if (shortSide >= 700) return 3500000;
    return 1800000;
  }

  // Calculate video bitrate from the requested total output size.
  // Audio and a small muxing allowance are deducted before encoding.
  function bitrateForTarget(targetBytes, duration, hasAudio, shortSide) {
    var totalBps = Math.floor((targetBytes * 8) / duration);
    var audioBps = hasAudio ? AUDIO_BPS : 0;
    var muxAllowance = 24000;
    var videoBps = totalBps - audioBps - muxAllowance;
    var minimum = minimumQualityBps(shortSide);
    if (!isFinite(videoBps) || videoBps < minimum) return null;
    return Math.min(targetVideoBps(shortSide), videoBps, Math.max(1, SRC_BPS * 0.9 - audioBps));
  }

  // ====== tiny UI (progress) ======
  var ui = null;
  function showProgress(text, pct) {
    if (window.YAU_MEDIA && window.YAU_MEDIA.onProgress) {
      try { window.YAU_MEDIA.onProgress(text, pct); } catch (e) {}
      return;
    }
    if (!ui) {
      ui = document.createElement('div');
      ui.style.cssText = 'position:fixed;left:12px;right:12px;bottom:14px;z-index:99999;background:#10282a;color:#fff;' +
        'border-radius:14px;padding:12px 14px;font:600 14px system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.35)';
      ui.innerHTML = '<div class="t"></div><div style="height:6px;border-radius:4px;background:#ffffff33;margin-top:8px;overflow:hidden">' +
        '<div class="b" style="height:100%;width:0;background:#f5c518;transition:width .2s"></div></div>';
      document.body.appendChild(ui);
    }
    ui.querySelector('.t').textContent = text;
    ui.querySelector('.b').style.width = Math.max(0, Math.min(100, pct || 0)) + '%';
  }
  function hideProgress() {
    if (window.YAU_MEDIA && window.YAU_MEDIA.onProgress) {
      try { window.YAU_MEDIA.onProgress('', -1); } catch (e) {}
      return;
    }
    if (ui && ui.parentNode) ui.parentNode.removeChild(ui);
    ui = null;
  }

  // ONE continuous counter 0 -> 100 for the whole job (prepare + compress + upload).
  // Never goes backwards, and 100% is shown only after the video is safely in R2.
  var lastPct = 0;
  function setP(pct) {
    pct = Math.max(lastPct, Math.min(99, Math.round(pct)));
    lastPct = pct;
    showProgress('வீடியோ பதிவேற்றம்… ' + pct + '%', pct);
  }

  // User-ku theriyura message mattum inga. Technical details engayum kaatta koodathu.
  var MSG = {
    GENERIC: 'வீடியோவை பதிவேற்ற முடியவில்லை. சிறிது நேரம் கழித்து மீண்டும் முயற்சிக்கவும்.',
    LOGIN: 'முதலில் உள்நுழையுங்கள்.',
    NOT_VIDEO: 'வீடியோ கோப்பை மட்டும் தேர்வு செய்யவும்.',
    UNREADABLE: 'இந்த வீடியோவைத் திறக்க முடியவில்லை. வேறு வீடியோவை முயற்சிக்கவும்.',
    TOO_BIG: 'வீடியோ 150 MB-க்கு கீழே இருக்க வேண்டும்.',
    TOO_LONG: 'வீடியோ அதிகபட்சம் 179 வினாடிகள் (2 நிமிடம் 59 வினாடிகள்) மட்டுமே இருக்க வேண்டும்.',
    STORY_LEN: 'ஸ்டோரி வீடியோ அதிகபட்சம் 59 வினாடிகள் இருக்க வேண்டும்.',
    STORY_BIG: 'ஸ்டோரி வீடியோ 50 MB-க்கு கீழே இருக்க வேண்டும்.',
    TOO_LARGE_OUT: 'இந்த வீடியோ மிகப் பெரியது. சிறிய வீடியோவை முயற்சிக்கவும்.',
    UNSUPPORTED: 'இந்த போனில் இந்த வீடியோவை பாதுகாப்பாக மாற்ற முடியவில்லை. MP4 வீடியோவை முயற்சிக்கவும்.',
    NETWORK: 'இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.',
    QUOTA: 'இன்றைய வீடியோ வரம்பு முடிந்துவிட்டது. நாளை மீண்டும் முயற்சிக்கவும்.',
    EXPIRED: 'இந்த வீடியோவின் காலம் முடிந்துவிட்டது.'
  };
  var CODE_TO_MSG = {
    NO_SB: 'LOGIN', NO_SESSION: 'LOGIN', AUTH_REQUIRED: 'LOGIN', AUTH_INVALID: 'LOGIN',
    UNSUPPORTED_MEDIA: 'NOT_VIDEO', UNREADABLE: 'UNREADABLE',
    SOURCE_TOO_LARGE: 'TOO_BIG', VIDEO_TOO_LONG: 'TOO_LONG', VIDEO_TOO_SHORT: 'STORY_LEN', STORY_TOO_LARGE: 'STORY_BIG',
    COMPRESSED_TOO_LARGE: 'TOO_LARGE_OUT', BITRATE_TOO_HIGH: 'TOO_LARGE_OUT',
    NO_H264: 'UNSUPPORTED', NO_WEBCODECS: 'UNSUPPORTED', NO_AAC: 'UNSUPPORTED',
    NETWORK: 'NETWORK', QUOTA_REJECTED: 'QUOTA',
    VIDEO_EXPIRED: 'EXPIRED', ASSET_NOT_FOUND: 'EXPIRED'
  };

  function fail(code) {
    var e = new Error(MSG[CODE_TO_MSG[code]] || MSG.GENERIC);
    e.code = code;
    return e;
  }

  // Edha error vandhaalum user-ku friendly message mattum
  function friendly(err) {
    if (err && err.code && CODE_TO_MSG[err.code]) return err;
    try { console.debug('[yau-media]', err); } catch (x) {}
    return fail('GENERIC');
  }

  // ====== helpers ======
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = function () { reject(fail('MUXER_LOAD')); };
      document.head.appendChild(s);
    });
  }

  async function authHeader() {
    var sb = window.__sb;
    if (!sb) throw fail('NO_SB');
    var r = await sb.auth.getSession();
    var token = r && r.data && r.data.session && r.data.session.access_token;
    if (!token) throw fail('NO_SESSION');
    return 'Bearer ' + token;
  }


  // Same-browser recovery cache: only post videos are retained locally.
  // IndexedDB is best-effort; browsers may evict it or users may clear app data.
  var LOCAL_DB = 'yau-video-recovery-v1';
  var LOCAL_STORE = 'post-videos';
  var localObjectUrls = {};

  function openLocalDb() {
    return new Promise(function (resolve, reject) {
      if (!('indexedDB' in window)) return reject(new Error('INDEXEDDB_UNAVAILABLE'));
      var req = indexedDB.open(LOCAL_DB, 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(LOCAL_STORE)) {
          db.createObjectStore(LOCAL_STORE, { keyPath: 'asset_id' });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('INDEXEDDB_OPEN_FAILED')); };
    });
  }

  async function currentUserId() {
    var sb = window.__sb;
    if (!sb) return null;
    var r = await sb.auth.getUser();
    return r && r.data && r.data.user ? r.data.user.id : null;
  }

  async function saveLocalPostVideo(assetId, blob) {
    try {
      var ownerId = await currentUserId();
      if (!ownerId || !assetId || !blob) return false;
      var db = await openLocalDb();
      await new Promise(function (resolve, reject) {
        var tx = db.transaction(LOCAL_STORE, 'readwrite');
        tx.objectStore(LOCAL_STORE).put({
          asset_id: assetId,
          owner_id: ownerId,
          created_at: Date.now(),
          expires_at: Date.now() + 15 * 24 * 60 * 60 * 1000,
          blob: blob
        });
        tx.oncomplete = resolve;
        tx.onerror = function () { reject(tx.error || new Error('INDEXEDDB_WRITE_FAILED')); };
        tx.onabort = function () { reject(tx.error || new Error('INDEXEDDB_WRITE_ABORTED')); };
      });
      db.close();
      return true;
    } catch (e) {
      // Local recovery is optional; a successful R2 upload must remain successful.
      console.warn('[YAU_MEDIA] Local recovery cache unavailable:', e);
      return false;
    }
  }

  async function getLocalPostVideo(assetId) {
    try {
      var ownerId = await currentUserId();
      if (!ownerId) return null;
      var db = await openLocalDb();
      var row = await new Promise(function (resolve, reject) {
        var tx = db.transaction(LOCAL_STORE, 'readonly');
        var req = tx.objectStore(LOCAL_STORE).get(assetId);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error); };
      });
      db.close();
      if (!row) return null;
      if (row.owner_id !== ownerId) return null;
      if (!row.expires_at || row.expires_at <= Date.now()) {
        await deleteLocalPostVideo(assetId);
        return null;
      }
      // Use local recovery only after the 7-day R2 delivery window ends.
      if (!row.created_at || Date.now() < row.created_at + 7 * 24 * 60 * 60 * 1000) return null;
      if (localObjectUrls[assetId]) return localObjectUrls[assetId];
      localObjectUrls[assetId] = URL.createObjectURL(row.blob);
      return localObjectUrls[assetId];
    } catch (e) {
      return null;
    }
  }

  async function deleteLocalPostVideo(assetId) {
    try {
      var db = await openLocalDb();
      await new Promise(function (resolve) {
        var tx = db.transaction(LOCAL_STORE, 'readwrite');
        tx.objectStore(LOCAL_STORE).delete(assetId);
        tx.oncomplete = resolve;
        tx.onerror = resolve;
      });
      db.close();
    } catch (e) {}
    if (localObjectUrls[assetId]) {
      URL.revokeObjectURL(localObjectUrls[assetId]);
      delete localObjectUrls[assetId];
    }
  }

  async function cleanupLocalPostVideos() {
    try {
      var ownerId = await currentUserId();
      if (!ownerId) return; // Do not erase a user's cache just because they are logged out.
      var db = await openLocalDb();
      var rows = await new Promise(function (resolve, reject) {
        var tx = db.transaction(LOCAL_STORE, 'readonly');
        var req = tx.objectStore(LOCAL_STORE).getAll();
        req.onsuccess = function () { resolve(req.result || []); };
        req.onerror = function () { reject(req.error); };
      });
      var expired = rows.filter(function (row) {
        return !row.expires_at || row.expires_at <= Date.now();
      });
      db.close();
      for (var i = 0; i < expired.length; i++) {
        await deleteLocalPostVideo(expired[i].asset_id);
      }
    } catch (e) {}
  }

  async function api(path, body) {
    var res = await fetch(API_BASE + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'Authorization': await authHeader() },
      body: JSON.stringify(body || {})
    });
    var data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) throw fail((data && data.error) || 'REQUEST_FAILED');
    return data;
  }

  function probeVideo(file) {
    return new Promise(function (resolve, reject) {
      var v = document.createElement('video');
      var url = URL.createObjectURL(file);
      var settled = false;
      var timer = setTimeout(function () { finish(fail('UNREADABLE')); }, 15000);
      function finish(error, info) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        v.onloadedmetadata = null;
        v.onerror = null;
        v.removeAttribute('src');
        v.load();
        URL.revokeObjectURL(url);
        if (error) reject(error); else resolve(info);
      }
      v.preload = 'metadata';
      v.muted = true;
      v.onloadedmetadata = function () {
        // Camera recordings (webm) report Infinity until the player seeks to the end.
        if (v.duration === Infinity) {
          v.ondurationchange = function () { if (isFinite(v.duration)) { v.ondurationchange = null; v.onloadedmetadata(); } };
          v.currentTime = 1e101;
          return;
        }
        var info = { duration: Number(v.duration), width: Number(v.videoWidth), height: Number(v.videoHeight) };
        if (!isFinite(info.duration) || info.duration < STORY_MIN_S || !info.width || !info.height) {
          finish(fail('UNREADABLE'));
          return;
        }
        finish(null, info);
      };
      v.onerror = function () { finish(fail('UNREADABLE')); };
      v.src = url;
    });
  }

  function canCompress() {
    return typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined' &&
      typeof AudioEncoder !== 'undefined' && typeof AudioData !== 'undefined';
  }

  function even(n) { return Math.max(2, Math.round(n / 2) * 2); }

  function outputSize(w, h) {
    var short = Math.min(w, h), long = Math.max(w, h);
    var scale = Math.min(1, CAP_SHORT / short, 1920 / long);
    return { w: even(w * scale), h: even(h * scale), short: Math.min(even(w * scale), even(h * scale)) };
  }

  function lowSize(w, h) {
    var short = Math.min(w, h), long = Math.max(w, h);
    var scale = Math.min(1, LOW_SHORT_SIDE / short, 854 / long);
    return { w: even(w * scale), h: even(h * scale) };
  }

  async function pickLowCodec(w, h) {
    var candidates = ['avc1.42001f', 'avc1.4d001f', 'avc1.42E01E'];
    for (var i = 0; i < candidates.length; i++) {
      var cfg = { codec: candidates[i], width: w, height: h, bitrate: LOW_VIDEO_BPS, framerate: MAX_FPS, avc: { format: 'avc' } };
      try {
        var sup = await VideoEncoder.isConfigSupported(cfg);
        if (sup && sup.supported) return cfg;
      } catch (e) {}
    }
    return null;
  }

  async function pickVideoCodec(w, h, bps, fps) {
    var candidates = ['avc1.640028', 'avc1.4d0028', 'avc1.42001f', 'avc1.42E01E'];
    for (var i = 0; i < candidates.length; i++) {
      var cfg = { codec: candidates[i], width: w, height: h, bitrate: bps, framerate: fps, latencyMode: 'quality', bitrateMode: 'variable', avc: { format: 'avc' } };
      try {
        var s = await VideoEncoder.isConfigSupported(cfg);
        if (s && s.supported) return cfg;
      } catch (e) {}
    }
    throw fail('NO_H264');
  }

  // Audio: decode whole audio track -> AAC. Failure aana null (video-only).
  async function decodeAudio(file) {
    try {
      var buf = await file.arrayBuffer();
      var ctx = new OfflineAudioContext(2, 1, 44100);
      var audio = await ctx.decodeAudioData(buf);
      return audio;
    } catch (e) {
      return null;
    }
  }

  // ====== safety checks: sound irundhu black screen varakkoodaadhu ======
  // Only H.264 plays everywhere. Phones often record HEVC inside .mp4.
  async function isH264(file) {
    try {
      var b = new Uint8Array(await file.arrayBuffer());
      for (var i = 0; i + 20 < b.length; i++) {
        // 'stsd' box -> first sample entry name
        if (b[i] === 115 && b[i + 1] === 116 && b[i + 2] === 115 && b[i + 3] === 100) {
          var name = String.fromCharCode(b[i + 16], b[i + 17], b[i + 18], b[i + 19]);
          if (name === 'avc1' || name === 'avc3') return true;
        }
      }
    } catch (e) {}
    return false;
  }

  // Brightest of three frames (0-255). -1 = the picture cannot be decoded.
  function pictureLevel(blob) {
    return new Promise(function (resolve) {
      var v = document.createElement('video'), url = URL.createObjectURL(blob), best = -1, at = [0.2, 0.5, 0.8], i = 0, over = false;
      var timer = setTimeout(function () { end(); }, 15000);
      function end() {
        if (over) return; over = true; clearTimeout(timer);
        v.removeAttribute('src'); v.load(); v.remove(); URL.revokeObjectURL(url);
        resolve(best);
      }
      function next() {
        if (i >= at.length) return end();
        v.currentTime = (isFinite(v.duration) ? v.duration : 2) * at[i++];
      }
      v.muted = true; v.playsInline = true; v.preload = 'auto';
      v.style.cssText = 'position:fixed;left:0;top:0;width:4px;height:4px;opacity:.02;pointer-events:none;z-index:-1';
      v.onerror = end;
      v.onloadeddata = function () { if (!v.videoWidth) return end(); next(); };
      v.onseeked = function () {
        setTimeout(function () {
          if (over) return;
          try {
            var c = document.createElement('canvas'); c.width = c.height = 32;
            var g = c.getContext('2d', { willReadFrequently: true });
            g.drawImage(v, 0, 0, 32, 32);
            var d = g.getImageData(0, 0, 32, 32).data, max = 0;
            for (var k = 0; k < d.length; k += 4) max = Math.max(max, (d[k] + d[k + 1] + d[k + 2]) / 3);
            best = Math.max(best, max);
          } catch (e) {}
          next();
        }, 100);
      };
      document.body.appendChild(v);
      v.src = url;
    });
  }

  // True when the converted video lost the picture that the source had.
  async function lostPicture(out, sourceLevel) {
    var level = await pictureLevel(out);
    return level < 0 || (level < 24 && sourceLevel > 48);
  }

  // ====== compression ======
  async function compress(file, info, targetBytes, onPct) {
    if (!window.Mp4Muxer) await loadScript(MUXER_SRC);
    if (!window.Mp4Muxer) throw fail('MUXER_LOAD');

    var size = outputSize(info.width, info.height);
    var audioBuf = await decodeAudio(file);
    // decodeAudioData failure is ambiguous (no audio track OR unsupported source audio).
    // Caller may fall back to the original MP4; never silently publish a muted re-encode.
    if (!audioBuf) return null;
    var bps = bitrateForTarget(targetBytes, info.duration, true, size.short);
    if (!bps) return null; // requested size would force bitrate below the quality floor
    var vcfg = await pickVideoCodec(size.w, size.h, bps, MAX_FPS);

    var channels = audioBuf ? Math.min(2, audioBuf.numberOfChannels) : 0;
    var sampleRate = audioBuf ? audioBuf.sampleRate : 44100;
    var acfg = null;

    if (audioBuf) {
      acfg = { codec: 'mp4a.40.2', sampleRate: sampleRate, numberOfChannels: channels, bitrate: AUDIO_BPS };
      var asup = await AudioEncoder.isConfigSupported(acfg).catch(function () { return null; });
      if (!asup || !asup.supported) return null; // AAC support illai; original MP4 fallback use pannuvom
    }

    var target = new Mp4Muxer.ArrayBufferTarget();
    var muxerOpts = {
      target: target,
      video: { codec: 'avc', width: size.w, height: size.h },
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset'
    };
    if (audioBuf) muxerOpts.audio = { codec: 'aac', numberOfChannels: channels, sampleRate: sampleRate };
    var muxer = new Mp4Muxer.Muxer(muxerOpts);

    // ---- low (480p) rendition, encoded in the same pass; failure never breaks the main video ----
    var lowFailed = false, lowOut = null, lowMuxer = null, lowTarget = null, lvenc = null, lowCanvas = null, lg = null;
    var lsz = lowSize(info.width, info.height);
    try {
      var lcfg = (lsz.w * lsz.h < size.w * size.h) ? await pickLowCodec(lsz.w, lsz.h) : null;
      if (lcfg) {
        lowTarget = new Mp4Muxer.ArrayBufferTarget();
        var lopts = {
          target: lowTarget,
          video: { codec: 'avc', width: lsz.w, height: lsz.h },
          fastStart: 'in-memory',
          firstTimestampBehavior: 'offset'
        };
        if (audioBuf) lopts.audio = { codec: 'aac', numberOfChannels: channels, sampleRate: sampleRate };
        lowMuxer = new Mp4Muxer.Muxer(lopts);
        lvenc = new VideoEncoder({
          output: function (chunk, meta) { try { lowMuxer.addVideoChunk(chunk, meta); } catch (e) { lowFailed = true; } },
          error: function () { lowFailed = true; }
        });
        lvenc.configure(lcfg);
        lowCanvas = document.createElement('canvas');
        lowCanvas.width = lsz.w; lowCanvas.height = lsz.h;
        lg = lowCanvas.getContext('2d', { alpha: false });
      }
    } catch (lowSetupError) {
      lowFailed = true; lvenc = null; lowMuxer = null;
    }

    var encError = null;
    var venc = new VideoEncoder({
      output: function (chunk, meta) { muxer.addVideoChunk(chunk, meta); },
      error: function (e) { encError = e; }
    });
    venc.configure(vcfg);

    var aenc = null;
    if (audioBuf) {
      aenc = new AudioEncoder({
        output: function (chunk, meta) {
          muxer.addAudioChunk(chunk, meta);
          if (lowMuxer && !lowFailed) { try { lowMuxer.addAudioChunk(chunk, meta); } catch (e) { lowFailed = true; } }
        },
        error: function (e) { encError = e; }
      });
      aenc.configure(acfg);
    }

    // ---- audio encode (interleaved with video so the MP4 is properly muxed) ----
    var audioTotal = audioBuf ? audioBuf.length : 0, audioOff = 0;
    function pumpAudio(untilSec) {
      if (!audioBuf || !aenc) return;
      var limit = Math.min(audioTotal, Math.floor(untilSec * sampleRate));
      var step = Math.floor(sampleRate / 2); // 0.5 sec chunks
      while (audioOff < limit) {
        var n = Math.min(step, audioTotal - audioOff);
        var planar = new Float32Array(n * channels);
        for (var c = 0; c < channels; c++) {
          planar.set(audioBuf.getChannelData(c).subarray(audioOff, audioOff + n), c * n);
        }
        var ad = new AudioData({
          format: 'f32-planar', sampleRate: sampleRate, numberOfFrames: n,
          numberOfChannels: channels, timestamp: Math.round(audioOff / sampleRate * 1e6), data: planar
        });
        aenc.encode(ad);
        ad.close();
        audioOff += n;
      }
    }

    // ---- video encode (frames from a <video> element) ----
    var url = URL.createObjectURL(file);
    var video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.playbackRate = PLAYBACK_RATE;
    // IMPORTANT: attach to DOM. A detached video often draws BLACK frames on mobile.
    video.style.cssText = 'position:fixed;left:0;top:0;width:4px;height:4px;opacity:.02;pointer-events:none;z-index:-1';
    video.setAttribute('playsinline', '');
    document.body.appendChild(video);
    video.src = url;

    var canvas = document.createElement('canvas');
    canvas.width = size.w; canvas.height = size.h;
    var g = canvas.getContext('2d', { alpha: false, willReadFrequently: false });
    g.imageSmoothingQuality = 'high';
    var probe = document.createElement('canvas');
    probe.width = 16; probe.height = 16;
    var pg = probe.getContext('2d', { willReadFrequently: true });
    var sameSize = size.w === info.width && size.h === info.height;
    var litSamples = 0, darkSamples = 0;
    function sampleLuma() {
      try {
        pg.drawImage(canvas, 0, 0, 16, 16);
        var d = pg.getImageData(0, 0, 16, 16).data, t = 0;
        for (var i = 0; i < d.length; i += 4) t += d[i] + d[i + 1] + d[i + 2];
        if (t > 200) litSamples++; else darkSamples++;
      } catch (e) {}
    }

    try {
      await new Promise(function (res, rej) {
        video.onloadeddata = res;
        video.onerror = function () { rej(fail('UNREADABLE')); };
      });

      var firstMedia = null, lastMedia = -1, nextKeep = 0, frameCount = 0;
      var minGap = 1 / MAX_FPS;
      var lastActivity = Date.now();
      var finished = false;

      await new Promise(function (resolve, reject) {
        var watchdog = setInterval(function () {
          if (Date.now() - lastActivity > 20000) {
            clearInterval(watchdog);
            reject(fail('STALLED'));
          }
        }, 2000);

        function done() { if (!finished) { finished = true; clearInterval(watchdog); resolve(); } }
        function failNow(e) { if (!finished) { finished = true; clearInterval(watchdog); reject(e); } }

        video.onended = done;
        video.onerror = function () { failNow(fail('UNREADABLE')); };

        async function onFrame(now, meta) {
          try {
            lastActivity = Date.now();
            if (encError) throw encError;
            var t = meta.mediaTime;
            if (firstMedia === null) firstMedia = t;
            var rel = t - firstMedia;

            if (t > lastMedia && rel >= nextKeep - 0.004) {
              pumpAudio(rel + 1);
              var frame = null;
              // check for black frames on the direct path too
              if (sameSize && frameCount % 15 === 0) { g.drawImage(video, 0, 0, size.w, size.h); sampleLuma(); }
              if (sameSize) {
                try { frame = new VideoFrame(video, { timestamp: Math.round(rel * 1e6) }); } catch (e) { frame = null; }
              }
              if (!frame) {
                g.drawImage(video, 0, 0, size.w, size.h);
                if (frameCount % 15 === 0) sampleLuma();
                frame = new VideoFrame(canvas, { timestamp: Math.round(rel * 1e6) });
              }
              venc.encode(frame, { keyFrame: frameCount % (MAX_FPS * 2) === 0 });
              frame.close();
              if (lvenc && !lowFailed) {
                try {
                  lg.drawImage(video, 0, 0, lsz.w, lsz.h);
                  var lf = new VideoFrame(lowCanvas, { timestamp: Math.round(rel * 1e6) });
                  lvenc.encode(lf, { keyFrame: frameCount % (MAX_FPS * 2) === 0 });
                  lf.close();
                } catch (le) { lowFailed = true; }
              }
              frameCount++;
              nextKeep = rel + minGap;
              lastMedia = t;
              onPct(Math.min(100, (t / info.duration) * 100));
            }

            // Encoder pinthangina video-vai nirutthu
            if (venc.encodeQueueSize > 12) {
              video.pause();
              while (venc.encodeQueueSize > 4) {
                await new Promise(function (r) { venc.addEventListener('dequeue', r, { once: true }); });
              }
              if (!video.ended) await video.play();
            }
            if (!video.ended) video.requestVideoFrameCallback(onFrame);
            else done();
          } catch (e) { failNow(e); }
        }

        video.requestVideoFrameCallback(onFrame);
        video.play().catch(function () {
          failNow(fail('PLAY_BLOCKED'));
        });
      });

      pumpAudio(Infinity);
      if (aenc) { await aenc.flush(); aenc.close(); }
      await venc.flush();
      venc.close();
      if (encError) throw encError;
      // Every sampled frame was pure black -> the browser gave us blank frames. Never upload that.
      if (litSamples === 0 && darkSamples >= 3) throw fail('BLACK_FRAMES');
      muxer.finalize();
      if (lvenc && lowMuxer && !lowFailed) {
        try {
          await lvenc.flush();
          lvenc.close();
          lowMuxer.finalize();
          if (!lowFailed && lowTarget.buffer && lowTarget.buffer.byteLength > 0) {
            lowOut = new Blob([lowTarget.buffer], { type: 'video/mp4' });
          }
        } catch (le2) { lowOut = null; }
      }
    } finally {
      try { if (lvenc && lvenc.state !== 'closed') lvenc.close(); } catch (e) {}
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
      video.load();
      if (video.parentNode) video.parentNode.removeChild(video);
    }

    var outBlob = new Blob([target.buffer], { type: 'video/mp4' });
    if (lowOut && lowOut.size > 0 && lowOut.size < outBlob.size) outBlob.lowBlob = lowOut;
    return outBlob;
  }

  // ====== upload (progress-oda) ======
  function putWithProgress(url, blob, onPct) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open('PUT', url);
      x.setRequestHeader('Content-Type', 'video/mp4');
      x.upload.onprogress = function (e) { if (e.lengthComputable) onPct((e.loaded / e.total) * 100); };
      x.onload = function () {
        var data = null;
        try { data = JSON.parse(x.responseText); } catch (e) {}
        if (x.status >= 200 && x.status < 300) resolve(data);
        else reject(fail((data && data.error) || 'UPLOAD_FAILED'));
      };
      x.onerror = function () { reject(fail('NETWORK')); };
      x.send(blob);
    });
  }

  // ====== thumbnail (poster frame) ======
  // Grabs a frame ~1s in, makes a small JPEG, stores it in the public post-photos bucket
  // at <userId>/vt-<assetId>.jpg. Best-effort: a failure never blocks the video post.
  function makeThumb(file) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(file), v = document.createElement('video'), done = false, tries = [], ti = 0, t;
      function end(b) {
        if (done) return; done = true; clearTimeout(t);
        try { URL.revokeObjectURL(url); } catch (e) {}
        try { v.removeAttribute('src'); v.load(); } catch (e) {}
        try { if (v.parentNode) v.parentNode.removeChild(v); } catch (e) {}
        resolve(b || null);
      }
      function next() {
        if (ti >= tries.length) return end(null);
        try { v.currentTime = Math.min(tries[ti++], Math.max(0, (v.duration || 2) - 0.05)); } catch (e) { end(null); }
      }
      t = setTimeout(function () { end(null); }, 15000);
      v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
      v.style.cssText = 'position:fixed;left:0;top:0;width:4px;height:4px;opacity:.02;pointer-events:none;z-index:-1';
      document.body.appendChild(v);
      v.src = url;
      v.onerror = function () { end(null); };
      v.onloadeddata = function () {
        var D = isFinite(v.duration) ? v.duration : 2, cover = window.__yauCoverT;
        window.__yauCoverT = null;
        tries = [cover, D * 0.1, 1, D * 0.3, D * 0.5].filter(function (x) { return typeof x === 'number' && x >= 0; });
        next();
      };
      v.onseeked = function () {
        setTimeout(function () {
          if (done) return;
          try {
            var k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight, 1));
            var c = document.createElement('canvas');
            c.width = Math.max(2, Math.round(v.videoWidth * k));
            c.height = Math.max(2, Math.round(v.videoHeight * k));
            var g = c.getContext('2d');
            g.drawImage(v, 0, 0, c.width, c.height);
            var d = g.getImageData(0, 0, c.width, c.height).data, sum = 0, n = 0;
            for (var i = 0; i < d.length; i += 400) { sum += d[i] + d[i + 1] + d[i + 2]; n++; }
            // Skip black frames: try the next candidate time; keep the last one if all are dark.
            if (sum / n / 3 > 14 || ti >= tries.length) c.toBlob(function (b) { end(b); }, 'image/jpeg', 0.85);
            else next();
          } catch (e) { end(null); }
        }, 150);
      };
    });
  }

  function thumbErr(e) {
    try { if (window.YAU_MEDIA && window.YAU_MEDIA.onThumbError) window.YAU_MEDIA.onThumbError(e); } catch (x) {}
  }

  async function uploadThumb(file, assetId) {
    try {
      var sb = window.__sb, uid = await currentUserId();
      if (!sb || !uid || !assetId) return;
      var b = await makeThumb(file);
      if (!b) { thumbErr({ message: 'frame capture failed' }); return; }
      var r = await sb.storage.from('post-photos').upload(uid + '/vt-' + assetId + '.jpg', b, {
        upsert: false, contentType: 'image/jpeg', cacheControl: '31536000'
      });
      // upsert:false = plain INSERT, same as normal photo posts (upsert needs an extra UPDATE policy).
      if (r && r.error) {
        console.warn('[YAU_MEDIA] thumbnail upload failed:', r.error.message || r.error);
        thumbErr(r.error);
      }
    } catch (e) { console.warn('[YAU_MEDIA] thumbnail skipped', e); thumbErr(e); }
  }

  // ====== public: uploadVideo ======
  async function uploadVideo(file, kind) {
    if (!file || !/^video\//i.test(file.type || '')) throw fail('UNSUPPORTED_MEDIA');
    if (kind !== 'post' && kind !== 'story') throw fail('INVALID_MEDIA_KIND');
    if (kind === 'story' && file.size > MAX_STORY_SOURCE_BYTES) throw fail('STORY_TOO_LARGE');
    if (file.size > MAX_SOURCE_BYTES) throw fail('SOURCE_TOO_LARGE');

    try {
      lastPct = 0; setP(1);
      var info = await probeVideo(file);
      if (!isFinite(info.duration) || info.duration < (kind === 'story' ? STORY_MIN_S : 1)) throw fail('UNREADABLE');
      if (info.duration > MAX_DURATION_S) throw fail('VIDEO_TOO_LONG');
      if (kind === 'story' && (info.duration < STORY_MIN_S || info.duration > STORY_MAX_S)) {
        throw fail('VIDEO_TOO_SHORT');
      }

      var sourceBps = (file.size * 8) / info.duration;
      SRC_BPS = sourceBps;
      HQ = info.duration < 60;
      AUDIO_BPS = 128000;
      // R2 size rule: stored file = 15% of source (85% less). If that would push bitrate under the
      // quality floor, the floor wins (quality is never sacrificed). Max 64 MiB.
      // Resolution follows that budget so bitrate stays clean instead of squeezing 1080p.
      var wantBytes = Math.min(Math.floor(MAX_OUTPUT_BYTES * 0.9), Math.floor(file.size * STORE_RATIO));
      var budgetBps = Math.floor((wantBytes * 8) / info.duration) - AUDIO_BPS - 24000;
      CAP_SHORT = budgetBps >= 4300000 ? MAX_SHORT_SIDE : 720; // never below 720p (sources smaller than that stay native)
      var outSize = outputSize(info.width, info.height);
      var targetBps = targetVideoBps(outSize.short);
      var isMp4 = /^video\/mp4$/i.test(file.type);
      // Untouched originals are uploaded only when every device can show them.
      var playsAnywhere = isMp4 && await isH264(file);
      var sourceLevel = await pictureLevel(file);
      var isReelLen = info.duration < 60; // 59s kulla = Reel => compress, aana high-quality bitrate
      var belowFloor = sourceBps <= (minimumQualityBps(outSize.short) + AUDIO_BPS + 24000) * 1.15;
      var alreadySmall = playsAnywhere &&
        ((KEEP_ORIGINAL && kind === 'post') || (SKIP_IF_ALREADY_SMALL && belowFloor)) && file.size <= MAX_OUTPUT_BYTES &&
        Math.max(info.width, info.height) <= 1920 && Math.min(info.width, info.height) <= MAX_SHORT_SIDE;

      var blob;
      if (alreadySmall) {
        // Already compliant MP4: avoid needless re-encoding and preserve its quality.
        blob = file;
        setP(70);
      } else {
        if (!canCompress()) {
          // On browsers without WebCodecs, preserve a compliant MP4 unchanged.
          var canKeepOriginal = playsAnywhere &&
            file.size > 0 && file.size <= MAX_OUTPUT_BYTES &&
            Math.max(info.width, info.height) <= 1920 &&
            Math.min(info.width, info.height) <= MAX_SHORT_SIDE;
          if (!canKeepOriginal) throw fail('NO_WEBCODECS');
          blob = file;
          setP(70);
        } else {

        // First target: 85% reduction. Second target: 75% reduction.
        // Each attempt respects a resolution-based minimum video bitrate.
        var hqBytes = Math.floor(((targetVideoBps(outSize.short) + AUDIO_BPS + 24000) * info.duration) / 8);
        var floorBytes = Math.ceil(((minimumQualityBps(outSize.short) + AUDIO_BPS + 24000) * info.duration) / 8);
        var targets = [Math.min(Math.floor(MAX_OUTPUT_BYTES * 0.9), hqBytes, Math.max(Math.floor(file.size * STORE_RATIO), floorBytes))];
        blob = null;

        // Reel: 45% kuraikka bitrate quality floor-ku keezhe poguthu na (romba chinna video),
        // blurry aagaama original MP4-ai appadiye vachukko.
        if (playsAnywhere && bitrateForTarget(targets[0], info.duration, true, outSize.short) === null &&
            file.size <= MAX_OUTPUT_BYTES && Math.max(info.width, info.height) <= 1920 &&
            Math.min(info.width, info.height) <= MAX_SHORT_SIDE) {
          blob = file;
          targets = [];
          setP(70);
        }

        for (var attempt = 0; attempt < targets.length; attempt++) {
          var candidate = null;
          try {
            candidate = await compress(file, info, targets[attempt], function (p) {
              setP(3 + p * 0.67);
            });
          } catch (encodeError) {
            // Compression failure must not create a silent/corrupt video.
            console.warn('[YAU_MEDIA] compression attempt failed; trying safe fallback', encodeError);
          }

          if (candidate && await lostPicture(candidate, sourceLevel)) candidate = null;

          if (
            candidate &&
            candidate.size > 0 &&
            candidate.size <= Math.min(MAX_OUTPUT_BYTES, Math.floor(targets[attempt] * 1.12)) &&
            (candidate.size < file.size || !playsAnywhere)
          ) {
            blob = candidate;
            break;
          }
        }

        // 85% / 75% target-um quality floor-um meet aagala na, upload-a niruthaama
        // quality-first bitrate-la oru murai compress pannu (64 MiB-ku kammiya irundha podhum).
        if (!blob) {
          var qBytes = Math.floor(((targetVideoBps(outSize.short) + AUDIO_BPS + 24000) * info.duration) / 8);
          var q = null;
          try {
            q = await compress(file, info, Math.min(MAX_OUTPUT_BYTES, qBytes), function (p) {
              setP(3 + p * 0.67);
            });
          } catch (qualityError) {
            console.warn('[YAU_MEDIA] quality encode failed; trying safe fallback', qualityError);
          }
          if (q && await lostPicture(q, sourceLevel)) q = null;
          if (q && q.size > 0 && q.size <= MAX_OUTPUT_BYTES && (!playsAnywhere || q.size < file.size)) blob = q;
        }

        if (!blob) {
          // Preserve the original audio/video bit-for-bit when browser-side re-encoding
          // cannot be completed. Only allow this safe fallback for an MP4 already
          // inside the Worker limit and within the supported display dimensions.
          var originalMp4Safe = playsAnywhere &&
            file.size > 0 && file.size <= MAX_OUTPUT_BYTES &&
            Math.max(info.width, info.height) <= 1920 &&
            Math.min(info.width, info.height) <= MAX_SHORT_SIDE;
          if (originalMp4Safe) {
            blob = file;
            setP(70);
          } else {
            throw fail('COMPRESSED_TOO_LARGE');
          }
        }
        }
      }

      if (blob.size > MAX_OUTPUT_BYTES) {
        throw fail('COMPRESSED_TOO_LARGE');
      }

      setP(70);
      var finalSize = blob === file
        ? { w: info.width, h: info.height }
        : outSize;
      var lowBlob = (blob !== file && blob.lowBlob && blob.lowBlob.size > 0) ? blob.lowBlob : null;
      if (lowBlob && await lostPicture(lowBlob, sourceLevel)) lowBlob = null;
      var init = await api('/api/video/init', {
        media_kind: kind,
        duration_seconds: info.duration,
        size_bytes: blob.size,
        low_size_bytes: lowBlob ? lowBlob.size : 0,
        width: finalSize.w,
        height: finalSize.h
      });

      var result = await putWithProgress(init.upload_url, blob, function (p) {
        setP(70 + p * (lowBlob ? 0.22 : 0.29));
      });

      // Low (480p) copy for slow networks. Best-effort: the video is already live without it.
      if (lowBlob && init.upload_low_url) {
        try {
          await putWithProgress(init.upload_low_url, lowBlob, function (p) { setP(92 + p * 0.07); });
        } catch (lowErr) {
          console.warn('[YAU_MEDIA] low rendition upload skipped', lowErr);
        }
      }

      // Cache only post media on the uploader's current browser/device.
      // Story media keeps its existing 24-hour lifecycle and is not cached here.
      if (kind === 'post' && result && result.asset_id) {
        await saveLocalPostVideo(result.asset_id, blob);
      }

      if (result && result.asset_id) {
        await uploadThumb(file, result.asset_id);
      }

      // Dashboard createPost reads these to save media_duration_seconds + link the asset.
      // Without them duration stays NULL and the feed/reel split (<60s reel, >=60s feed) cannot work.
      if (kind === 'post' && result && result.asset_id) {
        window.__yauPendingMediaAssetId = result.asset_id;
        window.__yauPendingMediaDuration = Math.floor(info.duration);
      }

      showProgress('முடிந்தது ✓ 100%', 100);
      return result;
    } catch (err) {
      throw friendly(err);
    } finally {
      setTimeout(hideProgress, 400);
    }
  }

  // ====== public: link / cancel / play ======
  async function linkAsset(assetId, target) {
    var body = { asset_id: assetId };
    if (target && target.post_id) body.post_id = target.post_id;
    if (target && target.story_id) body.story_id = target.story_id;
    return api('/api/video/link', body);
  }

  async function cancelAsset(assetId) {
    await deleteLocalPostVideo(assetId);
    return api('/api/video/cancel', { asset_id: assetId });
  }

  var playCache = {};
  var playInflight = {};
  var lastCleanup = 0;

  // Slow / data-saver network -> low (480p) copy first.
  function preferLow() {
    try {
      var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (!c) return false;
      if (c.saveData) return true;
      var t = c.effectiveType;
      if (t === 'slow-2g' || t === '2g' || t === '3g') return true;
      if (typeof c.downlink === 'number' && c.downlink > 0 && c.downlink < 1.5) return true;
    } catch (e) {}
    return false;
  }

  // -> { url (full quality), low (480p or null), pick (best for current network) }
  async function playSources(assetId) {
    if (Date.now() - lastCleanup > 10 * 60 * 1000) {
      lastCleanup = Date.now();
      cleanupLocalPostVideos();
    }
    var localUrl = await getLocalPostVideo(assetId);
    if (localUrl) return { url: localUrl, low: null, pick: localUrl };

    var hit = playCache[assetId];
    if (!(hit && hit.exp - Date.now() > 10 * 60 * 1000)) {
      if (!playInflight[assetId]) {
        playInflight[assetId] = api('/api/video/play', { asset_id: assetId }).then(function (r) {
          playCache[assetId] = { url: r.url, low: r.low_url || null, exp: r.expires_at };
          return playCache[assetId];
        }).then(function (v) { delete playInflight[assetId]; return v; },
                function (e) { delete playInflight[assetId]; throw e; });
      }
      hit = await playInflight[assetId];
    }
    return { url: hit.url, low: hit.low, pick: (hit.low && preferLow()) ? hit.low : hit.url };
  }

  async function playUrl(assetId) {
    return (await playSources(assetId)).pick;
  }

  window.YAU_MEDIA = {
    uploadVideo: uploadVideo,
    isH264: isH264,
    lostPicture: async function (out, source) { return lostPicture(out, await pictureLevel(source)); },
    linkAsset: linkAsset,
    cancelAsset: cancelAsset,
    playUrl: playUrl,
    playSources: playSources,
    onProgress: null,
    limits: { maxSourceBytes: MAX_SOURCE_BYTES, maxDurationSeconds: MAX_DURATION_S, maxOutputBytes: MAX_OUTPUT_BYTES }
  };

  // Cleanup runs when this script loads; expiry is enforced again at playback.
  lastCleanup = Date.now();
  cleanupLocalPostVideos();
})();
