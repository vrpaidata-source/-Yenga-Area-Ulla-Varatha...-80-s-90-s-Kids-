/* Yenga Area — daily features (dashboard.html)
   1) 10:50 AM tatkal train animation (right -> left, fades away)
   2) First open of the day: attendance tick-box + submit; tracks screen time
   3) 1st login of a new month: last month's time converted to days of life
   4) Morning song (5:30-9:00 AM, once a day, after attendance submit)
   5) Nostalgia card: pencil cassette-rewind button

   Test any piece from the browser console (or ?yautest=train|att|month|rewind):
     yauDaily.train()  yauDaily.attendance()  yauDaily.month()  yauDaily.rewind()
*/
(() => {
  'use strict';

  /* ---------------- settings (change here) ---------------- */
  const CFG = {
    TRAIN_HOUR: 10, TRAIN_MIN: 50,          // train time (local time)
    TRAIN_GRACE_MIN: 10,                    // still show it if app is opened within 10 min after
    TRAIN_TEXT: ['தட்கல் பதிவு செய்ய', 'நேரம் வந்து விட்டது.', 'பாதுகாப்பான பயணத்திற்கு', 'நன்றி..!!'],
    SONG_FROM: 5 * 60 + 30,                 // 5:30 AM  (minutes from midnight)
    SONG_TO: 9 * 60,                        // 9:00 AM
    SONG_SECONDS: 20,                       // song plays this long, then fades out & stops
    SONG_URL: 'morning-song.mp3',           // put your own mp3 next to dashboard.html; if missing, a built-in retro tune plays
    PX_PER_SEC: 70                          // train speed (smaller = slower)
  };

  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const monKey = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1);

  /* ---------------- safe storage ---------------- */
  const mem = {};
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (_) { return mem[k] ?? null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { mem[k] = v; } };
  const soundOn = () => lsGet('yau_beep') !== '0';   // same sound switch the app already uses

  let uid = null, data = null;
  const loadData = () => {
    try { data = JSON.parse(lsGet('yau_daily_v1_' + uid)) || {}; } catch (_) { data = {}; }
    data.att = data.att || {}; data.sec = data.sec || {}; data.pend = data.pend || {}; data.attQ = data.attQ || [];
  };
  /* Supabase (see supabase-daily.sql). Everything also works from local storage if the server is unreachable. */
  let srv = null;
  const rpc = async (name, args) => { const r = await window.__sb.rpc(name, args); if (r.error) throw r.error; return r.data; };
  const saveData = () => lsSet('yau_daily_v1_' + uid, JSON.stringify(data));

  /* ---------------- styles ---------------- */
  const css = `
.yd-ov{position:fixed;inset:0;z-index:100010;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(11,59,60,.62);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);animation:yd-fade .25s both}
.yd-box{width:100%;max-width:400px;max-height:92dvh;overflow:auto;background:#fff;border-radius:26px;padding:26px 22px 20px;text-align:center;box-shadow:0 30px 80px -20px rgba(0,0,0,.5);animation:yd-pop .4s cubic-bezier(.2,1.2,.3,1) both;border-top:6px solid var(--gold,#F5A524)}
.yd-box h2{margin:6px 0 2px;font-family:var(--disp,inherit);font-size:1.45rem;color:var(--ink,#0B3B3C);word-break:break-word}
.yd-box p{margin:6px 0;color:var(--muted,#5B6F72)}
.yd-big{font-size:2.6rem;line-height:1}
.yd-tick{display:flex;align-items:center;gap:14px;margin:18px 0 8px;padding:14px;border:2px dashed var(--teal,#14787A);border-radius:18px;background:#f4f8f7;text-align:left;font-weight:600;color:var(--ink,#0B3B3C);cursor:pointer;user-select:none}
.yd-tick input{position:absolute;opacity:0;pointer-events:none}
.yd-cb{flex:none;width:34px;height:34px;border-radius:9px;border:3px solid var(--teal,#14787A);background:#fff;display:grid;place-items:center;transition:background .15s,transform .15s}
.yd-cb::after{content:"";width:9px;height:17px;border:solid #fff;border-width:0 4px 4px 0;transform:rotate(45deg) scale(0);transition:transform .18s;margin-top:-3px}
.yd-tick input:checked+.yd-cb{background:var(--teal,#14787A);transform:scale(1.06)}
.yd-tick input:checked+.yd-cb::after{transform:rotate(45deg) scale(1)}
.yd-tick input:focus-visible+.yd-cb{outline:3px solid var(--gold,#F5A524);outline-offset:2px}
.yd-btn{display:block;width:100%;margin-top:12px;padding:13px;border:0;border-radius:16px;font-weight:700;font-size:1rem;color:#fff;background:var(--teal,#14787A);box-shadow:0 6px 0 var(--ink,#0B3B3C)}
.yd-btn:active{transform:translateY(4px);box-shadow:0 2px 0 var(--ink,#0B3B3C)}
.yd-btn:disabled{background:#b9c8c6;box-shadow:0 6px 0 #8fa3a0;cursor:not-allowed}
.yd-btn.alt{background:#fff;color:var(--ink,#0B3B3C);border:2px solid var(--line,#D9E4E2);box-shadow:0 4px 0 var(--line,#D9E4E2)}
.yd-skip{margin-top:12px;background:none;border:0;color:var(--muted,#5B6F72);text-decoration:underline;font-size:.88rem}
.yd-stat{margin:14px 0;padding:14px;border-radius:18px;background:#fff8e4;border:1px solid var(--gold,#F5A524)}
.yd-stat b{display:block;font-family:var(--disp,inherit);font-size:2.1rem;color:var(--ink,#0B3B3C)}
.yd-stat small{color:var(--muted,#5B6F72)}
.yd-note{font-size:.9rem}
@keyframes yd-fade{from{opacity:0}}
@keyframes yd-pop{from{transform:scale(.8) translateY(20px);opacity:0}}

/* train */
.yd-sky{position:fixed;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 70px);height:150px;z-index:100005;pointer-events:none;overflow:hidden;animation:yd-sky var(--yd-dur) linear forwards}
.yd-rail{position:absolute;left:0;right:0;bottom:10px;height:8px;background:repeating-linear-gradient(90deg,#6b4f3a 0 6px,transparent 6px 22px) 0 6px/100% 4px no-repeat,linear-gradient(#8b95a0,#8b95a0) 0 0/100% 3px no-repeat;opacity:.75}
.yd-train{position:absolute;left:100%;bottom:16px;display:flex;align-items:flex-end;animation:yd-go var(--yd-dur) linear forwards,yd-rattle .35s ease-in-out infinite alternate;will-change:transform}
.yd-eng{flex:none;width:190px;height:104px;margin-right:-6px}
.yd-coach{position:relative;flex:none;width:236px;height:86px;margin-right:6px;border-radius:12px 12px 6px 6px;background:linear-gradient(#2f6fd6,#1f4fa3);box-shadow:inset 0 -6px 0 #163a7a,0 3px 8px rgba(0,0,0,.35)}
.yd-coach::before{content:"";position:absolute;left:10px;right:10px;top:8px;height:16px;background:repeating-linear-gradient(90deg,#d8ecff 0 26px,transparent 26px 40px);border-radius:4px;opacity:.9}
.yd-coach b{position:absolute;left:6px;right:6px;top:30px;height:34px;display:grid;place-items:center;background:#fff4c9;color:#0B3B3C;border-radius:6px;font:700 17px/1 'Hind Madurai','Mukta Malar',system-ui,sans-serif;white-space:nowrap;box-shadow:inset 0 0 0 2px #f1c24d}
.yd-coach::after{content:"";position:absolute;left:-8px;bottom:14px;width:10px;height:5px;background:#333}
.yd-wh{position:absolute;bottom:-12px;width:24px;height:24px;border-radius:50%;background:radial-gradient(circle,#999 0 3px,#222 4px 100%);border:2px solid #555;animation:yd-spin .5s linear infinite reverse}
.yd-wh::after{content:"";position:absolute;inset:3px 10px;background:#777;border-radius:2px}
.yd-wh.a{left:26px}.yd-wh.b{right:26px}
@keyframes yd-go{to{transform:translateX(calc(-100vw - 100%))}}
@keyframes yd-sky{0%{opacity:0}6%{opacity:1}78%{opacity:1}100%{opacity:0}}
@keyframes yd-rattle{to{margin-bottom:2px}}
@keyframes yd-spin{to{transform:rotate(1turn)}}
.yd-still{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 78px);transform:translateX(-50%);z-index:100005;pointer-events:none;max-width:92vw;text-align:center;padding:12px 18px;border-radius:16px;background:#1f4fa3;color:#fff4c9;font-weight:700;animation:yd-sky 7s linear forwards;--yd-dur:7s}

/* song chip */
.yd-song{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 86px);transform:translateX(-50%);z-index:100008;display:flex;align-items:center;gap:10px;padding:8px 8px 8px 16px;border-radius:999px;background:var(--ink,#0B3B3C);color:#fff;font-weight:600;font-size:.9rem;box-shadow:0 10px 30px rgba(0,0,0,.35);animation:yd-pop .35s both}
.yd-song i{font-style:normal;display:inline-block;animation:yd-bob .6s ease-in-out infinite alternate}
.yd-song button{border:0;border-radius:50%;width:28px;height:28px;background:#ffffff26;color:#fff}
@keyframes yd-bob{to{transform:translateY(-4px) rotate(12deg)}}

/* rewind */
.yd-cas{position:relative;width:min(300px,78vw);margin:6px auto 0}
.yd-cas svg{display:block;width:100%;height:auto;filter:drop-shadow(0 10px 14px rgba(0,0,0,.3))}
.yd-reel{transform-box:fill-box;transform-origin:center}
.yd-cas.go .yd-reel{animation:yd-spin .28s linear infinite reverse}
.yd-pencil{position:absolute;left:25%;top:30%;font-size:3rem;line-height:1;transform-origin:25% 85%;filter:drop-shadow(0 4px 3px rgba(0,0,0,.3))}
.yd-cas.go .yd-pencil{animation:yd-wig .22s ease-in-out infinite alternate}
@keyframes yd-wig{from{transform:rotate(-18deg)}to{transform:rotate(22deg) translateY(3px)}}
.yd-led{display:inline-block;margin:14px 0 4px;padding:6px 16px;border-radius:10px;background:#1b0d00;color:#ff9f1a;font:700 2.2rem/1 'DotGothic16','Courier New',monospace;letter-spacing:.12em;box-shadow:inset 0 0 12px #000,0 0 0 3px #4a4a52;text-shadow:0 0 8px #ff7a00}
.yd-rewmsg{min-height:4.6em;margin:8px 0 0;font-size:1.05rem;color:var(--text,#14272A)!important}
.yd-sec2{display:flex;gap:10px}.yd-sec2 .yd-btn{margin-top:10px}
/* retro entry button (separate from the touch-to-show side tabs) */
.yd-retro-btn{position:fixed;right:10px;bottom:calc(env(safe-area-inset-bottom,0px) + 84px);z-index:62;display:flex;align-items:center;gap:6px;padding:6px 12px 6px 8px;border-radius:999px;text-decoration:none;background:linear-gradient(#2e2e36,#1b1b22);color:#ffd21f;font:700 11px/1 'DotGothic16','Courier New',monospace;letter-spacing:.08em;box-shadow:0 4px 0 #0b0b0f,0 8px 14px rgba(0,0,0,.35);border:1px solid #ffd21f55}
.yd-retro-btn:active{transform:translateY(3px);box-shadow:0 1px 0 #0b0b0f}
.yd-retro-btn i{font-style:normal;font-size:15px}
@media(min-width:1100px){.yd-retro-btn{bottom:24px;right:24px}}
/* cassette-style rewind button + retro modal */
#yauRewind{position:relative;border:0;border-radius:14px;padding:13px 16px 13px 70px;background:linear-gradient(#2e2e36,#1b1b22)!important;color:#ffd21f!important;font-weight:800;text-align:left;box-shadow:0 6px 0 #0b0b0f,0 10px 12px rgba(0,0,0,.3)}
#yauRewind:active{transform:translateY(4px);box-shadow:0 2px 0 #0b0b0f}
#yauRewind::before{content:"";position:absolute;left:12px;top:50%;margin-top:-17px;width:46px;height:34px;border-radius:5px;background:radial-gradient(circle at 12px 21px,#15171f 5px,#fff 6px 7px,transparent 8px),radial-gradient(circle at 34px 21px,#15171f 5px,#fff 6px 7px,transparent 8px),#f6e7b4;border-top:8px solid #e8553b}
.yd-box.yd-retro{background:linear-gradient(145deg,#d9dde6,#8e95a6 55%,#c7cbd6);border-top-color:#ffd21f;box-shadow:inset 0 0 0 2px #fff7,0 30px 80px -20px rgba(0,0,0,.6)}
.yd-retro h2{color:#12141c;text-shadow:0 1px 0 #fff8}
.yd-retro p{color:#2b2f3a}
.yd-retro .yd-btn{background:linear-gradient(#f4f5f8,#aab0bd);color:#222;box-shadow:0 6px 0 #6b7283,0 9px 8px #0004}
.yd-retro .yd-btn:active{transform:translateY(5px);box-shadow:0 1px 0 #6b7283}
.yd-retro .yd-btn:disabled{opacity:.6}
.yd-retro .yd-btn.alt{background:linear-gradient(#ffe36a,#e9a800);border:0;box-shadow:0 6px 0 #8a6200,0 9px 8px #0004}
@media (prefers-reduced-motion:reduce){.yd-cas.go .yd-reel,.yd-cas.go .yd-pencil{animation:none}}
`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ---------------- tiny audio helpers ---------------- */
  let AC = null;
  const ctx = () => { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); return AC; };

  /* ======================================================================
     1) TRAIN  — every day 10:50 AM, right -> left, slowly, then fades away
     ====================================================================== */
  const ENGINE_SVG = `<svg class="yd-eng" viewBox="0 0 190 104" aria-hidden="true">
    <rect x="4" y="30" width="170" height="58" rx="12" fill="#e9eef7"/>
    <path d="M4 52h170v14H4z" fill="#d93a2b"/>
    <path d="M4 42a12 12 0 0 1 12-12h40v58H16a12 12 0 0 1-12-12z" fill="#1f4fa3"/>
    <rect x="14" y="38" width="30" height="22" rx="4" fill="#bfe3ff"/>
    <rect x="62" y="38" width="22" height="22" rx="3" fill="#bfe3ff"/><rect x="92" y="38" width="22" height="22" rx="3" fill="#bfe3ff"/>
    <rect x="122" y="38" width="22" height="22" rx="3" fill="#bfe3ff"/>
    <rect x="30" y="16" width="62" height="16" rx="5" fill="#2b2f38"/><rect x="40" y="10" width="42" height="8" rx="3" fill="#3a3f4b"/>
    <circle cx="9" cy="74" r="6" fill="#ffe27a"/><circle cx="9" cy="74" r="10" fill="#ffe27a" opacity=".35"/>
    <rect x="0" y="86" width="178" height="8" rx="3" fill="#2b2f38"/>
    <g><circle cx="34" cy="92" r="12" fill="#222" stroke="#555" stroke-width="3"/><circle cx="34" cy="92" r="3" fill="#999"/>
       <circle cx="140" cy="92" r="12" fill="#222" stroke="#555" stroke-width="3"/><circle cx="140" cy="92" r="3" fill="#999"/></g></svg>`;

  function playTrain(force) {
    if (document.querySelector('.yd-sky,.yd-still')) return;
    if (!force) lsSet('yau_train_day', dayKey());
    const msg = CFG.TRAIN_TEXT.join(' ');
    if (REDUCE) {            // no travelling for people who asked for less motion: show a short banner
      const s = document.createElement('div'); s.className = 'yd-still'; s.textContent = '🚆 ' + msg;
      document.body.appendChild(s); setTimeout(() => s.remove(), 7200); return;
    }
    const sky = document.createElement('div'); sky.className = 'yd-sky'; sky.setAttribute('aria-hidden', 'true');
    const trainW = 190 + CFG.TRAIN_TEXT.length * 242;
    const dur = Math.round((innerWidth + trainW) / CFG.PX_PER_SEC);
    sky.style.setProperty('--yd-dur', dur + 's');
    sky.innerHTML = '<div class="yd-rail"></div><div class="yd-train" role="img" aria-label="' + msg.replace(/"/g, '') + '">' + ENGINE_SVG +
      CFG.TRAIN_TEXT.map((t) => '<div class="yd-coach"><b>' + t.replace(/</g, '&lt;') + '</b><i class="yd-wh a"></i><i class="yd-wh b"></i></div>').join('') + '</div>';
    sky.addEventListener('animationend', (e) => { if (e.target === sky) sky.remove(); });
    document.body.appendChild(sky);
    setTimeout(() => sky.remove(), (dur + 3) * 1000);   // safety net
  }
  function watchTrain() {
    const tick = () => {
      const n = new Date(), m = n.getHours() * 60 + n.getMinutes(), t = CFG.TRAIN_HOUR * 60 + CFG.TRAIN_MIN;
      if (m >= t && m < t + CFG.TRAIN_GRACE_MIN && lsGet('yau_train_day') !== dayKey()) playTrain();
    };
    tick(); setInterval(tick, 15000);
  }

  /* ======================================================================
     2) SCREEN TIME (counts only while the app is visible)
     ====================================================================== */
  function trackTime() {
    let last = Date.now(), dirty = 0;
    const step = () => {
      const now = Date.now(), dt = Math.min((now - last) / 1000, 10); last = now;
      if (document.visibilityState === 'visible' && dt > 0) {
        const k = dayKey(); data.sec[k] = (data.sec[k] || 0) + dt; data.pend[k] = (data.pend[k] || 0) + dt; dirty += dt;
      }
    };
    let pushing = false;
    const push = async () => {                     // send not-yet-synced seconds to Supabase
      if (pushing) return; pushing = true;
      try {
        for (const k of Object.keys(data.pend)) {
          const s = Math.min(Math.floor(data.pend[k]), 3600); if (s < 1) continue;
          await rpc('add_screen_seconds', { p_day: k, p_sec: s });
          data.pend[k] -= s; if (data.pend[k] < 1) delete data.pend[k]; saveData();
        }
      } catch (e) { console.warn('daily sync', e); }
      pushing = false;
    };
    setInterval(() => { step(); if (dirty >= 15) { saveData(); dirty = 0; } }, 5000);
    setInterval(push, 60000);
    const flush = () => { step(); saveData(); dirty = 0; push(); };
    document.addEventListener('visibilitychange', flush);
    addEventListener('pagehide', flush);
  }
  const sumPrefix = (obj, prefix) => Object.keys(obj).filter((k) => k.startsWith(prefix)).reduce((s, k) => s + obj[k], 0);
  const hm = (sec) => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60); return (h ? h + ' மணி ' : '') + m + ' நிமிடம்'; };
  const daysTxt = (sec) => { const d = sec / 86400; return (d < 1 ? d.toFixed(2) : d.toFixed(1)) + ' நாள்'; };

  /* ======================================================================
     3) ATTENDANCE (first open of the day) + 4) MORNING SONG
     ====================================================================== */
  function overlay(html) {
    const ov = document.createElement('div'); ov.className = 'yd-ov'; ov.innerHTML = '<div class="yd-box" role="dialog" aria-modal="true">' + html + '</div>';
    document.body.appendChild(ov); return ov;
  }
  let userName = 'Member';

  function attendance(test) {
    return new Promise((resolve) => {
      const now = new Date();
      const attMonth = srv ? srv.this_month_present : Object.keys(data.att).filter((k) => k.startsWith(monKey(now))).length;
      const ov = overlay('<div class="yd-big">📋</div><h2 id="ydH"></h2><p id="ydD"></p>' +
        '<label class="yd-tick"><input type="checkbox" id="ydTick"><span class="yd-cb"></span><span>இன்று நான் நம்ம ஏரியாவுக்கு வந்துட்டேன் ✔</span></label>' +
        '<p class="yd-note" id="ydS"></p><button class="yd-btn" id="ydGo" disabled>Submit ✓</button><button class="yd-skip" id="ydSkip">பிறகு பார்க்கலாம்</button>');
      ov.querySelector('#ydH').textContent = 'Welcome, ' + userName + '!';
      ov.querySelector('#ydD').textContent = now.toLocaleDateString('ta-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      ov.querySelector('#ydS').textContent = attMonth ? 'இந்த மாதம் இதுவரை ' + attMonth + ' நாள் ஆஜர் 👏' : 'இந்த மாதத்தின் முதல் ஆஜர் ✨';
      const tick = ov.querySelector('#ydTick'), go = ov.querySelector('#ydGo');
      tick.onchange = () => { go.disabled = !tick.checked; };
      ov.querySelector('#ydSkip').onclick = () => { ov.remove(); resolve(false); };
      go.onclick = async () => {
        go.disabled = true;
        const m = now.getHours() * 60 + now.getMinutes();
        const inWindow = m >= CFG.SONG_FROM && m <= CFG.SONG_TO;
        let song = false;
        if (test) song = true;
        else {
          const day = dayKey();
          data.att[day] = Date.now(); saveData();
          try {                                               // server decides: song only ONE time per day
            const r = await rpc('mark_attendance', { p_day: day, p_want_song: inWindow });
            song = !!(r && r.song); if (song) data.song = day;
          } catch (e) {                                       // offline: remember it and sync later
            console.warn('attendance sync', e); data.attQ.push(day);
            song = inWindow && data.song !== day; if (song) data.song = day;
          }
          saveData();
        }
        ov.remove();
        if (song) playSong();
        resolve(true);
      };
      setTimeout(() => tick.focus(), 60);
    });
  }

  let songStop = null;
  function playSong() {
    if (!soundOn() || songStop) return;
    const chip = document.createElement('div'); chip.className = 'yd-song';
    chip.innerHTML = '<span><i>🎵</i> காலை வணக்கம்!</span><button aria-label="Stop">✕</button>';
    document.body.appendChild(chip);
    let ended = false, cleanup = () => {};
    const stop = () => { if (ended) return; ended = true; cleanup(); chip.remove(); songStop = null; };
    songStop = stop; chip.querySelector('button').onclick = stop;
    const total = CFG.SONG_SECONDS, FADE = 2;

    const useSynth = () => {
      const c = ctx(), t0 = c.currentTime, master = c.createGain();
      master.gain.setValueAtTime(0, t0); master.gain.linearRampToValueAtTime(.55, t0 + .4);
      master.gain.setValueAtTime(.55, t0 + total - FADE); master.gain.linearRampToValueAtTime(0, t0 + total);
      master.connect(c.destination);
      const scale = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25];             // C-D-E-G-A (Bhoopali feel)
      const A = [[2, 1], [3, 1], [4, 2], [3, 1], [2, 1], [1, 2], [0, 1], [1, 1], [2, 2], [1, 1], [0, 1], [0, 2]];
      const B = [[2, 1], [4, 1], [5, 2], [4, 1], [3, 1], [2, 2], [3, 1], [2, 1], [1, 1], [0, 1], [1, 2], [0, 2]];
      const beat = 60 / 104, nodes = [];
      let t = 0;
      for (const ph of [A, B, A, B]) for (const [i, b] of ph) {
        if (t >= total) break;
        const o = c.createOscillator(), g = c.createGain(), at = t0 + t, len = b * beat;
        o.type = 'triangle'; o.frequency.value = scale[i];
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.32, at + .02); g.gain.exponentialRampToValueAtTime(.001, at + len * .95);
        o.connect(g); g.connect(master); o.start(at); o.stop(at + len); nodes.push(o); t += len;
      }
      [130.81, 196].forEach((f) => {                                                         // tanpura-like drone
        const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.value = .07;
        o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + total); nodes.push(o);
      });
      for (let k = 0; k * beat < total; k++) {                                              // soft shaker on every beat
        const len = c.sampleRate * .04, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
        for (let j = 0; j < len; j++) d[j] = (Math.random() * 2 - 1) * (1 - j / len);
        const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        s.buffer = buf; f.type = 'highpass'; f.frequency.value = 6000; g.gain.value = k % 2 ? .05 : .09;
        s.connect(f); f.connect(g); g.connect(master); s.start(t0 + k * beat); nodes.push(s);
      }
      cleanup = () => { try { master.gain.cancelScheduledValues(c.currentTime); master.gain.setValueAtTime(master.gain.value, c.currentTime); master.gain.linearRampToValueAtTime(0, c.currentTime + .15); nodes.forEach((n) => { try { n.stop(c.currentTime + .2); } catch (_) {} }); } catch (_) {} };
      setTimeout(stop, total * 1000 + 300);
    };

    // your own song file wins if it exists, otherwise the built-in tune
    const a = new Audio(); a.preload = 'auto'; a.src = CFG.SONG_URL; a.volume = 0;
    let fell = false; const fall = () => { if (fell || ended) return; fell = true; try { a.pause(); } catch (_) {} useSynth(); };
    a.addEventListener('error', fall);
    a.play().then(() => {
      if (ended) { a.pause(); return; }
      let v = 0; const iv = setInterval(() => {
        const left = total - a.currentTime;
        v = left < FADE ? Math.max(0, left / FADE) : Math.min(1, v + .1);
        a.volume = Math.max(0, Math.min(1, v));
        if (left <= 0 || a.ended) { clearInterval(iv); stop(); }
      }, 100);
      cleanup = () => { clearInterval(iv); a.pause(); };
    }).catch(fall);
  }

  /* ======================================================================
     MONTH SUMMARY — first login of a new month
     ====================================================================== */
  function month(test) {
    return new Promise((resolve) => {
      const now = new Date(), prev = new Date(now.getFullYear(), now.getMonth() - 1, 1), pk = monKey(prev);
      let sec = srv ? srv.prev_month_seconds : sumPrefix(data.sec, pk),
          present = srv ? srv.prev_month_present : Object.keys(data.att).filter((k) => k.startsWith(pk)).length;
      const total = srv ? srv.total_seconds : Object.values(data.sec).reduce((s, v) => s + v, 0);
      const seen = () => { data.monthShown = monKey(now); saveData(); rpc('mark_month_seen', { p_month: dayKey(new Date(now.getFullYear(), now.getMonth(), 1)) }).catch(() => {}); };
      if (test && sec < 60) { sec = 41 * 3600 + 25 * 60; present = 19; }
      if (!test && sec < 60) { seen(); return resolve(false); }  // nothing was tracked last month
      const mname = prev.toLocaleDateString('ta-IN', { month: 'long', year: 'numeric' });
      const ov = overlay('<div class="yd-big">⏳</div><h2></h2><p id="ydA"></p>' +
        '<div class="yd-stat"><b id="ydDays"></b><small id="ydHm"></small></div>' +
        '<p class="yd-note" id="ydB"></p><p class="yd-note" id="ydC"></p><button class="yd-btn" id="ydOk">சரி 👍</button>');
      ov.querySelector('h2').textContent = mname + ' — உங்கள் கணக்கு';
      ov.querySelector('#ydA').textContent = 'கடந்த மாதத்தில் நம்ம ஏரியாவில் நீங்கள் உலா வந்த நேரம்:';
      ov.querySelector('#ydDays').textContent = daysTxt(sec);
      ov.querySelector('#ydHm').textContent = '(' + hm(sec) + ')' + (present ? ' · ' + present + ' நாள் ஆஜர்' : '');
      ov.querySelector('#ydB').textContent = 'இந்த நேரம் உங்கள் வாழ்நாளில் செலவு செய்யப்பட்டதாக கணக்கிடப்பட்டுள்ளது ⌛';
      ov.querySelector('#ydC').textContent = 'இதுவரை மொத்தம்: ' + daysTxt(Math.max(total, sec)) + ' 💛';
      ov.querySelector('#ydOk').onclick = () => { if (!test) seen(); ov.remove(); resolve(true); };
    });
  }

  /* ======================================================================
     5) NOSTALGIA — pencil cassette rewind
     ====================================================================== */
  const MEMS = [
    'ஒரு பக்கம் ஓடி முடிஞ்சதும் கேசட்டை திருப்பிப் போட்டு கேட்ட அந்த நிமிஷம்…',
    'டேப் சிக்கிக்கிச்சுனா பென்சிலால சுத்தி சரி பண்ணி, அம்மா பார்க்கறதுக்குள்ள ஓடிப் போன நாள்!',
    'ஸ்கூல் விட்டதும் தெரு முக்குல கோலி, பம்பரம், சைக்கிள் டயர் ஓட்டம் 🛞',
    'ஞாயிறு காலை சக்திமான், ஜங்கிள் புக் – டிவி முன்னாடி பாய் போட்டு உட்கார்ந்தது 📺',
    'ரேடியோவில் "நேயர் விருப்பம்"க்கு கடிதம் எழுதி காத்திருந்த காலம் 📻',
    'லீவு விட்டதும் பாட்டி வீட்டுக்கு போன கோடை, மாங்கா, நுங்கு, ஐஸ் குச்சி 🥭',
    'ஒரு ரூபாய் கொடுத்து STD booth-ல நம்ம ஆள்கிட்ட பேசின அந்த 3 நிமிஷம் ☎️',
    'பரீட்சை முடிஞ்ச கடைசி நாள் – சுதந்திரமா வெளியே ஓடி வந்த உணர்வு!',
    'தீபாவளிக்கு முந்தின இரவு தெரு முழுக்க மத்தாப்பு வெளிச்சம் ✨',
    'வாடகை சைக்கிள் எடுத்து குரங்கு பெடல் அடிச்சு கத்துக்கிட்ட நாள் 🚲'
  ];
  const CASSETTE = `<svg viewBox="0 0 300 190" aria-hidden="true">
    <rect x="4" y="6" width="292" height="178" rx="16" fill="#2b2b33"/><rect x="14" y="14" width="272" height="116" rx="8" fill="#f6e7b4"/>
    <rect x="14" y="14" width="272" height="30" rx="8" fill="#e8553b"/>
    <text x="150" y="35" text-anchor="middle" font-family="'Courier New',monospace" font-weight="700" font-size="17" fill="#fff" letter-spacing="2">80s · 90s MIX</text>
    <g stroke="#b9a560" stroke-width="1.4"><path d="M30 62h240M30 78h240"/></g>
    <rect x="60" y="88" width="180" height="62" rx="31" fill="#15171f"/>
    <path d="M96 118h108" stroke="#6b4a2a" stroke-width="5"/>
    <g class="yd-reel"><circle cx="96" cy="118" r="20" fill="#e9e9ee"/><circle cx="96" cy="118" r="9" fill="#15171f"/>
       <g stroke="#e9e9ee" stroke-width="4"><path d="M96 118v-14M96 118l12 7M96 118l-12 7"/></g></g>
    <g class="yd-reel"><circle cx="204" cy="118" r="20" fill="#e9e9ee"/><circle cx="204" cy="118" r="9" fill="#15171f"/>
       <g stroke="#e9e9ee" stroke-width="4"><path d="M204 118v-14M204 118l12 7M204 118l-12 7"/></g></g>
    <path d="M60 184l16-30h148l16 30z" fill="#1d1d24"/><circle cx="110" cy="168" r="5" fill="#555"/><circle cx="190" cy="168" r="5" fill="#555"/></svg>`;

  function whirr(sec) {                        // tape-winding sound, pitch falling as it slows
    if (!soundOn()) return () => {};
    try {
      const c = ctx(), t0 = c.currentTime, len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = buf; s.loop = true; f.type = 'bandpass'; f.Q.value = 6;
      f.frequency.setValueAtTime(2600, t0); f.frequency.exponentialRampToValueAtTime(500, t0 + sec);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.18, t0 + .15); g.gain.setValueAtTime(.18, t0 + sec - .3); g.gain.linearRampToValueAtTime(0, t0 + sec);
      s.connect(f); f.connect(g); g.connect(c.destination); s.start(t0); s.stop(t0 + sec + .1);
      const clack = (at, fr) => { const o = c.createOscillator(), og = c.createGain(); o.type = 'square'; o.frequency.value = fr; og.gain.setValueAtTime(.12, at); og.gain.exponentialRampToValueAtTime(.001, at + .06); o.connect(og); og.connect(c.destination); o.start(at); o.stop(at + .07); };
      clack(t0 + sec + .05, 180); clack(t0 + sec + .14, 120);        // "tak-tak" when the tape stops
      return () => { try { s.stop(); } catch (_) {} };
    } catch (_) { return () => {}; }
  }

  function rewind() {
    if (document.querySelector('#ydRw')) return;
    const ov = overlay('<h2>📼 பென்சிலால் ரிவைண்ட்</h2><p id="ydRwSub">பென்சிலை ஓட்டையில விட்டு… சுத்து சுத்து!</p>' +
      '<div class="yd-cas" id="ydCas">' + CASSETTE + '<div class="yd-pencil">✏️</div></div><div class="yd-led" id="ydLed">' + new Date().getFullYear() + '</div>' +
      '<p class="yd-rewmsg" id="ydRwMsg"></p><div class="yd-sec2"><button class="yd-btn" id="ydRwGo">⏪ ரிவைண்ட்</button></div>' +
      '<div class="yd-sec2"><button class="yd-btn alt" id="ydRwPost" hidden>📝 Post போடு</button><button class="yd-btn alt" id="ydRwX">மூடு</button></div>');
    ov.id = 'ydRw'; ov.querySelector('.yd-box').classList.add('yd-retro');
    const cas = ov.querySelector('#ydCas'), led = ov.querySelector('#ydLed'), msg = ov.querySelector('#ydRwMsg'),
      go = ov.querySelector('#ydRwGo'), post = ov.querySelector('#ydRwPost'), sub = ov.querySelector('#ydRwSub');
    let busy = false, stopSnd = () => {}, raf = 0, current = '';
    const close = () => { cancelAnimationFrame(raf); stopSnd(); ov.remove(); };
    ov.querySelector('#ydRwX').onclick = close;
    ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
    go.onclick = () => {
      if (busy) return; busy = true; go.disabled = true; post.hidden = true; msg.textContent = '';
      const now = new Date().getFullYear(), target = 1985 + Math.floor(Math.random() * 15), dur = 3600;
      sub.textContent = 'ட்ர்ர்ர்ர்ர்…… ⏪'; cas.classList.add('go'); stopSnd = whirr(dur / 1000);
      const t0 = performance.now();
      const frame = (t) => {
        const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        led.textContent = Math.round(now - (now - target) * e);
        if (p < 1) { raf = requestAnimationFrame(frame); return; }
        cas.classList.remove('go'); led.textContent = target;
        current = MEMS[Math.floor(Math.random() * MEMS.length)];
        sub.textContent = '🎉 ' + target + '-க்கு வந்துட்டீங்க!';
        msg.textContent = current; busy = false; go.disabled = false; go.textContent = '⏪ இன்னொரு தடவை'; post.hidden = false;
      };
      raf = requestAnimationFrame(frame);
    };
    post.onclick = () => {                    // reuse the app's own post box, same as "இன்றைய நினைவு"
      const i = $('postBody'); close();
      if (i) { i.value = '📼 ' + current + ' ' + led.textContent + ' #90sKids '; i.focus(); i.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    };
  }
  function addRetroButton() {
    if (document.querySelector('.yd-retro-btn')) return;
    const a = document.createElement('a');
    a.className = 'yd-retro-btn'; a.href = 'retro.html'; a.setAttribute('aria-label', '80s 90s retro page');
    a.innerHTML = '<i>📼</i><span>80s·90s retro</span>';
    document.body.appendChild(a);
  }
  function addRewindButton() {
    const card = document.querySelector('.card.memory');
    if (!card || $('yauRewind')) return;
    const b = document.createElement('button');
    b.id = 'yauRewind'; b.className = 'btn'; b.type = 'button'; b.style.cssText = 'margin-top:8px;width:100%';
    b.textContent = '✏️ பென்சிலால் ரிவைண்ட் பண்ணு ⏪';
    b.onclick = rewind; card.appendChild(b);
  }

  /* ======================================================================
     boot
     ====================================================================== */
  const until = (fn, max) => new Promise((res) => { const t0 = Date.now(); (function p() { let ok = false; try { ok = fn(); } catch (_) {} if (ok) return res(true); if (Date.now() - t0 > max) return res(false); setTimeout(p, 300); })(); });

  async function boot() {
    addRewindButton();
    const ready = await until(() => { const a = $('app'); return a && !a.classList.contains('hidden') && window.__sb; }, 60000);
    if (!ready) return;
    let u; try { u = (await window.__sb.auth.getUser()).data.user; } catch (_) {}
    if (!u) return;
    uid = u.id; loadData();
    try {                                                   // pull today's / this month's state from Supabase
      for (const d of data.attQ.splice(0)) await rpc('mark_attendance', { p_day: d, p_want_song: false }).catch(() => data.attQ.push(d));
      srv = await rpc('daily_state', { p_today: dayKey() });
      if (srv.today_checked) data.att[dayKey()] = data.att[dayKey()] || 1;
      if (srv.today_song) data.song = dayKey();
      if (srv.month_seen) data.monthShown = monKey();
      saveData();
    } catch (e) { console.warn('daily_state unavailable, using local data', e); srv = null; }
    await until(() => $('username') && $('username').value, 8000);
    userName = ($('username') && $('username').value) || (u.user_metadata && u.user_metadata.full_name) || (u.email || '').split('@')[0] || 'Member';

    addRetroButton();
    trackTime(); watchTrain();
    if (!data.att[dayKey()]) await attendance(false);
    if (data.att[dayKey()] && data.monthShown !== monKey()) await month(false);
    const q = new URLSearchParams(location.search).get('yautest');
    if (q && window.yauDaily[q]) setTimeout(window.yauDaily[q], 500);
  }

  window.yauDaily = {
    train: () => playTrain(true),
    attendance: () => attendance(true),
    month: () => month(true),
    rewind,
    song: playSong,
    _cfg: CFG, _boot: boot
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
