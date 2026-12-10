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

  function wipeCaches() {
    return ('caches' in window) ? caches.keys().then(function (k) { return Promise.all(k.map(function (n) { return caches.delete(n); })); }) : Promise.resolve();
  }
  function refreshHttpCache() {
    var u = ['./', 'index.html', 'dashboard.html', 'yau-update.js', 'sw.js', 'manifest.json'];
    return Promise.all(u.map(function (x) { return fetch(x, { cache: 'reload' }).catch(function () {}); }));
  }

  if (sw && mode === 'web') {
    navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { r.unregister(); }); }).catch(function () {});
    wipeCaches();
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
      Promise.all([wipeCaches(), refreshHttpCache()]).then(function () { location.reload(); });
    }).catch(function () {});
  }
  check();
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') check(); });
})();
