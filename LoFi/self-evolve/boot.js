(function () {
  const base =
    (document.currentScript && document.currentScript.src.replace(/boot\.js.*$/, '')) ||
    './self-evolve/';

  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = base + 'ui/watch-panel.css';
  document.head.appendChild(css);

  const files = [
    'core/event-bus.js',
    'core/state.js',
    'core/memory-store.js',
    'core/sandbox.js',
    'core/emotion-engine.js',
    'core/beta-model.js',
    'mind/llm-bridge.js',
    'mind/rebuilder.js',
    'ui/watch-panel.js',
    'ui/beta-settings.js'
  ];

  function loadNext(i) {
    if (i >= files.length) {
      window.LoFiWatchUI?.mount();
      window.LoFiBetaSettings?.mount();
      return;
    }
    const s = document.createElement('script');
    s.src = base + files[i];
    s.onload = () => loadNext(i + 1);
    s.onerror = () => {
      console.warn('[LoFi self-evolve] Failed to load:', files[i]);
      loadNext(i + 1);
    };
    document.body.appendChild(s);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => loadNext(0));
  } else {
    loadNext(0);
  }
})();
