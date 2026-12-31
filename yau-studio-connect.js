/* Create button -> Reels Studio -> the existing composer (caption, audience, Post). */
(function () {
  var frame = null;
  function close() { if (frame) { frame.remove(); frame = null; } }
  function composer() { close(); window.YAU.create.open(); }
  window.YAUStudio = {
    close: close,
    write: composer,
    done: async function (blob) {
      var type = (blob.type || 'video/webm').split(';')[0];
      var file = new File([await blob.arrayBuffer()], 'yau-video.' + (type === 'video/mp4' ? 'mp4' : 'webm'), { type: type });
      composer();
      window.YAU.create.attach(file, 'rmImgPv');
    }
  };
  window.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('.nav[data-section="create"]')) return;
    if (!window.YAU || !window.YAU.create) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (frame) return;
    frame = document.createElement('iframe');
    frame.src = './yau-reels-studio.html';
    frame.allow = 'camera; microphone';
    frame.title = 'YAU Studio';
    frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483000;background:#000';
    document.body.appendChild(frame);
  }, true);
})();
