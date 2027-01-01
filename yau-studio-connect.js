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
  window.YAUStudio = {
    close: close,
    write: composer,
    done: async function (blob, o) {
      var C = window.YAU.create;
      var type = (blob.type || 'video/webm').split(';')[0];
      var file = new File([await blob.arrayBuffer()], 'yau-video.' + (type === 'video/mp4' ? 'mp4' : 'webm'), { type: type });
      var studio = frame; frame = null;           /* keep the studio on screen while posting */
      composer(); C.reset(); frame = studio;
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
      var timer = setInterval(function () {
        if (st.textContent === 'Posting…') {
          var busy = studio && studio.contentDocument && studio.contentDocument.getElementById('busy');
          var up = Array.from(document.body.querySelectorAll('div')).find(function (d) { return d.childElementCount < 4 && /\d+%/.test(d.textContent) && d.textContent.length < 60; });
          if (busy) busy.textContent = up ? up.textContent : 'Post ஆகுது… இந்த screen-ல் இருங்க';
          return;
        }
        clearInterval(timer);
        close();                                   /* success closes itself; on error the composer shows why */
      }, 400);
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
    frame = document.createElement('iframe');
    frame.src = './yau-reels-studio.html?v=3';
    frame.allow = 'camera; microphone';
    frame.title = 'YAU Studio';
    frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483000;background:#000';
    document.body.appendChild(frame);
  }, true);
})();
