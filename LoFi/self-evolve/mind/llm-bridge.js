(function () {
  window.LoFiLLM = {
    async think(prompt, useLive = false) {
      if (!useLive) return null;
      try {
        const res = await fetch('/api/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: prompt,
            system: 'You are LoFi observing your own mind. Reply in 1 short, curious, self-aware sentence. No markdown.',
            history: []
          })
        });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data.reply) return String(data.reply).replace(/\[[^\]]+\]\s*/g, '').trim();
        }
      } catch {}
      try {
        if (window.puter?.ai?.chat) {
          const out = await window.puter.ai.chat(prompt);
          const text = String(out?.message?.content ?? out ?? '').trim();
          if (text) return text.slice(0, 220);
        }
      } catch {}
      return null;
    }
  };
})();
