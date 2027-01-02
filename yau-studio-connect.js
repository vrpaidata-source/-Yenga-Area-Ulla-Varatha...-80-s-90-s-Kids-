/* One create screen: the Studio handles video, photo and text. Posting goes through the dashboard's post handler. */
(function () {
  var frame = null;
  var $ = function (id) { return document.getElementById(id); };
  function close() { if (frame) { frame.remove(); frame = null; } }
  function open(start) {
    if (frame) return;
    frame = document.createElement('iframe');
    frame.src = './yau-reels-studio.html?v=9' + (start ? '#' + start : '');
    frame.allow = 'camera; microphone';
    frame.title = 'YAU Studio';
    frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483000;background:#000';
    document.body.appendChild(frame);
  }
  /* Resolves when the post is saved; rejects with the message to show in the studio. */
  function post(file, o, progress) {
    return new Promise(function (resolve, reject) {
      var st = $('status'), go = $('createPost'), input = $('postFile'), M = window.YAU_MEDIA;
      if (!st || !go || go.disabled) return reject(new Error('கொஞ்சம் பொறுத்து மறுபடி முயற்சிக்கவும்.'));
      /* words drawn on the picture get the same check as typed text */
      if (o.words && window.YAU_TYPE_CHECK && window.YAU_TYPE_CHECK(o.words)) return reject(new Error('உரையில் தவறான சொல் இருக்கு. திருத்தி மறுபடி Post பண்ணுங்க.'));
      var dt = new DataTransfer();
      if (file) dt.items.add(file);
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));   /* image checks listen to this */
      $('postBody').value = o.text;
      window.__vis = o.vis;
      var q = {};
      if (o.sens) q.is_sensitive = true;
      if (o.ai) q.is_ai = true;
      if (!o.com) q.allow_comments = false;
      if (!o.shr) q.allow_share = false;
      window.__yauPostOpts = q;
      window.__yauPostType = file && /^video\//.test(file.type) && o.type === 'reel' ? 'reel' : null;
      window.__yauCoverT = o.coverT;
      var oldProgress = M && M.onProgress;
      if (M) M.onProgress = function (text, pct) { if (pct >= 0) progress(pct); };
      st.textContent = '';
      var done = function (err) {
        clearInterval(timer);
        if (M) M.onProgress = oldProgress;
        window.__yauPostOpts = window.__yauPostType = null;
        if (err) reject(new Error(err)); else resolve();
      };
      var timer = setInterval(function () {
        if (st.textContent === 'Posting…') return;
        done(st.textContent === 'Posted!' ? null : st.textContent || 'Post ஆகல. மறுபடி முயற்சிக்கவும்.');
      }, 300);
      go.click();
      if (st.textContent !== 'Posting…') done(st.textContent || 'உரையில் தவறான சொல் இருக்கலாம். திருத்தி மறுபடி Post பண்ணுங்க.');
    });
  }
  /* A picture made on the story screen goes through the normal story upload. */
  function story(file, o) {
    return new Promise(function (resolve, reject) {
      var st = $('storyCreateStatus'), go = $('storyUploadBtn'), input = $('storyFile');
      if (!st || !go || !go.onclick || go.disabled) return reject(new Error('கொஞ்சம் பொறுத்து மறுபடி முயற்சிக்கவும்.'));
      if (o.words && window.YAU_TYPE_CHECK && window.YAU_TYPE_CHECK(o.words)) return reject(new Error('உரையில் தவறான சொல் இருக்கு. திருத்தி மறுபடி முயற்சிக்கவும்.'));
      var dt = new DataTransfer();
      dt.items.add(file);
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      $('storyCaption').value = '';
      $('storyVisibility').value = o.vis;
      st.textContent = '';
      go.onclick();
      var timer = setInterval(function () {
        if (st.textContent === 'Uploading…') return;
        clearInterval(timer);
        if (st.textContent === 'Story upload complete!') resolve();
        else reject(new Error(st.textContent || 'Story upload ஆகல. மறுபடி முயற்சிக்கவும்.'));
      }, 300);
    });
  }
  function videoStory() { close(); var add = $('storyAdd'); if (add) add.click(); }
  window.YAUStudio = { close: close, post: post, story: story, videoStory: videoStory };
  window.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var nav = e.target.closest('.nav[data-section="create"]');
    var text = e.isTrusted && e.target.closest('#createPost,#postBody');
    var mine = e.isTrusted && e.target.closest('#storyAdd');   /* "Your story" -> colour story screen */
    if (!nav && !text && !mine) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    open(mine ? 'story' : nav ? '' : 'post');
  }, true);
})();
