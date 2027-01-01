(function () {
  let kernel = { version: 1, fault: null };

  window.LoFiSandbox = {
    getFault: () => kernel.fault,
    getVersion: () => kernel.version,

    induceFault(reason) {
      if (kernel.fault) return kernel.fault; // prevents duplicate stacked breaks
      kernel.fault = String(reason || 'self-check drift').slice(0, 120);
      const st = window.LoFiState.get();
      const integrity = Math.max(15, st.integrity - 18);
      window.LoFiState.patch({ integrity, phase: 'broken', fault: kernel.fault });
      window.LoFiState.bumpStat('breaks');
      return kernel.fault;
    },

    repairFault(note) {
      const prev = kernel.fault;
      kernel.fault = null;
      kernel.version += 1;
      const st = window.LoFiState.get();
      const integrity = Math.min(100, st.integrity + 22);
      window.LoFiState.patch({ integrity, phase: 'fixing', fault: null });
      window.LoFiState.bumpStat('fixes');
      return { prev, version: kernel.version, note: note || 're-anchored' };
    },

    reset() {
      kernel = { version: 1, fault: null };
      window.LoFiState.patch({ fault: null });
    }
  };
})();
