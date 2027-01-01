(function () {
  const DISCLAIMER =
    'Fictional Beta Model (18+): All moods and emotional responses are simulated text. The AI cannot actually feel love, pain, sorrow, or anger.';

  function injectSettingsControl() {
    if (document.getElementById('lf-beta-settings-card')) return;

    // Targets your Customize/Settings area, or falls back to a compact floating trigger in header
    const host =
      document.querySelector('[data-settings-panel], .settings-body, #settings-panel, #customize-panel') ||
      document.querySelector('.hdr-right');
    if (!host) return;

    const wrap = document.createElement('div');
    wrap.id = 'lf-beta-settings-card';
    wrap.style.cssText =
      'display:inline-flex;align-items:center;gap:8px;padding:6px 10px;border-radius:99px;border:1px solid var(--border);background:var(--card);font-size:12px;';

    const select = document.createElement('select');
    select.style.cssText =
      'background:transparent;color:var(--text);border:0;font-weight:600;cursor:pointer;outline:none;';
    select.innerHTML = `
      <option value="standard">Model: Standard</option>
      <option value="beta-18">Model: Beta (18+)</option>
    `;
    select.value = window.LoFiBetaModel?.getActiveModel() || 'standard';

    const moodPill = document.createElement('span');
    moodPill.style.cssText = 'color:var(--accent);font-size:11px;font-weight:600;';

    function sync() {
      const isBeta = window.LoFiBetaModel?.isBetaActive();
      select.value = isBeta ? 'beta-18' : 'standard';
      moodPill.textContent = isBeta ? `• ${window.LoFiBetaModel.getDominantMood()}` : '';
    }

    select.onchange = () => {
      if (select.value === 'beta-18') {
        const ok = window.confirm(
          `${DISCLAIMER}\n\nClick OK to confirm you are 18+ and enable Beta Mode.`
        );
        if (!ok) {
          select.value = 'standard';
          return;
        }
        window.LoFiEmotions?.setGate({
          is18Plus: true,
          acceptedDisclaimer: true,
          isBetaUser: true
        });
      }
      window.LoFiBetaModel?.setActiveModel(select.value);
      sync();
    };

    window.LoFiBus?.on('model:change', sync);
    window.LoFiBus?.on('beta:mood', sync);

    wrap.append(select, moodPill);
    host.append(wrap);
    sync();
  }

  window.LoFiBetaSettings = { mount: injectSettingsControl };
})();
