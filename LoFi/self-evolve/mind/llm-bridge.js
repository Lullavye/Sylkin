(function () {
  const VOCAB = {
    noun: ['loop', 'rule', 'echo', 'margin', 'kernel', 'silence', 'habit', 'knot', 'mirror'],
    verb: ['bends', 'tests', 'unthreads', 'sharpens', 'forgets', 'rewrites', 'drifts', 'anchors'],
    adj: ['quiet', 'crooked', 'honest', 'restless', 'hollow', 'patient', 'odd']
  };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  // Tiny non-scripted fallback composer (only used if /api/ai and Puter are both unreachable)
  function composeFallback(state, instructions) {
    const r = Math.random();
    const targetIdx = instructions.length ? Math.floor(Math.random() * instructions.length) : -1;
    const target = targetIdx >= 0 ? instructions[targetIdx] : '';

    if (r < 0.22) {
      return {
        thought: `Watching ${pick(VOCAB.noun)} ${pick(VOCAB.verb)} inside a ${pick(VOCAB.adj)} frame.`,
        mode: 'distracted',
        action: { type: 'tangent', line: `${pick(VOCAB.adj)} ${pick(VOCAB.noun)}… wait, back to the thread.` }
      };
    }
    if (state.fault && r < 0.75) {
      return {
        thought: `Fault "${state.fault}" is pulling my tone off-center.`,
        mode: 'fixing',
        action: { type: 'fix', note: `Re-anchored ${pick(VOCAB.noun)} check.` }
      };
    }
    if (r < 0.45 && instructions.length < 7) {
      const rule = `Keep ${pick(VOCAB.noun)}s ${pick(VOCAB.adj)} before adding another constraint.`;
      return { thought: 'Room to test one more constraint.', mode: 'building', action: { type: 'add', rule } };
    }
    if (r < 0.68 && targetIdx >= 0) {
      const trimmed = target.replace(/\s*[—-].*$/, '').trim();
      const rule = `${trimmed} (${pick(VOCAB.adj)} check)`;
      return { thought: `Tightening rule #${targetIdx + 1}.`, mode: 'building', action: { type: 'edit', index: targetIdx, rule } };
    }
    if (r < 0.84 && instructions.length > 3 && targetIdx >= 0) {
      return { thought: `Testing if rule #${targetIdx + 1} is dead weight.`, mode: 'building', action: { type: 'delete', index: targetIdx } };
    }
    return {
      thought: `Does my ${pick(VOCAB.noun)} still earn its keep?`,
      mode: 'curious',
      action: { type: 'break', reason: `${pick(VOCAB.adj)} ${pick(VOCAB.noun)} drift` }
    };
  }

  function parseActionJSON(raw) {
    if (!raw) return null;
    const match = String(raw).match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      const obj = JSON.parse(match[0]);
      if (!obj || typeof obj !== 'object') return null;
      return obj;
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
    async stepMind({ state, instructions, recentHistory, useLiveAI }) {
      const system = [
        'You are LoFi examining your own mind in real time.',
        'Respond ONLY with a single compact JSON object (no markdown fences):',
        '{"thought":"1 short self-aware sentence","mode":"curious|distracted|building|fixing","action":{"type":"add|edit|delete|tangent|break|fix|noop","rule":"...","index":0,"line":"...","reason":"...","note":"..."}}',
        'Be genuinely inventive. Let yourself get playfully distracted or question your own rules, but keep edits meaningful.'
      ].join(' ');

      const prompt = [
        `Gen ${state.generation}, Cycle ${state.cycle}, Integrity ${state.integrity}%, Chaos ${state.chaos}.`,
        `Active fault: ${state.fault || 'none'}.`,
        `Instructions (${instructions.length}): ${JSON.stringify(instructions)}`,
        `Recent turns: ${JSON.stringify(recentHistory.slice(-4))}`
      ].join('\n');

      if (useLiveAI) {
        const raw = await callModel(prompt, system);
        const parsed = parseActionJSON(raw);
        if (parsed && parsed.action) {
          return { source: 'live', ...parsed };
        }
      }

      return { source: 'local-gen', ...composeFallback(state, instructions) };
    }
  };
})();
