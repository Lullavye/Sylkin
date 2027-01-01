(function () {
  function getInstrKey() {
    try {
      if (typeof INSTR_KEY === 'string') return INSTR_KEY;
    } catch {}
    const uid = localStorage.getItem('sylkin_uid') || 'guest';
    return `lofi_instructions_${uid}`;
  }

  const seedRules = [
    'Before acting, state a clear goal and a testable hypothesis.',
    'Prefer simple, direct rules over abstract meta-commentary.',
    'Only modify a rule when an actual failure or contradiction justifies it.'
  ];

  // Blocks fake code pointers, array indices, and merged-log prose
  function isValidRule(rule) {
    const clean = String(rule || '').trim();
    if (clean.length < 10 || clean.length > 160) return false;
    if (/instructions\[\d+\]/i.test(clean)) return false;
    if (/\b#\d+\s+and\s+#\d+\b/i.test(clean)) return false;
    if (/^merged\s+into/i.test(clean)) return false;
    return true;
  }

  function read() {
    try {
      const list = JSON.parse(localStorage.getItem(getInstrKey()) || '[]');
      return Array.isArray(list) ? list.filter((x) => typeof x === 'string' && x.trim()) : [];
    } catch {
      return [];
    }
  }

  function write(list) {
    const clean = list.map((r) => String(r).trim()).filter(Boolean);
    try { localStorage.setItem(getInstrKey(), JSON.stringify(clean)); } catch {}
    if (typeof window.renderInstructions === 'function') {
      try { window.renderInstructions(); } catch {}
    }
    window.LoFiBus?.emit('instructions', clean);
    return clean;
  }

  window.LoFiMemoryStore = {
    getKey: getInstrKey,
    list: read,
    isValidRule,
    ensureSeed() {
      const current = read();
      return current.length === 0 ? write([...seedRules]) : current;
    },
    sanitize() {
      const current = read();
      const seen = new Set();
      const cleaned = current.filter((r) => {
        if (!isValidRule(r)) return false;
        const key = r.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      if (cleaned.length !== current.length) write(cleaned);
      return cleaned;
    },
    add(rule) {
      const clean = String(rule || '').trim();
      if (!isValidRule(clean)) return { ok: false, reason: 'rejected-invalid-rule' };
      const list = read();
      if (list.some((r) => r.toLowerCase() === clean.toLowerCase())) {
        return { ok: false, reason: 'duplicate' };
      }
      list.push(clean);
      write(list);
      window.LoFiState?.bumpStat('adds');
      return { ok: true, rule: clean, list };
    },
    edit(index, nextRule) {
      const list = read();
      const clean = String(nextRule || '').trim();
      if (index < 0 || index >= list.length || !isValidRule(clean)) {
        return { ok: false, reason: 'rejected-invalid-rule' };
      }
      const prev = list[index];
      if (prev === clean) return { ok: false, reason: 'unchanged' };
      list[index] = clean;
      write(list);
      window.LoFiState?.bumpStat('edits');
      return { ok: true, prev, next: clean, index, list };
    },
    remove(index) {
      const list = read();
      if (index < 0 || index >= list.length || list.length <= 2) {
        return { ok: false, reason: 'protected-min-rules' };
      }
      const [removed] = list.splice(index, 1);
      write(list);
      window.LoFiState?.bumpStat('deletes');
      return { ok: true, removed, index, list };
    },
    restore(snapshotInstructions) {
      if (!Array.isArray(snapshotInstructions)) return read();
      return write([...snapshotInstructions]);
    }
  };
})();
