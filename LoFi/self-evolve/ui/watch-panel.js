(function () {
  const MAX_VISIBLE_CYCLES = 24;
  const DISCLAIMER_TEXT =
    'Fictional Beta Simulation (18+): Everything LoFi expresses is generated text. It cannot actually feel pain, love, sorrow, anger, addiction, or attachment.';

  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  };

  function ensureBetaGate(onReady) {
    if (window.LoFiEmotions?.isAuthorized()) {
      onReady();
      return;
    }

    const modal = el('div', {
      style:
        'position:fixed;inset:0;z-index:220;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:16px;'
    });
    const ageCb = el('input', { type: 'checkbox' });
    const discCb = el('input', { type: 'checkbox' });
    const betaCb = el('input', { type: 'checkbox' });
    const enterBtn = el('button', {
      className: 'lfw-btn primary',
      type: 'button',
      textContent: 'Enter Beta (18+)'
    });
    const cancelBtn = el('button', {
      className: 'lfw-btn',
      type: 'button',
      textContent: 'Cancel'
    });

    const box = el(
      'div',
      {
        className: 'lfw-card',
        style: 'max-width:440px;width:100%;padding:18px;gap:12px;'
      },
      el('div', {
        style: 'font-size:17px;font-weight:700',
        textContent: 'LoFi Beta AGI Mode (18+ Only)'
      }),
      el('div', {
        style: 'font-size:13px;color:var(--muted);line-height:1.45',
        textContent: DISCLAIMER_TEXT
      }),
      el('label', { className: 'lfw-toggle' }, ageCb, 'I confirm I am 18 years or older'),
      el('label', { className: 'lfw-toggle' }, discCb, 'I understand all emotions are fictional'),
      el('label', { className: 'lfw-toggle' }, betaCb, 'Enable Beta tester / Owner access'),
      el(
        'div',
        { style: 'display:flex;justify-content:flex-end;gap:8px;margin-top:6px' },
        cancelBtn,
        enterBtn
      )
    );

    cancelBtn.onclick = () => modal.remove();
    enterBtn.onclick = () => {
      if (!ageCb.checked || !discCb.checked || !betaCb.checked) return;
      window.LoFiEmotions.setGate({
        is18Plus: true,
        acceptedDisclaimer: true,
        isBetaUser: true
      });
      modal.remove();
      onReady();
    };

    modal.append(box);
    document.body.append(modal);
  }

  function mount() {
    if (document.getElementById('lf-watch-overlay')) return;

    const btn = el('button', {
      id: 'lf-watch-btn',
      type: 'button',
      textContent: 'Watch AI Learn'
    });
    const hdrRight = document.querySelector('.hdr-right');
    if (hdrRight) hdrRight.prepend(btn);

    const overlay = el('section', {
      id: 'lf-watch-overlay',
      'aria-label': 'Watch LoFi Learn'
    });
    const badge = el('span', { className: 'lfw-badge', textContent: 'idle' });
    const genLabel = el('span', {
      style: 'font-size:12.5px;color:var(--muted)',
      textContent: 'Gen 1'
    });
    const closeBtn = el('button', {
      className: 'lfw-btn',
      type: 'button',
      textContent: 'Close'
    });

    const hdr = el(
      'div',
      { className: 'lfw-hdr' },
      el('div', { className: 'lfw-title' }, 'Watch LoFi Learn', badge, genLabel),
      closeBtn
    );

    const playBtn = el('button', {
      className: 'lfw-btn primary',
      type: 'button',
      textContent: 'Start Self-Rebuild'
    });
    const stepBtn = el('button', { className: 'lfw-btn', type: 'button', textContent: 'Step Once' });
    const distractBtn = el('button', {
      className: 'lfw-btn',
      type: 'button',
      textContent: 'Decline / Cool'
    });
    const breakBtn = el('button', { className: 'lfw-btn danger', type: 'button', textContent: 'Break Self' });
    const fixBtn = el('button', { className: 'lfw-btn', type: 'button', textContent: 'Fix Self' });
    const exportBtn = el('button', { className: 'lfw-btn', type: 'button', textContent: 'Export JSON' });
    const resetBtn = el('button', { className: 'lfw-btn danger', type: 'button', textContent: 'Reset' });

    const liveToggle = el('input', {
      type: 'checkbox',
      checked: window.LoFiRebuilder?.isLiveAI ? window.LoFiRebuilder.isLiveAI() : true
    });

    const initialState = window.LoFiState.get();
    const speedInput = el('input', {
      type: 'range',
      min: '1800',
      max: '6500',
      step: '200',
      value: String(initialState.speedMs || 2800)
    });
    const chaosInput = el('input', {
      type: 'range',
      min: '0',
      max: '1',
      step: '0.05',
      value: String(initialState.chaos ?? 0.35)
    });

    const controls = el(
      'div',
      { className: 'lfw-controls' },
      playBtn,
      stepBtn,
      distractBtn,
      breakBtn,
      fixBtn,
      el('label', { className: 'lfw-toggle' }, liveToggle, 'Live AI'),
      el('label', { className: 'lfw-slider' }, 'Speed', speedInput),
      el('label', { className: 'lfw-slider' }, 'Chaos', chaosInput),
      exportBtn,
      resetBtn
    );

    const streamEl = el('div', { className: 'lfw-stream' });
    const instrEl = el('div', { className: 'lfw-stream' });
    const instrCount = el('span', { textContent: '0 rules' });
    const integrityEl = el('span', { textContent: 'Integrity 100%' });
    const statsEl = el('div', { className: 'lfw-stats' });

    const snapSelect = el('select', {
      className: 'lfw-btn',
      style: 'padding:4px 8px;font-size:11.5px;max-width:170px'
    });
    const rollbackBtn = el('button', {
      className: 'lfw-btn',
      type: 'button',
      style: 'padding:4px 9px;font-size:11.5px',
      textContent: 'Rollback'
    });

    const leftCard = el(
      'div',
      { className: 'lfw-card' },
      el('div', { className: 'lfw-card-hdr' }, 'Cognitive Stream (Beta 18+)', integrityEl),
      streamEl,
      statsEl
    );

    const rightCard = el(
      'div',
      { className: 'lfw-card' },
      el(
        'div',
        { className: 'lfw-card-hdr' },
        el('span', { textContent: 'Live Instructions' }),
        el(
          'div',
          { style: 'display:flex;align-items:center;gap:6px' },
          instrCount,
          snapSelect,
          rollbackBtn
        )
      ),
      instrEl
    );

    overlay.append(hdr, controls, el('div', { className: 'lfw-grid' }, leftCard, rightCard));
    document.body.append(overlay);

    function renderLine(item) {
      const m = item.meta || {};
      const headerText = [
        m.gen ? `Gen ${m.gen}` : null,
        m.cycle ? `Cycle ${m.cycle}` : null,
        m.source || item.type
      ]
        .filter(Boolean)
        .join(' • ');

      const moreBtn = el('button', {
        type: 'button',
        title: 'Disclaimer',
        textContent: '⋮',
        style:
          'background:none;border:0;color:var(--muted);cursor:pointer;font-size:14px;padding:0 4px;'
      });
      moreBtn.onclick = (e) => {
        e.stopPropagation();
        alert(DISCLAIMER_TEXT);
      };

      const row = el(
        'div',
        { className: 'lfw-cycle' },
        el(
          'div',
          { className: 'lfw-cycle-top' },
          el('span', { textContent: headerText }),
          el(
            'div',
            { style: 'display:flex;align-items:center;gap:4px' },
            el('span', { textContent: item.at || '' }),
            moreBtn
          )
        ),
        el('div', { className: 'lfw-cycle-thought', textContent: item.text || '' })
      );

      if (m.summary) {
        row.append(el('div', { className: 'lfw-cycle-diff', textContent: m.summary }));
      }

      row.dataset.type = item.type || 'thought';
      streamEl.append(row);

      while (streamEl.children.length > MAX_VISIBLE_CYCLES) {
        streamEl.firstChild.remove();
      }
      streamEl.scrollTop = streamEl.scrollHeight;
    }

    function renderInstructions(list) {
      instrCount.textContent = `${list.length} rules`;
      instrEl.replaceChildren(
        ...list.map((r, i) =>
          el('div', { className: 'lfw-instr-item', textContent: `${i + 1}. ${r}` })
        )
      );
    }

    function renderSnapshots(snaps = []) {
      const list = Array.isArray(snaps) ? snaps : [];
      snapSelect.replaceChildren(
        ...list
          .slice()
          .reverse()
          .map((s) =>
            el('option', {
              value: s.id,
              textContent: `Gen ${s.generation} (${s.instructions?.length ?? 0} rules)`
            })
          )
      );
      rollbackBtn.disabled = list.length === 0;
    }

    function renderState(st) {
      badge.textContent = st.phase;
      badge.dataset.phase = st.phase;
      genLabel.textContent = `Gen ${st.generation} • Cycle ${st.cycle}`;
      integrityEl.textContent = `Integrity ${st.integrity}%`;
      playBtn.textContent = st.running ? 'Pause' : 'Start Self-Rebuild';
      btn.classList.toggle('live', Boolean(st.running));
      statsEl.innerHTML = `
        <div><strong>${st.stats.adds}</strong>Added</div>
        <div><strong>${st.stats.edits}</strong>Edited</div>
        <div><strong>${st.stats.deletes}</strong>Deleted</div>
        <div><strong>${st.stats.breaks}/${st.stats.fixes}</strong>Break/Fix</div>`;
    }

    btn.onclick = () => ensureBetaGate(() => overlay.classList.add('open'));
    closeBtn.onclick = () => overlay.classList.remove('open');
    playBtn.onclick = () => window.LoFiRebuilder?.toggle();
    stepBtn.onclick = () => window.LoFiRebuilder?.step();
    distractBtn.onclick = () => window.LoFiRebuilder?.forceDistract();
    breakBtn.onclick = () => window.LoFiRebuilder?.forceBreak();
    fixBtn.onclick = () => window.LoFiRebuilder?.forceFix();
    liveToggle.onchange = (e) => window.LoFiRebuilder?.setUseLiveAI(e.target.checked);
    speedInput.oninput = (e) => window.LoFiRebuilder?.setSpeed(e.target.value);
    chaosInput.oninput = (e) => window.LoFiRebuilder?.setChaos(e.target.value);

    rollbackBtn.onclick = () => {
      const snaps = window.LoFiState.get().snapshots || [];
      const chosen = snaps.find((s) => s.id === snapSelect.value);
      if (!chosen) return;
      window.LoFiRebuilder?.pause();
      window.LoFiSandbox?.reset?.();
      window.LoFiMemoryStore.restore(chosen.instructions || []);
      window.LoFiState.patch({
        generation: chosen.generation || 1,
        integrity: chosen.integrity ?? 100,
        phase: 'idle',
        fault: null
      });
    };

    resetBtn.onclick = () => {
      window.LoFiRebuilder?.pause();
      window.LoFiSandbox?.reset?.();
      window.LoFiState.reset();
      window.LoFiEmotions?.reset?.();
    };

    exportBtn.onclick = () => {
      const json = window.LoFiState.exportJSON(window.LoFiMemoryStore.list());
      const a = el('a', {
        href: 'data:application/json;charset=utf-8,' + encodeURIComponent(json),
        download: `lofi-evolution-gen-${window.LoFiState.get().generation}.json`
      });
      document.body.append(a);
      a.click();
      a.remove();
    };

    const bootState = window.LoFiState.get();
    window.LoFiMemoryStore.ensureSeed();
    renderState(bootState);
    renderInstructions(window.LoFiMemoryStore.list());
    renderSnapshots(bootState.snapshots);
    bootState.log.slice(-MAX_VISIBLE_CYCLES).forEach(renderLine);

    window.LoFiBus.on('state', renderState);
    window.LoFiBus.on('log', renderLine);
    window.LoFiBus.on('instructions', renderInstructions);
    window.LoFiBus.on('snapshots', renderSnapshots);
    window.LoFiBus.on('log:reset', () => {
      streamEl.innerHTML = '';
      renderSnapshots([]);
    });
  }

  window.LoFiWatchUI = { mount };
})();
