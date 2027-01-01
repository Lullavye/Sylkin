(function () {
  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  };

  function mount() {
    if (document.getElementById('lf-watch-overlay')) return;

    // Header button
    const btn = el('button', {
      id: 'lf-watch-btn',
      type: 'button',
      textContent: 'Watch AI Learn'
    });
    const hdrRight = document.querySelector('.hdr-right');
    if (hdrRight) hdrRight.prepend(btn);

    // Overlay
    const overlay = el('section', { id: 'lf-watch-overlay', 'aria-label': 'Watch LoFi Learn' });
    const badge = el('span', { className: 'lfw-badge', textContent: 'idle' });
    const genLabel = el('span', { style: 'font-size:12.5px;color:var(--muted)', textContent: 'Gen 1' });
    const closeBtn = el('button', { className: 'lfw-btn', type: 'button', textContent: 'Close' });

    const hdr = el('div', { className: 'lfw-hdr' },
      el('div', { className: 'lfw-title' }, 'Watch LoFi Learn', badge, genLabel),
      closeBtn
    );

    const playBtn = el('button', { className: 'lfw-btn primary', type: 'button', textContent: 'Start Self-Rebuild' });
    const stepBtn = el('button', { className: 'lfw-btn', type: 'button', textContent: 'Step Once' });
    const distractBtn = el('button', { className: 'lfw-btn', type: 'button', textContent: 'Distract' });
    const breakBtn = el('button', { className: 'lfw-btn danger', type: 'button', textContent: 'Break Self' });
    const fixBtn = el('button', { className: 'lfw-btn', type: 'button', textContent: 'Fix Self' });
    const exportBtn = el('button', { className: 'lfw-btn', type: 'button', textContent: 'Export JSON' });
    const resetBtn = el('button', { className: 'lfw-btn danger', type: 'button', textContent: 'Reset' });

    const speedInput = el('input', { type: 'range', min: '600', max: '5000', step: '200', value: String(window.LoFiState.get().speedMs) });
    const chaosInput = el('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(window.LoFiState.get().chaos) });

    const controls = el('div', { className: 'lfw-controls' },
      playBtn, stepBtn, distractBtn, breakBtn, fixBtn,
      el('label', { className: 'lfw-slider' }, 'Speed', speedInput),
      el('label', { className: 'lfw-slider' }, 'Chaos', chaosInput),
      exportBtn, resetBtn
    );

    const streamEl = el('div', { className: 'lfw-stream' });
    const instrEl = el('div', { className: 'lfw-stream' });
    const instrCount = el('span', { textContent: '0 rules' });
    const integrityEl = el('span', { textContent: 'Integrity 100%' });

    const statsEl = el('div', { className: 'lfw-stats' });

    const leftCard = el('div', { className: 'lfw-card' },
      el('div', { className: 'lfw-card-hdr' }, 'Inner Monologue & Live Edits', integrityEl),
      streamEl,
      statsEl
    );

    const rightCard = el('div', { className: 'lfw-card' },
      el('div', { className: 'lfw-card-hdr' }, 'Live Instructions', instrCount),
      instrEl
    );

    overlay.append(hdr, controls, el('div', { className: 'lfw-grid' }, leftCard, rightCard));
    document.body.append(overlay);

    function renderLine(item) {
      const row = el('div', { className: 'lfw-line' });
      row.dataset.type = item.type;
      row.append(el('span', { className: 'lfw-ts', textContent: item.at }), document.createTextNode(item.text));
      streamEl.append(row);
      streamEl.scrollTop = streamEl.scrollHeight;
    }

    function renderInstructions(list) {
      instrCount.textContent = `${list.length} rules`;
      instrEl.replaceChildren(...list.map((r, i) =>
        el('div', { className: 'lfw-instr-item', textContent: `${i + 1}. ${r}` })
      ));
    }

    function renderState(st) {
      badge.textContent = st.phase;
      badge.dataset.phase = st.phase;
      genLabel.textContent = `Gen ${st.generation} • Cycle ${st.cycle}`;
      integrityEl.textContent = `Integrity ${st.integrity}%`;
      playBtn.textContent = st.running ? 'Pause' : 'Start Self-Rebuild';
      btn.classList.toggle('live', st.running);
      statsEl.innerHTML = `
        <div><strong>${st.stats.adds}</strong>Added</div>
        <div><strong>${st.stats.edits}</strong>Edited</div>
        <div><strong>${st.stats.deletes}</strong>Deleted</div>
        <div><strong>${st.stats.breaks}/${st.stats.fixes}</strong>Break/Fix</div>`;
    }

    // Wire events
    btn.onclick = () => overlay.classList.add('open');
    closeBtn.onclick = () => overlay.classList.remove('open');
    playBtn.onclick = () => window.LoFiRebuilder.toggle();
    stepBtn.onclick = () => window.LoFiRebuilder.step();
    distractBtn.onclick = () => window.LoFiRebuilder.forceDistract();
    breakBtn.onclick = () => window.LoFiRebuilder.forceBreak();
    fixBtn.onclick = () => window.LoFiRebuilder.forceFix();
    speedInput.oninput = (e) => window.LoFiRebuilder.setSpeed(e.target.value);
    chaosInput.oninput = (e) => window.LoFiRebuilder.setChaos(e.target.value);
    resetBtn.onclick = () => {
      window.LoFiRebuilder.pause();
      window.LoFiState.reset();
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

    // Hydrate
    window.LoFiMemoryStore.ensureSeed();
    renderState(window.LoFiState.get());
    renderInstructions(window.LoFiMemoryStore.list());
    window.LoFiState.get().log.forEach(renderLine);

    window.LoFiBus.on('state', renderState);
    window.LoFiBus.on('log', renderLine);
    window.LoFiBus.on('instructions', renderInstructions);
    window.LoFiBus.on('log:reset', () => { streamEl.innerHTML = ''; });
  }

  window.LoFiWatchUI = { mount };
})();
