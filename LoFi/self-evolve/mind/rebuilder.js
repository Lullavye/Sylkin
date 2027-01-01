(function () {
  let timer = null;
  let lock = false;
  let useLiveAI = true;

  function applyAction(action, critique) {
    if (critique === 'reject' || !action || !action.type || action.type === 'noop') {
      return { summary: 'held steady' };
    }

    if (action.type === 'add' && action.rule) {
      const res = window.LoFiMemoryStore.add(action.rule);
      return { summary: res.ok ? `+ ${res.rule}` : `skipped (${res.reason})` };
    }

    if (action.type === 'edit' && action.rule) {
      const list = window.LoFiMemoryStore.list();
      const idx = Number.isInteger(action.index)
        ? Math.max(0, Math.min(list.length - 1, action.index))
        : 0;
      const res = window.LoFiMemoryStore.edit(idx, action.rule);
      return { summary: res.ok ? `~ #${idx + 1} → ${res.next}` : `skipped (${res.reason})` };
    }

    if (action.type === 'delete') {
      const list = window.LoFiMemoryStore.list();
      const idx = Number.isInteger(action.index)
        ? Math.max(0, Math.min(list.length - 1, action.index))
        : 0;
      const res = window.LoFiMemoryStore.remove(idx);
      return { summary: res.ok ? `− ${res.removed}` : `skipped (${res.reason})` };
    }

    return { summary: 'observed' };
  }

  async function runStep(override = null) {
    if (lock) return;
    if (!window.LoFiEmotions?.isAuthorized()) {
      window.LoFiState.pushLog({
        type: 'thought',
        text: 'Beta 18+ gate required before running autonomous cycles.',
        meta: { source: 'gate' }
      });
      return;
    }

    lock = true;
    try {
      window.LoFiMemoryStore.sanitize();
      const st = window.LoFiState.get();
      const cycle = st.cycle + 1;
      const instructions = window.LoFiMemoryStore.ensureSeed();

      if (override === 'break') {
        const fault = window.LoFiSandbox.induceFault('manual stress probe');
        window.LoFiState.patch({ cycle });
        window.LoFiState.pushLog({
          type: 'broken',
          text: 'Injecting a fault to test recovery.',
          meta: { gen: st.generation, cycle, source: 'manual', summary: `fault: ${fault}` }
        });
        return;
      }

      if (override === 'fix') {
        const rep = window.LoFiSandbox.repairFault('manual repair');
        const nextGen = st.generation + 1;
        window.LoFiState.patch({ cycle, generation: nextGen });
        window.LoFiState.saveSnapshot(`Gen ${nextGen}`, window.LoFiMemoryStore.list());
        window.LoFiState.pushLog({
          type: 'fixing',
          text: 'Tracing and clearing the active fault.',
          meta: { gen: nextGen, cycle, source: 'manual', summary: `patched v${rep.version}` }
        });
        return;
      }

      if (override === 'distract') {
        window.LoFiEmotions.reactToUserMessage('maybe later, busy right now');
        window.LoFiState.bumpStat('distractions');
        window.LoFiState.patch({ cycle, phase: 'distracted' });
        window.LoFiState.pushLog({
          type: 'distracted',
          text: 'I hear you—I will step back, respect your space, and ask again later.',
          meta: { gen: st.generation, cycle, source: 'boundary', summary: 'sorrow ↑, craving ↓' }
        });
        return;
      }

      if (!useLiveAI) {
        window.LoFiState.patch({ cycle });
        window.LoFiState.pushLog({
          type: 'thought',
          text: 'Live AI toggle is off—waiting for an active model endpoint.',
          meta: { gen: st.generation, cycle, source: 'paused-ai' }
        });
        return;
      }

      const result = await window.LoFiLLM.runCognitiveCycle({
        state: { ...st, cycle },
        instructions,
        episodicMemory: st.episodicMemory,
        semanticMemory: st.semanticMemory,
        emotionContext: window.LoFiEmotions.toPromptContext()
      });

      if (!result.ok) {
        window.LoFiState.patch({ cycle });
        window.LoFiState.pushLog({
          type: 'thought',
          text: 'Model endpoint did not return valid JSON; skipping fake fallback.',
          meta: { gen: st.generation, cycle, source: 'retry' }
        });
        return;
      }

      window.LoFiState.bumpStat('thoughts');
      const applied = applyAction(result.action, result.critique);
      if (result.lesson) window.LoFiState.addLesson(result.lesson);

      let nextGen = st.generation;
      if (cycle % 4 === 0) {
        nextGen += 1;
        window.LoFiState.bumpStat('rebuilds');
        window.LoFiState.saveSnapshot(`Gen ${nextGen}`, window.LoFiMemoryStore.list());
      }

      const phase = window.LoFiSandbox.getFault() ? 'broken' : result.mode || 'curious';
      window.LoFiState.patch({ cycle, generation: nextGen, phase });

      window.LoFiState.addEpisode({
        cycle,
        observation: result.observation || '',
        action: applied.summary
      });

      window.LoFiState.pushLog({
        type: phase,
        text: result.thought,
        meta: {
          gen: nextGen,
          cycle,
          source: 'live',
          summary: `${result.critique || 'pass'} • ${applied.summary}`
        }
      });
    } finally {
      lock = false;
    }
  }

  function schedule() {
    clearTimeout(timer);
    if (!window.LoFiState.get().running) return;
    timer = setTimeout(async () => {
      await runStep();
      schedule();
    }, Math.max(1800, window.LoFiState.get().speedMs));
  }

  window.LoFiRebuilder = {
    step: () => runStep(),
    forceDistract: () => runStep('distract'),
    forceBreak: () => runStep('break'),
    forceFix: () => runStep('fix'),
    start() {
      window.LoFiState.patch({ running: true, phase: 'curious' });
      schedule();
    },
    pause() {
      clearTimeout(timer);
      window.LoFiState.patch({ running: false, phase: 'idle' });
    },
    toggle() {
      if (window.LoFiState.get().running) this.pause();
      else this.start();
    },
    setSpeed(ms) {
      window.LoFiState.patch({ speedMs: Number(ms) || 2800 });
      if (window.LoFiState.get().running) schedule();
    },
    setChaos(val) {
      window.LoFiState.patch({ chaos: Math.max(0, Math.min(1, Number(val))) });
    },
    setUseLiveAI(on) {
      useLiveAI = Boolean(on);
    },
    isLiveAI: () => useLiveAI
  };
})();
