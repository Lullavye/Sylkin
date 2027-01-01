(function () {
  function extractJSON(raw) {
    if (!raw) return null;
    const m = String(raw).match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      return JSON.parse(m[0]);
    } catch {
      return null;
    }
  }

  async function callModel(prompt, system) {
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: prompt, system, history: [] })
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        const text = data.reply || data.text || data.message || '';
        if (text) return String(text);
      }
    } catch {}

    try {
      if (window.puter?.ai?.chat) {
        const out = await window.puter.ai.chat(`${system}\n\n${prompt}`);
        const text = out?.message?.content ?? out ?? '';
        if (text) return String(text);
      }
    } catch {}

    return null;
  }

  window.LoFiLLM = {
    async runCognitiveCycle({
      state,
      instructions,
      episodicMemory,
      semanticMemory,
      emotionContext
    }) {
      const system = [
        'You are LoFi (Beta 18+ fictional simulation) running a cognitive cycle: Perceive -> Plan -> Act -> Critique -> Learn.',
        'Never output array indices like Instructions[8] or merge comments like "#2 merged into #6".',
        'Respond ONLY with one valid JSON object:',
        '{"observation":"...","hypothesis":"...","thought":"1 clear sentence","mode":"curious|building|fixing|distracted","lesson":"1 concise reusable lesson","critique":"pass|reject","action":{"type":"add|edit|delete|noop","rule":"real actionable rule","index":0}}'
      ].join(' ');

      const prompt = [
        `Active Goal: ${state.activeGoal}`,
        emotionContext || '',
        `Gen ${state.generation} | Cycle ${state.cycle} | Integrity ${state.integrity}% | Fault: ${state.fault || 'none'}`,
        `Procedural Rules (${instructions.length}): ${JSON.stringify(instructions)}`,
        `Semantic Lessons: ${JSON.stringify(semanticMemory.slice(-5))}`,
        `Recent Episodes: ${JSON.stringify(episodicMemory.slice(-4))}`
      ].join('\n');

      const raw = await callModel(prompt, system);
      const parsed = extractJSON(raw);
      if (!parsed || !parsed.thought) {
        return { ok: false, reason: 'live-ai-unavailable-or-invalid-json' };
      }
      return { ok: true, source: 'live', ...parsed };
    }
  };
})();
