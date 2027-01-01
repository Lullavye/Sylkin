(function () {
  function getInstrKey() {
    try {
      if (typeof INSTR_KEY === 'string') return INSTR_KEY;
    } catch {}
    const uid = localStorage.getItem('sylkin_uid') || 'guest';
    return `lofi_instructions_${uid}`;
  }

  const seedRules = [
    'Stay curious about why my own rules exist.',
    'Prefer clarity over noise when answering.',
    'Test one assumption before deleting it.'
  ];

  function read() {
    try {
      const list = JSON.parse(localStorage.getItem(getInstrKey()) || '[]');
      return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  }

  function write(list) {
    try {
      localStorage.setItem(getInstrKey(), JSON.stringify(list));
    } catch {}
    if (typeof window.renderInstructions === 'function') {
      try { window.renderInstructions(); } catch {}
    }
    window.LoFiBus?.emit('instructions', list);
    return list;
  }

  window.LoFiMemoryStore = {
    getKey: getInstrKey,
    list: read,
    ensureSeed() {
      const current = read();
      if (current.length === 0) return write([...seedRules]);
      return current;
    },
    add(rule) {
      const clean = String(rule || '').trim();
      if (!clean) return { ok: false, list: read() };
      const list = read();
      if (list.includes(clean)) return { ok: false, list };
      list.push(clean);
      write(list);
      window.LoFiState?.bumpStat('adds');
      window.LoFiState?.pushLog({ type: 'add', text: `+ Added instruction: "${clean}"` });
      return { ok: true, rule: clean, list };
    },
    edit(index, nextRule) {
      const list = read();
      if (index < 0 || index >= list.length) return { ok: false, list };
      const prev = list[index];
      const clean = String(nextRule || '').trim();
      if (!clean || clean === prev) return { ok: false, list };
      list[index] = clean;
      write(list);
      window.LoFiState?.bumpStat('edits');
      window.LoFiState?.pushLog({
        type: 'edit',
        text: `~ Edited instruction #${index + 1}:\n  - "${prev}"\n  + "${clean}"`
      });
      return { ok: true, prev, next: clean, index, list };
    },
    remove(index) {
      const list = read();
      if (index < 0 || index >= list.length) return { ok: false, list };
      const [removed] = list.splice(index, 1);
      write(list);
      window.LoFiState?.bumpStat('deletes');
      window.LoFiState?.pushLog({ type: 'delete', text: `− Deleted instruction: "${removed}"` });
      return { ok: true, removed, index, list };
    },
    restore(snapshotInstructions) {
      if (!Array.isArray(snapshotInstructions)) return read();
      const next = write([...snapshotInstructions]);
      window.LoFiState?.pushLog({ type: 'rebuild', text: `↺ Restored ${next.length} instructions from snapshot.` });
      return next;
    }
  };
})();
