// Applied before first paint so there is no flash of the wrong theme.
(function () {
  try {
    var stored = localStorage.getItem('opendoodle.theme');
    var theme =
      stored === 'light' || stored === 'dark'
        ? stored
        : window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches
          ? 'light'
          : 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#fdfcfa' : '#000000');
  } catch (e) {
    /* keep the dark default */
  }
})();
