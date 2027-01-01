(function () {
  const base = (document.currentScript && document.currentScript.src.replace(/boot\.js.*$/, '')) || './self-evolve/';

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
