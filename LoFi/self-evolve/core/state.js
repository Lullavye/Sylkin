(function () {
  const KEY = 'lofi_self_evolve_state_v2';
  const MAX_LOG = 120;
  const MAX_SNAPSHOTS = 25;

  const defaultState = () => ({
    generation: 1,
    cycle: 0,
    phase: 'idle',
    fault: null,
    activeGoal: 'Build a coherent, honest cognitive loop without self-referential rot.',
    integrity: 100,
    running: false,
    speedMs: 2800,
    chaos: 0.35,
    stats: {
      thoughts: 0,
      adds: 0,
      edits: 0,
      deletes: 0,
      distractions: 0,
      breaks: 0,
      fixes: 0,
      rebuilds: 0
    },
    episodicMemory: [],
    semanticMemory: [],
    log: [],
    snapshots: []
  });

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!saved) return defaultState();
      return {
        ...defaultState(),
        ...saved,
        stats: { ...defaultState().stats, ...(saved.stats || {}) }
      };
    } catch {
      return defaultState();
    }
  }

  let state = load();

  function save() {
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({
          ...state,
          episodicMemory: state.episodicMemory.slice(-40),
          semanticMemory: state.semanticMemory.slice(-30),
          log: state.log.slice(-MAX_LOG),
          snapshots: state.snapshots.slice(-MAX_SNAPSHOTS)
        })
      );
    } catch {}
  }

  window.LoFiState = {
    get: () => state,
    save,
    patch(partial) {
      state = { ...state, ...partial };
      save();
      window.LoFiBus?.emit('state', state);
      return state;
    },
    bumpStat(key, by = 1) {
      state.stats[key] = (state.stats[key] || 0) + by;
      save();
      window.LoFiBus?.emit('state', state);
    },
    addEpisode(ep) {
      state.episodicMemory.push(ep);
      if (state.episodicMemory.length > 40) {
        state.episodicMemory = state.episodicMemory.slice(-40);
      }
      save();
    },
    addLesson(lesson) {
      const clean = String(lesson || '').trim();
      if (!clean) return;
      if (!state.semanticMemory.includes(clean)) {
        state.semanticMemory.push(clean);
        if (state.semanticMemory.length > 30) {
          state.semanticMemory = state.semanticMemory.slice(-30);
        }
        save();
      }
    },
    pushLog(entry) {
      const item = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        at: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        }),
        type: entry.type || 'thought',
        text: entry.text || '',
        meta: entry.meta || null
      };
      state.log.push(item);
      if (state.log.length > MAX_LOG) state.log = state.log.slice(-MAX_LOG);
      save();
      window.LoFiBus?.emit('log', item);
      return item;
    },
    saveSnapshot(label, instructions) {
      const snap = {
        id: `gen-${state.generation}-${Date.now().toString(36)}`,
        generation: state.generation,
        label,
        at: new Date().toISOString(),
        integrity: state.integrity,
        instructions: [...instructions]
      };
      state.snapshots.push(snap);
      if (state.snapshots.length > MAX_SNAPSHOTS) {
        state.snapshots = state.snapshots.slice(-MAX_SNAPSHOTS);
      }
      save();
      window.LoFiBus?.emit('snapshots', state.snapshots);
      return snap;
    },
    reset() {
      state = defaultState();
      save();
      window.LoFiBus?.emit('state', state);
      window.LoFiBus?.emit('log:reset', null);
      window.LoFiBus?.emit('snapshots', state.snapshots);
    },
    exportJSON(instructions) {
      return JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          disclaimer:
            'Fictional Beta Simulation (18+): All AI thoughts and emotions are generated text.',
          state,
          instructions
        },
        null,
        2
      );
    }
  };
})();
