/* One create flow: Studio (⋮ settings + Post) for video; the full composer (⋮ settings + tools) for text/photo. */
(function () {
  var frame = null;
  var $ = function (id) { return document.getElementById(id); };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function close() { if (frame) { frame.remove(); frame = null; } }
  function settings(on) {
    var page = $('crPage');
    if (!page) return;
    page.classList.toggle('yo-on', on);
    var box = $('yauOpt');
    if (box && on) { box.classList.remove('hidden'); box.scrollIntoView({ behavior: 'smooth' }); }
  }
  function composer() {
    close();
    window.YAU.create.open();
    settings(false);
    posting();
    if (!$('crText') && document.querySelector('#crPage .crf')) {
      var tb = document.createElement('button');
      tb.type = 'button'; tb.id = 'crText'; tb.innerHTML = '<b>🅰️</b>TEXT';
      tb.onclick = textTool;
      document.querySelector('#crPage .crf').appendChild(tb);
    }
    if ($('crMore') || !$('crGo')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'crMore'; b.textContent = '⋮';
    b.setAttribute('aria-label', 'Post settings');
    b.style.cssText = 'font-size:24px;min-width:40px;border:0;background:none';
    b.onclick = function () { settings(!$('crPage').classList.contains('yo-on')); };
    $('crGo').before(b);
    var css = document.createElement('style');
    css.textContent = '#crPage:not(.yo-on) #yauOpt{display:none!important}';
    document.head.appendChild(css);
  }
  /* On Post: leave to the main page; upload progress shows at the bottom. */
  var bar = null;
  function posting() {
    var st = $('status');
    if (!st || st.yoWatch) return;
    st.yoWatch = true;
    var busy = false;
    new MutationObserver(function () {
      var t = st.textContent;
      if (t === 'Posting…') {
        busy = true;
        var isVideo = window.YAU.create.file && /^video\//.test(window.YAU.create.file.type);
        close();
        window.YAU.create.close();
        var home = document.querySelector('.nav[data-section="home"]');
        if (home) home.click();
        if (!isVideo && !bar) {           /* video already has its own progress bar */
          bar = document.createElement('div');
          bar.textContent = '⏳ Post ஆகுது…';
          bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:99999;background:#10282a;color:#fff;border-radius:14px;padding:12px 14px;text-align:center';
          document.body.appendChild(bar);
        }
      } else if (busy) {
        busy = false;
        if (bar) { bar.remove(); bar = null; }
        if (t && t !== 'Posted!') { composer(); $('crSt').textContent = t; }  /* failed: bring the post back */
      }
    }).observe(st, { childList: true, characterData: true, subtree: true });
  }

  /* Dashboard videos must not play behind the Studio or the create page. */
  document.addEventListener('play', function (e) {
    var p = $('crPage');
    if (e.target.pause && (frame || (p && p.classList.contains('open') && !p.contains(e.target)))) e.target.pause();
  }, true);

  /* Text on photo: type, drag to move, swipe sideways on the text to change colour. */
  var COLORS = ['#ffffff', '#000000', '#FFD21F', '#ff4d4d', '#ff4fb0', '#7c4dff', '#2196f3', '#22c55e', '#ff8a00'];
  var source = null, made = null;
  function textTool() {
    var C = window.YAU.create, f = C.file;
    if (f && !/^image\/(?!gif)/.test(f.type)) { window.alert('Photo அல்லது text post-ல் மட்டும் text சேர்க்கலாம்'); return; }
    if (f !== made) source = f;           /* re-editing starts from the clean photo */
    var img = new Image();
    var ui = document.createElement('div');
    ui.style.cssText = 'position:fixed;inset:0;z-index:2147481000;background:#000;display:flex;flex-direction:column;gap:8px;padding:calc(8px + env(safe-area-inset-top,0px)) 8px calc(8px + env(safe-area-inset-bottom,0px))';
    ui.innerHTML = '<div style="display:flex;justify-content:space-between"><button type="button">✕</button><button type="button">✓ Done</button></div>' +
      '<canvas style="flex:1;min-height:0;width:100%;object-fit:contain;touch-action:none"></canvas>' +
      '<textarea rows="2" maxlength="200" placeholder="Text type பண்ணுங்க · text மேல slide பண்ணா color மாறும்" style="font-size:16px;border-radius:10px;padding:8px"></textarea>';
    var btn = ui.querySelectorAll('button'), c = ui.querySelector('canvas'), ta = ui.querySelector('textarea'), x = c.getContext('2d');
    btn.forEach(function (b) { b.style.cssText = 'padding:10px 18px;border:0;border-radius:20px;background:#fff;color:#000;font-size:16px'; });
    var color = 0, px = 0.5, py = 0.5, box = null, start = null;
    ta.value = f ? '' : $('crTxt').value.slice(0, 200);
    function draw() {
      if (img.width) x.drawImage(img, 0, 0, c.width, c.height);
      else { x.fillStyle = '#14787a'; x.fillRect(0, 0, c.width, c.height); }
      var size = Math.round(c.width / 12), lines = [], w = 0;
      x.font = '800 ' + size + 'px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      ta.value.split('\n').forEach(function (p) {
        var line = '';
        p.split(' ').forEach(function (word) {
          var next = line ? line + ' ' + word : word;
          if (line && x.measureText(next).width > c.width * 0.9) { lines.push(line); line = word; } else line = next;
        });
        lines.push(line);
      });
      var h = size * 1.35, top = py * c.height - h * (lines.length - 1) / 2;
      x.lineWidth = size / 8; x.lineJoin = 'round'; x.strokeStyle = color === 1 ? '#fff' : '#000'; x.fillStyle = COLORS[color];
      lines.forEach(function (l, i) {
        w = Math.max(w, Math.min(c.width * 0.9, x.measureText(l).width));
        x.strokeText(l, px * c.width, top + i * h, c.width * 0.9);
        x.fillText(l, px * c.width, top + i * h, c.width * 0.9);
      });
      box = { w: Math.max(w, c.width * 0.3), h: h * lines.length };
    }
    function point(e) {                   /* screen -> canvas, allowing for object-fit letterboxing */
      var r = c.getBoundingClientRect(), s = Math.min(r.width / c.width, r.height / c.height);
      return { x: (e.clientX - r.left - (r.width - c.width * s) / 2) / s, y: (e.clientY - r.top - (r.height - c.height * s) / 2) / s };
    }
    c.onpointerdown = function (e) {
      var p = point(e);
      start = { p: p, x: p.x, on: Math.abs(p.x - px * c.width) < box.w / 2 + 30 && Math.abs(p.y - py * c.height) < box.h / 2 + 30, mode: '' };
      c.setPointerCapture(e.pointerId);
    };
    c.onpointermove = function (e) {
      if (!start) return;
      var p = point(e), dx = p.x - start.p.x, dy = p.y - start.p.y;
      if (!start.mode && Math.hypot(dx, dy) > 12) start.mode = start.on && Math.abs(dx) > Math.abs(dy) ? 'color' : 'move';
      if (start.mode === 'color' && Math.abs(p.x - start.x) > c.width / 10) {
        color = (color + (p.x > start.x ? 1 : COLORS.length - 1)) % COLORS.length; start.x = p.x; draw();
      } else if (start.mode === 'move') {
        px = Math.min(0.95, Math.max(0.05, p.x / c.width)); py = Math.min(0.95, Math.max(0.05, p.y / c.height)); draw();
      }
    };
    c.onpointerup = c.onpointercancel = function () { start = null; };
    ta.oninput = draw;
    btn[0].onclick = function () { ui.remove(); };
    btn[1].onclick = function () {
      if (!ta.value.trim()) { ui.remove(); return; }
      draw();
      c.toBlob(function (blob) {
        made = new File([blob], 'yau-text.jpg', { type: 'image/jpeg' });
        C.attach(made, 'rmImgPv');
        if (!f && $('crTxt').value.trim() === ta.value.trim()) $('crTxt').value = '';  /* do not show the text twice */
        ui.remove();
      }, 'image/jpeg', 0.92);
    };
    function ready() {
      var k = img.width ? Math.min(1, 1440 / Math.max(img.width, img.height)) : 1;
      c.width = img.width ? Math.round(img.width * k) : 1080;
      c.height = img.width ? Math.round(img.height * k) : 1080;
      document.body.appendChild(ui); draw();
    }
    if (source) { img.onload = ready; img.src = URL.createObjectURL(source); } else ready();
  }

  window.YAUStudio = {
    close: close,
    write: composer,
    done: async function (blob, o) {
      var C = window.YAU.create;
      var type = (blob.type || 'video/webm').split(';')[0];
      var file = new File([await blob.arrayBuffer()], 'yau-video.' + (type === 'video/mp4' ? 'mp4' : 'webm'), { type: type });
      composer(); C.reset();
      $('crTxt').value = o.text;
      C.vis = o.vis; C.audLabel();
      C.attach(file, 'rmImgPv');
      await wait(500);                            /* let the settings panel notice the video */
      if (document.activeElement) document.activeElement.blur();
      [['yoSens', o.sens], ['yoAi', o.ai], ['yoCom', o.com], ['yoShr', o.shr]].forEach(function (x) { if ($(x[0])) $(x[0]).checked = x[1]; });
      var t = document.querySelector('#yoType [data-t="' + o.type + '"]');
      if (t) t.click();
      var st = $('status');
      st.textContent = '';
      $('crGo').click();
    }
  };
  window.addEventListener('click', function (e) {
    if (!e.target.closest || !window.YAU || !window.YAU.create) return;
    var nav = e.target.closest('.nav[data-section="create"]');
    var post = e.isTrusted && e.target.closest('#createPost');
    if (!nav && !post && !e.target.closest('#postBody')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!nav) { var typed = $('postBody').value; composer(); if (typed) $('crTxt').value = typed; $('postBody').blur(); return; }
    if (frame) return;
    document.querySelectorAll('video,audio').forEach(function (m) { m.pause(); });
    frame = document.createElement('iframe');
    frame.src = './yau-reels-studio.html?v=4';
    frame.allow = 'camera; microphone';
    frame.title = 'YAU Studio';
    frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483000;background:#000';
    document.body.appendChild(frame);
  }, true);
})();
