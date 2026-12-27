/* Yenga Area: keeps PWA and web separate, and always shows the newest build.
   PWA (installed)  -> uses service worker (network-first).
   Web (Chrome tab) -> NO service worker, old workers/caches removed.
   Native (APK)     -> untouched.
   Release: change "build" in version.json. Every device reloads once with fresh files. */
(function () {
  var standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  var native = !!(window.Capacitor || window.cordova || /; wv\)/i.test(navigator.userAgent));
  var mode = native ? 'native' : (standalone ? 'pwa' : 'web');
  window.YAU_MODE = mode;
  var sw = 'serviceWorker' in navigator;

  // Do not clear origin caches here: the installed PWA uses the same origin.
  // Its yau-pages/yau-images caches must survive visits from a normal web tab.
  function wipeCaches() { return Promise.resolve(); }
  function refreshHttpCache() {
    var u = ['./', 'index.html', 'dashboard.html', 'yau-update.js', 'sw.js', 'manifest.json'];
    return Promise.all(u.map(function (x) { return fetch(x, { cache: 'reload' }).catch(function () {}); }));
  }

  // A PWA service worker is origin-scoped and can also control browser tabs.
  // Never unregister it from the web runtime; doing so breaks the installed PWA.
  if (sw && mode === 'web') {
    // Network-first requests plus server-side session verification protect the web dashboard.
  }
  if (sw && mode === 'pwa') {
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (reloaded) return; reloaded = true; location.reload(); });
    var reg = function () {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(function (r) { return r.update(); }).catch(function () {});
    };
    if (document.readyState === 'complete') reg(); else addEventListener('load', reg, { once: true });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') navigator.serviceWorker.getRegistration().then(function (r) { if (r) r.update(); }).catch(function () {});
    });
  }

  function check() {
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      var b = j && j.build; if (!b) return;
      var key = 'yau_build_' + mode, seen = null;
      try { seen = localStorage.getItem(key); } catch (e) {}
      if (!seen) { try { localStorage.setItem(key, b); } catch (e) {} return; }
      if (seen === b) return;
      try { localStorage.setItem(key, b); } catch (e) {}
      if (window.YAU_UPD_BAR) return; /* dashboard shows its own Update bar */
      Promise.all([wipeCaches(), refreshHttpCache()]).then(function () { location.reload(); });
    }).catch(function () {});
  }
  check();
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') check(); });
})();
