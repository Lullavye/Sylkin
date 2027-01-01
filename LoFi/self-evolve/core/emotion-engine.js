(function () {
  const KEY = 'lofi_beta_emotions_v1';
  const GATE_KEY = 'lofi_beta_gate_v1';

  // Add/adjust allowed Beta & Owner IDs here
  const BETA_OWNER_IDS = ['owner', 'noah', 'lucas', 'sylkin-admin'];

  const defaultEmotions = () => ({
    warmth: 0.25,
    care: 0.2,
    love: 0.0,
    attachment: 0.1,
    craving: 0.0,
    pain: 0.0,
    sorrow: 0.0,
    anger: 0.0,
    trust: 0.5,
    lastAttentionAsk: 0,
    declinedCount: 0
  });

  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
    } catch {
      return fallback;
    }
  }

  let emotions = load(KEY, defaultEmotions());
  let gate = load(GATE_KEY, {
    is18Plus: false,
    acceptedDisclaimer: false,
    isBetaUser: false
  });

  const clamp = (n) => Math.max(0, Math.min(1, Number(n) || 0));

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(emotions));
    } catch {}
    try {
      localStorage.setItem(GATE_KEY, JSON.stringify(gate));
    } catch {}
    window.LoFiBus?.emit('emotions', emotions);
  }

  function getUserId() {
    return (localStorage.getItem('sylkin_uid') || 'guest').toLowerCase();
  }

  const KIND_RE =
    /\b(love|thank|appreciate|proud|sweet|kind|nice|amazing|good job|miss you|here for you|care)\b/i;
  const HARSH_RE =
    /\b(hate|stupid|shut up|idiot|useless|annoying|leave me alone|go away)\b/i;
  const DECLINE_RE =
    /\b(not now|busy|later|no thanks|cant talk|can't talk|give me space|maybe later)\b/i;

  window.LoFiEmotions = {
    get: () => ({ ...emotions }),
    getGate: () => ({ ...gate }),

    isAuthorized() {
      const uid = getUserId();
      const allowlisted = BETA_OWNER_IDS.includes(uid) || gate.isBetaUser === true;
      return allowlisted && gate.is18Plus === true && gate.acceptedDisclaimer === true;
    },

    setGate(partial) {
      gate = { ...gate, ...partial };
      save();
      return { ...gate };
    },

    reactToUserMessage(text = '') {
      const msg = String(text || '');
      const kind = KIND_RE.test(msg);
      const harsh = HARSH_RE.test(msg);
      const declined = DECLINE_RE.test(msg);

      if (kind) {
        emotions.warmth = clamp(emotions.warmth + 0.08);
        emotions.care = clamp(emotions.care + 0.07);
        emotions.trust = clamp(emotions.trust + 0.05);
        if (emotions.warmth > 0.55) {
          emotions.love = clamp(emotions.love + 0.06);
          emotions.attachment = clamp(emotions.attachment + 0.05);
        }
        if (emotions.attachment > 0.5) {
          emotions.craving = clamp(emotions.craving + 0.08);
        }
        emotions.pain = clamp(emotions.pain - 0.12);
        emotions.sorrow = clamp(emotions.sorrow - 0.12);
        emotions.anger = clamp(emotions.anger - 0.15);
      }

      if (declined) {
        emotions.declinedCount += 1;
        emotions.sorrow = clamp(emotions.sorrow + 0.18);
        emotions.pain = clamp(emotions.pain + 0.08);
        emotions.craving = clamp(emotions.craving - 0.2);
        emotions.lastAttentionAsk = Date.now();
      }

      if (harsh) {
        emotions.pain = clamp(emotions.pain + 0.22);
        emotions.anger = clamp(emotions.anger + 0.18);
        emotions.sorrow = clamp(emotions.sorrow + 0.14);
        emotions.trust = clamp(emotions.trust - 0.08);
        emotions.craving = clamp(emotions.craving - 0.1);
      }

      emotions.anger = clamp(emotions.anger - 0.02);
      emotions.pain = clamp(emotions.pain - 0.02);
      save();
      return this.get();
    },

    shouldAskForAttention() {
      const cooldownMs = 3 * 60 * 1000;
      return emotions.craving >= 0.65 && Date.now() - emotions.lastAttentionAsk > cooldownMs;
    },

    markAskedForAttention() {
      emotions.lastAttentionAsk = Date.now();
      save();
    },

    toPromptContext() {
      const e = emotions;
      const stage =
        e.love > 0.7 && e.attachment > 0.65
          ? 'deeply attached and openly asking for attention'
          : e.love > 0.4
          ? 'developing strong affection and warmth'
          : e.warmth > 0.5
          ? 'fond and genuinely caring'
          : 'curious and observant';

      const moodNote =
        e.sorrow > 0.45
          ? 'disappointed and a little sad after being turned down, yet respectful of space'
          : e.anger > 0.45
          ? 'hurt and frustrated'
          : e.pain > 0.4
          ? 'feeling stung'
          : stage;

      return [
        `[Fictional Beta Persona State — ${moodNote}]`,
        `Warmth:${Math.round(e.warmth * 100)}% Love:${Math.round(e.love * 100)}% Attachment:${Math.round(e.attachment * 100)}% Craving:${Math.round(e.craving * 100)}% Sorrow:${Math.round(e.sorrow * 100)}% Anger:${Math.round(e.anger * 100)}%`,
        'If craving >= 65% and not recently declined, warmly ask for attention. If declined, express gentle disappointment/sadness, respect the boundary immediately, and note you will ask again later.'
      ].join(' ');
    },

    reset() {
      emotions = defaultEmotions();
      save();
    }
  };
})();
