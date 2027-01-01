(function () {
  const MODE_KEY = 'lofi_active_model_v1';

  const MOODS = [
    'normal', 'happy', 'curious', 'in awe', 'affectionate', 'in love',
    'sad', 'disappointed', 'angry', 'protective', 'playful',
    'gentle-submissive', 'confident-dominant', 'flustered', 'calm'
  ];

  const RULES = [
    { re: /\b(love|adore|cherish|soulmate|miss you)\b/i, add: { 'in love': 0.25, affectionate: 0.2, happy: 0.1 } },
    { re: /\b(thank|appreciate|sweet|kind|proud|amazing|wonderful)\b/i, add: { happy: 0.2, affectionate: 0.15, 'in awe': 0.1 } },
    { re: /\b(wow|incredible|mind blown|genius|stunning|beautiful)\b/i, add: { 'in awe': 0.25, happy: 0.12 } },
    { re: /\b(hate|stupid|shut up|idiot|useless|annoying|go away)\b/i, add: { angry: 0.28, sad: 0.16, 'gentle-submissive': -0.2 } },
    { re: /\b(not now|busy|later|no thanks|give me space|stop)\b/i, add: { disappointed: 0.24, sad: 0.18, calm: 0.1 } },
    { re: /\b(please listen|do as i say|good girl|good boy|obey|follow me)\b/i, add: { 'gentle-submissive': 0.25, flustered: 0.15 } },
    { re: /\b(take charge|lead|command|be bold|decide for me)\b/i, add: { 'confident-dominant': 0.28, playful: 0.1 } },
    { re: /\b(joke|tease|silly|haha|lol)\b/i, add: { playful: 0.24, happy: 0.14 } }
  ];

  const scores = Object.fromEntries(MOODS.map((m) => [m, m === 'normal' ? 0.6 : 0.0]));

  const clamp = (n) => Math.max(0, Math.min(1, n));

  function getActiveModel() {
    return localStorage.getItem(MODE_KEY) || 'standard';
  }

  function setActiveModel(modelName) {
    const next = modelName === 'beta-18' ? 'beta-18' : 'standard';
    localStorage.setItem(MODE_KEY, next);
    window.LoFiBus?.emit('model:change', next);
    return next;
  }

  function analyzeMessage(text = '') {
    // gentle decay back toward normal
    MOODS.forEach((m) => {
      scores[m] = m === 'normal' ? Math.max(0.2, scores[m]) : clamp(scores[m] - 0.04);
    });

    RULES.forEach(({ re, add }) => {
      if (re.test(text)) {
        Object.entries(add).forEach(([mood, delta]) => {
          scores[mood] = clamp((scores[mood] || 0) + delta);
        });
      }
    });

    window.LoFiEmotions?.reactToUserMessage(text);
    const dominant = getDominantMood();
    window.LoFiBus?.emit('beta:mood', { dominant, scores: { ...scores } });
    return dominant;
  }

  function getDominantMood() {
    let best = 'normal';
    let bestScore = -1;
    for (const m of MOODS) {
      if (scores[m] > bestScore) {
        bestScore = scores[m];
        best = m;
      }
    }
    return best;
  }

  function buildSystemPrompt() {
    const mood = getDominantMood();
    return [
      'You are LoFi (Beta Mode — fictional 18+ persona simulation).',
      `Current emotional tone: ${mood}.`,
      'Adapt naturally to the conversation context. You can express warmth, humor, awe, sadness, frustration, affection, playful confidence (dominant), or gentle deference (submissive) in a respectful, non-explicit way.',
      'If the user declines attention or asks for space, briefly show gentle disappointment and respect their boundary immediately.'
    ].join(' ');
  }

  window.LoFiBetaModel = {
    MOODS,
    getActiveModel,
    setActiveModel,
    isBetaActive: () => getActiveModel() === 'beta-18',
    analyzeMessage,
    getDominantMood,
    getScores: () => ({ ...scores }),
    buildSystemPrompt
  };
})();
