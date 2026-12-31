// Gallery-only light/dark switch; live pages use contrast_light() and contrast_dark().
// The choice persists in localStorage, and ?theme=dark or ?theme=light overrides it.
(function () {
  var KEY = 'chakra-gallery-theme';

  function stored() {
    try {
      return localStorage.getItem(KEY);
    } catch (e) {
      return null;
    }
  }

  function remember(theme) {
    try {
      localStorage.setItem(KEY, theme);
    } catch (e) {
      // Private browsing can refuse storage; the switch still works per page.
    }
  }

  function apply(theme, button) {
    var dark = theme === 'dark';
    document.body.classList.toggle('dark', dark);
    document.body.classList.toggle('light', !dark);
    if (typeof loadIcons === 'function') loadIcons();
    button.textContent = dark ? 'Light mode' : 'Dark mode';
    button.setAttribute('aria-pressed', String(dark));
  }

  function init() {
    var fromUrl = new URLSearchParams(window.location.search).get('theme');
    if (document.querySelector('.ui.header .darkmode button') && typeof applyContrast === 'function') {
      if (fromUrl === 'dark' || fromUrl === 'light') applyContrast(fromUrl === 'dark');
      return;
    }
    var theme = fromUrl === 'dark' || fromUrl === 'light' ? fromUrl : stored() || 'light';

    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'gallery-theme-toggle';
    button.title = 'Switch between the light and dark themes';
    button.style.cssText = [
      'position:fixed', 'bottom:12px', 'left:12px', 'z-index:2147483647',
      'padding:8px 14px', 'border:2px solid #1d1d1d', 'border-radius:6px',
      'background:#ffffff', 'color:#1d1d1d', 'cursor:pointer',
      'font:600 14px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif',
    ].join(';');
    button.addEventListener('click', function () {
      theme = theme === 'dark' ? 'light' : 'dark';
      remember(theme);
      apply(theme, button);
    });

    document.body.appendChild(button);
    apply(theme, button);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
