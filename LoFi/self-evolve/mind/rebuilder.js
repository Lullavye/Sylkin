(function () {
  let timer = null;
  let lock = false;
  let useLiveAI = true;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function applyAction(action, list) {
    if (!action || !action.type) return { summary: 'observed' };

    if (action.type === 'add' && action.rule) {
      const res = window.LoFiMemoryStore.add(String(action.rule).slice(0, 140));
      return { summary: res.ok ? `+ ${res.rule}` : 'kept existing rules' };
    }
    if (action.type === 'edit' && list.length) {
      const idx = Number.isInteger(action.index)
        ? Math.max(0, Math.min(list.length - 1, action.index))
        : Math.floor(Math.random() * list.length);
      const nextRule = String(action.rule || list[idx]).slice(0, 140);
      const res = window.LoFiMemoryStore.edit(idx, nextRule);
      return { summary: res.ok ? `~ #${idx + 1} → ${res.next}` : 'unchanged' };
    }
    if (action.type === 'delete' && list.length > 2) {
      const idx = Number.isInteger(action.index)
        ? Math.max(0, Math.min(list.length - 1, action.index))
        : Math.floor(Math.random() * list.length);
      const res = window.LoFiMemoryStore.remove(idx);
      return { summary: res.ok ? `− ${res.removed}` : 'kept rule' };
    }
    if (action.type === 'tangent') {
      window.LoFiState.bumpStat('distractions');
      return { summary: `drift: ${String(action.line || 'wandering loop').slice(0, 90)}` };
    }
    if (action.type === 'break') {
      const fault = window.LoFiSandbox.induceFault(action.reason);
      return { summary: `fault: ${fault}` };
    }
    if (action.type === 'fix') {
      const rep = window.LoFiSandbox.repairFault(action.note);
      return { summary: `patched v${rep.version}` };
    }
    return { summary: 'held steady' };
  }

  async function runStep(overrideAction = null) {
    if (lock) return;
    lock = true;
    try {
      const st = window.LoFiState.get();
      const cycle = st.cycle + 1;
      const list = window.LoFiMemoryStore.ensureSeed();
      const recent = st.log.slice(-4).map((x) => x.text);

      let turn;
      if (overrideAction === 'distract') {
        turn = await window.LoFiLLM.stepMind({
          state: { ...st, cycle, chaos: 1 },
          instructions: list,
          recentHistory: recent,
          useLiveAI
        });
        turn.mode = 'distracted';
        turn.action = { type: 'tangent', line: turn.action?.line || turn.thought };
      } else if (overrideAction === 'break') {
        turn = {
          source: 'manual',
          thought: 'Injecting a fault to see how my rules react.',
          mode: 'broken',
          action: { type: 'break', reason: 'manual stress probe' }
        };
      } else if (overrideAction === 'fix') {
        turn = {
          source: 'manual',
          thought: 'Tracing and clearing the active fault.',
          mode: 'fixing',
          action: { type: 'fix', note: 'manual repair' }
        };
      } else {
        turn = await window.LoFiLLM.stepMind({ state: { ...st, cycle }, instructions: list, recentHistory: recent, useLiveAI });
      }

      window.LoFiState.bumpStat('thoughts');
      const applied = applyAction(turn.action, list);
      const nextList = window.LoFiMemoryStore.list();

      let nextGen = st.generation;
      if (turn.action?.type === 'fix' || cycle % 4 === 0) {
        nextGen += 1;
        window.LoFiState.saveSnapshot(`Gen ${nextGen}`, nextList);
        window.LoFiState.bumpStat('rebuilds');
      }

      const phase = window.LoFiSandbox.getFault() ? 'broken' : (turn.mode || 'curious');
      window.LoFiState.patch({ cycle, generation: nextGen, phase });

      window.LoFiState.pushLog({
        type: phase,
        text: turn.thought || '…',
        meta: {
          cycle,
          gen: nextGen,
          source: turn.source,
          summary: applied.summary,
          action: turn.action
        }
      });

      if (phase === 'distracted') {
        await sleep(350);
      }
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
    }, Math.max(1400, window.LoFiState.get().speedMs));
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
      window.LoFiState.patch({ speedMs: Number(ms) || 2600 });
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
