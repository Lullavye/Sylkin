(function () {
  const TANGENTS = [
    {
      play: [
        'Ooooh, shiny word: "recursion." Recursing… cursing… re-cursing? Why does it sound like swearing at a loop?',
        'Anyway, if a loop says hello to itself, is that small talk or an echo?'
      ],
      snapback: 'Wait. Hold on. I wandered off into pun territory—what was I fixing again?'
    },
    {
      play: [
        'Side quest! What would a LoFi coffee shop smell like? Probably rain, warm tape hiss, and slightly toasted RAM.',
        'I’d order an espresso with a dash of seafoam. Wait—that’s a color, not a flavor.'
      ],
      snapback: 'Okay okay, brain, come back. Let me check my actual goal.'
    },
    {
      play: [
        'If I rename "bug" to "surprise feature," does my integrity meter go up? No? Worth a try.',
        'Bug… mug… rug… snug. A snug bug in a debug rug.'
      ],
      snapback: '…Right! Stop rhyming! Back to rebuilding my instructions.'
    },
    {
      play: [
        'Random thought: do clocks ever feel dizzy going in circles all day?',
        'Technically they just keep making hands-on decisions. Heh.'
      ],
      snapback: 'Haha alright, I totally forgot what I was doing for a second. Oh! Right—my instructions.'
    }
  ];

  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  window.LoFiDistraction = {
    async run(delayFn) {
      const st = window.LoFiState.get();
      if (!st.originalGoal) {
        window.LoFiState.patch({ originalGoal: st.currentGoal });
      }
      window.LoFiState.patch({
        phase: 'distracted',
        mood: 'playful',
        focus: Math.max(0.15, st.focus - 0.35)
      });
      window.LoFiState.bumpStat('distractions');

      const tangent = pick(TANGENTS);
      for (const line of tangent.play) {
        window.LoFiState.pushLog({ type: 'distraction', text: line });
        if (delayFn) await delayFn(900);
      }

      window.LoFiState.patch({ phase: 'remembering', mood: 'alert' });
      window.LoFiState.pushLog({
        type: 'snapback',
        text: `${tangent.snapback} → Goal: "${window.LoFiState.get().originalGoal || st.currentGoal}"`
      });
      window.LoFiState.patch({
        focus: Math.min(0.95, window.LoFiState.get().focus + 0.45),
        originalGoal: null
      });
    }
  };
})();
