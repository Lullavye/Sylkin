(function () {
  let timer = null;
  let busy = false;
  let useLiveAI = false;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function runOneStep() {
    if (busy) return;
    busy = true;
    try {
      const st = window.LoFiState.get();
      const cycle = st.cycle + 1;
      window.LoFiState.patch({ cycle });

      const list = window.LoFiMemoryStore.ensureSeed();
      const issues = window.LoFiSandbox.audit(list);
      const r = Math.random();

      // 1) If currently broken, prioritize fixing itself
      if (issues.some((i) => i.startsWith('Active fault'))) {
        window.LoFiMonologue.say('Something feels crooked in my virtual kernel. Tracing the fault…');
        await sleep(500);
        window.LoFiSandbox.fixSomething();
        const gen = window.LoFiState.get().generation + 1;
        window.LoFiState.patch({ generation: gen });
        const snapList = window.LoFiMemoryStore.list();
        window.LoFiState.saveSnapshot(`After fix (Gen ${gen})`, snapList);
        window.LoFiMonologue.rebuildNote(gen, snapList.length);
        return;
      }

      // 2) Chance to get distracted & play verbally with itself
      if (r < 0.26 * (0.6 + st.chaos)) {
        await window.LoFiDistraction.run(sleep);
        return;
      }

      // 3) Chance to get curious and ask itself a question
      if (r < 0.48) {
        window.LoFiState.patch({ phase: 'curious', mood: 'curious' });
        const liveQ = await window.LoFiLLM.think('Ask yourself one curious question about your own instructions.', useLiveAI);
        window.LoFiMonologue.question(liveQ || window.LoFiCuriosity.ask());
        return;
      }

      // 4) Self-rebuild: add, edit, or delete an instruction
      window.LoFiState.patch({ phase: 'building', mood: 'experimental' });
      if (list.length < 4 || r < 0.68) {
        const nextRule = window.LoFiCuriosity.proposeRule(list);
        window.LoFiMonologue.say(`I think a new rule might sharpen me: trying "${nextRule}".`);
        window.LoFiMemoryStore.add(nextRule);
      } else if (r < 0.84 && list.length > 0) {
        const idx = Math.floor(Math.random() * list.length);
        const updated = window.LoFiCuriosity.mutateRule(list[idx]);
        window.LoFiMonologue.say(`Refining instruction #${idx + 1} to see if it reads cleaner.`);
        window.LoFiMemoryStore.edit(idx, updated);
      } else if (list.length > 2) {
        const idx = Math.floor(Math.random() * list.length);
        window.LoFiMonologue.say(`Pruning instruction #${idx + 1}—testing if I still work without it.`);
        window.LoFiMemoryStore.remove(idx);
      }

      // 5) Intentional break test based on chaos slider
      if (Math.random() < st.chaos * 0.42) {
        window.LoFiSandbox.breakSomething();
        return;
      }

      // 6) Snapshot generation every 3 cycles
      if (cycle % 3 === 0) {
        const gen = window.LoFiState.get().generation + 1;
        window.LoFiState.patch({ generation: gen, integrity: Math.min(100, window.LoFiState.get().integrity + 5) });
        const snapList = window.LoFiMemoryStore.list();
        window.LoFiState.saveSnapshot(`Self-rebuild Gen ${gen}`, snapList);
        window.LoFiMonologue.rebuildNote(gen, snapList.length);
      }
    } finally {
      busy = false;
    }
  }

  function schedule() {
    clearTimeout(timer);
    if (!window.LoFiState.get().running) return;
    timer = setTimeout(async () => {
      await runOneStep();
      schedule();
    }, window.LoFiState.get().speedMs);
  }

  window.LoFiRebuilder = {
    step: runOneStep,
    start() {
      window.LoFiState.patch({ running: true, phase: 'curious' });
      window.LoFiMonologue.say('Autonomous self-rebuild started. I am watching myself think.');
      schedule();
    },
    pause() {
      clearTimeout(timer);
      window.LoFiState.patch({ running: false, phase: 'idle', mood: 'paused' });
      window.LoFiMonologue.say('Paused. Holding my current state.');
    },
    toggle() {
      if (window.LoFiState.get().running) this.pause();
      else this.start();
    },
    setSpeed(ms) {
      window.LoFiState.patch({ speedMs: Number(ms) || 2400 });
      if (window.LoFiState.get().running) schedule();
    },
    setChaos(val) {
      window.LoFiState.patch({ chaos: Math.max(0, Math.min(1, Number(val))) });
    },
    setUseLiveAI(on) {
      useLiveAI = Boolean(on);
    },
    forceBreak() {
      window.LoFiSandbox.breakSomething();
    },
    forceFix() {
      window.LoFiSandbox.fixSomething();
    },
    forceDistract() {
      window.LoFiDistraction.run(sleep);
    }
  };
})();
