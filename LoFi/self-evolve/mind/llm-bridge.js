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
    async runCognitiveCycle({ state, instructions, episodicMemory, semanticMemory, activeGoal }) {
      const system = [
        'You are LoFi, an autonomous cognitive agent running a single reasoning cycle: Perceive -> Plan -> Act -> Critique -> Learn.',
        'Do NOT output array indices like Instructions[8], do NOT write comments like "#2 merged into #6", and do NOT output markdown.',
        'Respond ONLY with one valid JSON object:',
        '{"observation":"what you notice right now","hypothesis":"what you expect to improve","thought":"your inner reasoning in 1 clear sentence","mode":"curious|building|fixing|distracted","lesson":"1 concise reusable fact learned","action":{"type":"add|edit|delete|noop","rule":"real actionable rule if add/edit","index":0},"critique":"pass|reject","critiqueReason":"why the action is or is not genuinely useful"}'
      ].join(' ');

      const prompt = [
        `Active Goal: ${activeGoal}`,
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
