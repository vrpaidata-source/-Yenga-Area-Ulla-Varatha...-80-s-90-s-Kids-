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
  var API_BASE = window.YAU_VIDEO_API_BASE || 'https://video-api.yengaarea.in';
  var MUXER_SRC = 'https://cdn.jsdelivr.net/npm/mp4-muxer@5.1.3/build/mp4-muxer.js';

  var MAX_SOURCE_BYTES = 150 * 1024 * 1024;   // 150 MiB
  var MAX_DURATION_S = 180;                   // 3 minutes
  var MAX_OUTPUT_BYTES = 64 * 1024 * 1024;    // Worker MAX_COMPRESSED_BYTES-oda match aganum
  var MAX_FPS = 30;
  var MAX_SHORT_SIDE = 1080;                  // 1080p cap
  var AUDIO_BPS = 96000;
  var PLAYBACK_RATE = 1;                      // 1 = safest. 2 vachaa vegama aagum, aana frame drop aagalaam
  var SKIP_IF_ALREADY_SMALL = true;           // already kammi bitrate MP4 na compress pannaadhe

  // Quality floor: do not chase a file-size target below these bitrates.
  // These are conservative starting points, not a guarantee of perceptual quality.
  function minimumQualityBps(shortSide) {
    if (shortSide >= 1000) return 1400000; // 1080-class
    if (shortSide >= 700) return 900000;   // 720-class
    return 500000;
  }

  function targetVideoBps(shortSide) {
    if (shortSide >= 1000) return 2800000;
    if (shortSide >= 700) return 1800000;
    return 1100000;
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
    return Math.min(targetVideoBps(shortSide), videoBps);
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

  function fail(code, msg) {
    var e = new Error(msg);
    e.code = code;
    return e;
  }

  // ====== helpers ======
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = function () { reject(fail('MUXER_LOAD', 'Compress library load aagala. Internet check pannunga.')); };
      document.head.appendChild(s);
    });
  }

  async function authHeader() {
    var sb = window.__sb;
    if (!sb) throw fail('NO_SB', 'Login aagirukkanum.');
    var r = await sb.auth.getSession();
    var token = r && r.data && r.data.session && r.data.session.access_token;
    if (!token) throw fail('NO_SESSION', 'Login aagirukkanum.');
    return 'Bearer ' + token;
  }

  async function api(path, body) {
    var res = await fetch(API_BASE + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'Authorization': await authHeader() },
      body: JSON.stringify(body || {})
    });
    var data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) throw fail((data && data.error) || 'REQUEST_FAILED', (data && data.error) || 'Request failed');
    return data;
  }

  function probeVideo(file) {
    return new Promise(function (resolve, reject) {
      var v = document.createElement('video');
      var url = URL.createObjectURL(file);
      v.preload = 'metadata';
      v.muted = true;
      v.onloadedmetadata = function () {
        var info = { duration: v.duration, width: v.videoWidth, height: v.videoHeight };
        URL.revokeObjectURL(url);
        resolve(info);
      };
      v.onerror = function () {
        URL.revokeObjectURL(url);
        reject(fail('UNREADABLE', 'Indha video-vai padikka mudiyala. Vera video try pannunga.'));
      };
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
    var scale = Math.min(1, MAX_SHORT_SIDE / short, 1920 / long);
    return { w: even(w * scale), h: even(h * scale), short: Math.min(even(w * scale), even(h * scale)) };
  }

  async function pickVideoCodec(w, h, bps, fps) {
    var candidates = ['avc1.640028', 'avc1.4d0028', 'avc1.42001f', 'avc1.42E01E'];
    for (var i = 0; i < candidates.length; i++) {
      var cfg = { codec: candidates[i], width: w, height: h, bitrate: bps, framerate: fps, avc: { format: 'avc' } };
      try {
        var s = await VideoEncoder.isConfigSupported(cfg);
        if (s && s.supported) return cfg;
      } catch (e) {}
    }
    throw fail('NO_H264', 'Indha phone-la video compress panna mudiyala.');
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

  // ====== compression ======
  async function compress(file, info, targetBytes, onPct) {
    if (!window.Mp4Muxer) await loadScript(MUXER_SRC);
    if (!window.Mp4Muxer) throw fail('MUXER_LOAD', 'Compress library load aagala.');

    var size = outputSize(info.width, info.height);
    var audioBuf = await decodeAudio(file);
    var bps = bitrateForTarget(targetBytes, info.duration, !!audioBuf, size.short);
    if (!bps) return null; // requested size would force bitrate below the quality floor
    var vcfg = await pickVideoCodec(size.w, size.h, bps, MAX_FPS);

    var channels = audioBuf ? Math.min(2, audioBuf.numberOfChannels) : 0;
    var sampleRate = audioBuf ? audioBuf.sampleRate : 44100;
    var acfg = null;

    if (audioBuf) {
      acfg = { codec: 'mp4a.40.2', sampleRate: sampleRate, numberOfChannels: channels, bitrate: AUDIO_BPS };
      var asup = await AudioEncoder.isConfigSupported(acfg).catch(function () { return null; });
      if (!asup || !asup.supported) { audioBuf = null; acfg = null; } // audio illaama continue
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

    var encError = null;
    var venc = new VideoEncoder({
      output: function (chunk, meta) { muxer.addVideoChunk(chunk, meta); },
      error: function (e) { encError = e; }
    });
    venc.configure(vcfg);

    var aenc = null;
    if (audioBuf) {
      aenc = new AudioEncoder({
        output: function (chunk, meta) { muxer.addAudioChunk(chunk, meta); },
        error: function (e) { encError = e; }
      });
      aenc.configure(acfg);
    }

    // ---- audio encode ----
    if (audioBuf && aenc) {
      var total = audioBuf.length, step = sampleRate; // 1 sec chunks
      for (var off = 0; off < total; off += step) {
        var n = Math.min(step, total - off);
        var planar = new Float32Array(n * channels);
        for (var c = 0; c < channels; c++) {
          planar.set(audioBuf.getChannelData(c).subarray(off, off + n), c * n);
        }
        var ad = new AudioData({
          format: 'f32-planar', sampleRate: sampleRate, numberOfFrames: n,
          numberOfChannels: channels, timestamp: Math.round(off / sampleRate * 1e6), data: planar
        });
        aenc.encode(ad);
        ad.close();
        if (encError) throw encError;
        if (aenc.encodeQueueSize > 20) await new Promise(function (r) { aenc.addEventListener('dequeue', r, { once: true }); });
      }
      await aenc.flush();
      aenc.close();
    }

    // ---- video encode (frames from a <video> element) ----
    var url = URL.createObjectURL(file);
    var video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.playbackRate = PLAYBACK_RATE;
    video.src = url;

    var canvas = document.createElement('canvas');
    canvas.width = size.w; canvas.height = size.h;
    var g = canvas.getContext('2d', { alpha: false });

    try {
      await new Promise(function (res, rej) {
        video.onloadeddata = res;
        video.onerror = function () { rej(fail('UNREADABLE', 'Video-vai padikka mudiyala.')); };
      });

      var firstMedia = null, lastMedia = -1, nextKeep = 0, frameCount = 0;
      var minGap = 1 / MAX_FPS;
      var lastActivity = Date.now();
      var finished = false;

      await new Promise(function (resolve, reject) {
        var watchdog = setInterval(function () {
          if (Date.now() - lastActivity > 20000) {
            clearInterval(watchdog);
            reject(fail('STALLED', 'Compress niruthi pochu. Marubadi try pannunga.'));
          }
        }, 2000);

        function done() { if (!finished) { finished = true; clearInterval(watchdog); resolve(); } }
        function failNow(e) { if (!finished) { finished = true; clearInterval(watchdog); reject(e); } }

        video.onended = done;
        video.onerror = function () { failNow(fail('UNREADABLE', 'Video play aagala.')); };

        async function onFrame(now, meta) {
          try {
            lastActivity = Date.now();
            if (encError) throw encError;
            var t = meta.mediaTime;
            if (firstMedia === null) firstMedia = t;
            var rel = t - firstMedia;

            if (t > lastMedia && rel >= nextKeep - 0.004) {
              g.drawImage(video, 0, 0, size.w, size.h);
              var frame = new VideoFrame(canvas, { timestamp: Math.round(rel * 1e6) });
              venc.encode(frame, { keyFrame: frameCount % (MAX_FPS * 2) === 0 });
              frame.close();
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
          failNow(fail('PLAY_BLOCKED', 'Video-vai process panna mudiyala. Marubadi tap pannunga.'));
        });
      });

      await venc.flush();
      venc.close();
      if (encError) throw encError;
      muxer.finalize();
    } finally {
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
      video.load();
    }

    return new Blob([target.buffer], { type: 'video/mp4' });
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
        else reject(fail((data && data.error) || 'UPLOAD_FAILED', 'Upload aagala.'));
      };
      x.onerror = function () { reject(fail('NETWORK', 'Internet problem. Marubadi try pannunga.')); };
      x.send(blob);
    });
  }

  // ====== public: uploadVideo ======
  async function uploadVideo(file, kind) {
    if (!file || !/^video\//i.test(file.type || '')) throw fail('UNSUPPORTED_MEDIA', 'Video file mattum.');
    if (kind !== 'post' && kind !== 'story') throw fail('INVALID_MEDIA_KIND', 'Invalid kind');
    if (file.size > MAX_SOURCE_BYTES) throw fail('SOURCE_TOO_LARGE', 'Video 150 MB-ku keezha irukkanum.');

    try {
      showProgress('Video check panren...', 2);
      var info = await probeVideo(file);
      if (!isFinite(info.duration) || info.duration < 1) throw fail('UNREADABLE', 'Video-vai padikka mudiyala.');
      if (info.duration > MAX_DURATION_S + 0.5) throw fail('VIDEO_TOO_LONG', 'Video 3 nimisathukku keezha irukkanum.');
      if (kind === 'story' && (info.duration < 30 || info.duration > 59)) {
        throw fail('VIDEO_TOO_SHORT', 'Story video 30 to 59 second irukkanum.');
      }

      var sourceBps = (file.size * 8) / info.duration;
      var outSize = outputSize(info.width, info.height);
      var targetBps = targetVideoBps(outSize.short);
      var isMp4 = /^video\/mp4$/i.test(file.type);
      var alreadySmall = SKIP_IF_ALREADY_SMALL && isMp4 &&
        sourceBps <= targetBps * 1.3 && file.size <= MAX_OUTPUT_BYTES &&
        Math.max(info.width, info.height) <= 1920 && Math.min(info.width, info.height) <= MAX_SHORT_SIDE;

      var blob;
      if (alreadySmall) {
        // Already compliant MP4: avoid needless re-encoding and preserve its quality.
        blob = file;
        showProgress('Video quality/bitrate already acceptable. Upload panren...', 10);
      } else {
        if (!canCompress()) {
          // Never silently upload an uncompressed source as a fallback.
          throw fail('NO_WEBCODECS', 'Indha browser-la safe video compression support illai. Chrome update pannunga.');
        }

        // First target: 85% reduction. Second target: 75% reduction.
        // Each attempt respects a resolution-based minimum video bitrate.
        var targets = [
          Math.floor(file.size * 0.15),
          Math.floor(file.size * 0.25)
        ];
        blob = null;

        for (var attempt = 0; attempt < targets.length; attempt++) {
          var candidate = await compress(file, info, targets[attempt], function (p) {
            showProgress(
              'Video compress aagudhu... ' + Math.round(p) + '%',
              5 + p * 0.6
            );
          });

          if (
            candidate &&
            candidate.size > 0 &&
            candidate.size <= targets[attempt] &&
            candidate.size < file.size
          ) {
            blob = candidate;
            break;
          }
        }

        if (!blob) {
          throw fail(
            'QUALITY_SIZE_TARGET_NOT_MET',
            '75% size reduction-um video quality bitrate-um rendu peraiyum meet panna mudiyavillai. Original upload seyyappadavillai.'
          );
        }
      }

      if (blob.size > MAX_OUTPUT_BYTES) {
        throw fail('COMPRESSED_TOO_LARGE', 'Compressed video 64 MiB-ai meerugiradhu. Upload niruthappattadhu.');
      }

      showProgress('Upload panren...', 66);
      var init = await api('/api/video/init', {
        media_kind: kind,
        duration_seconds: info.duration,
        size_bytes: blob.size,
        width: outSize.w,
        height: outSize.h
      });

      var result = await putWithProgress(init.upload_url, blob, function (p) {
        showProgress('Upload panren... ' + Math.round(p) + '%', 66 + p * 0.34);
      });

      showProgress('Mudinjiduchu', 100);
      return result;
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
    return api('/api/video/cancel', { asset_id: assetId });
  }

  var playCache = {};
  async function playUrl(assetId) {
    var hit = playCache[assetId];
    if (hit && hit.exp - Date.now() > 10 * 60 * 1000) return hit.url;
    var r = await api('/api/video/play', { asset_id: assetId });
    playCache[assetId] = { url: r.url, exp: r.expires_at };
    return r.url;
  }

  window.YAU_MEDIA = {
    uploadVideo: uploadVideo,
    linkAsset: linkAsset,
    cancelAsset: cancelAsset,
    playUrl: playUrl,
    onProgress: null,
    limits: { maxSourceBytes: MAX_SOURCE_BYTES, maxDurationSeconds: MAX_DURATION_S, maxOutputBytes: MAX_OUTPUT_BYTES }
  };
})();
