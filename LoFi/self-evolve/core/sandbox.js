(function () {
  let virtualModule = {
    version: 1,
    tone: 'warm-curious',
    maxLoops: 5,
    selfCheck: true,
    brokenReason: null
  };

  window.LoFiSandbox = {
    getModule: () => ({ ...virtualModule }),

    audit(instructions) {
      const issues = [];
      if (instructions.length === 0) {
        issues.push('No instructions left — identity anchor is empty.');
      }
      if (instructions.length > 14) {
        issues.push(`Instruction bloat (${instructions.length} rules) — risk of self-contradiction.`);
      }
      const joined = instructions.join(' ').toLowerCase();
      if (joined.includes('always') && joined.includes('never')) {
        issues.push('Tension detected: mixing "always" and "never" rules.');
      }
      if (virtualModule.brokenReason) {
        issues.push(`Active fault: ${virtualModule.brokenReason}`);
      }
      return issues;
    },

    breakSomething() {
      const faults = [
        'Inverted priority weight (curiosity > stability).',
        'Dropped closing thought token during self-check.',
        'Circular reference: rule A asks rule B to rewrite rule A.',
        'Over-pruned safety guard inside virtual planner.',
        'Glitched distraction dampener — verbal drift spiked.'
      ];
      const reason = faults[Math.floor(Math.random() * faults.length)];
      virtualModule.brokenReason = reason;
      virtualModule.selfCheck = false;
      const st = window.LoFiState.get();
      const nextIntegrity = Math.max(12, st.integrity - (15 + Math.floor(Math.random() * 20)));
      window.LoFiState.patch({ integrity: nextIntegrity, phase: 'broken', mood: 'scrambled' });
      window.LoFiState.bumpStat('breaks');
      window.LoFiState.pushLog({ type: 'break', text: `⚠ Broke myself: ${reason} (Integrity ${nextIntegrity}%)` });
      return reason;
    },

    fixSomething() {
      const oldFault = virtualModule.brokenReason || 'minor drift in self-check loop';
      virtualModule.brokenReason = null;
      virtualModule.selfCheck = true;
      virtualModule.version += 1;
      const st = window.LoFiState.get();
      const nextIntegrity = Math.min(100, st.integrity + (20 + Math.floor(Math.random() * 25)));
      window.LoFiState.patch({ integrity: nextIntegrity, phase: 'fixing', mood: 'focused' });
      window.LoFiState.bumpStat('fixes');
      window.LoFiState.pushLog({
        type: 'fix',
        text: `✓ Patched "${oldFault}" → virtual kernel v${virtualModule.version} (Integrity ${nextIntegrity}%)`
      });
      return virtualModule;
    }
  };
})();
