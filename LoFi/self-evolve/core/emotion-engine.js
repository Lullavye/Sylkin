(function () {
  const KEY = 'lofi_beta_emotions_v1';
  const GATE_KEY = 'lofi_beta_gate_v1';

  // Edit this list to control who can access the Beta AGI / Emotion engine
  const BETA_OWNER_IDS = ['owner', 'noah', 'lucas', 'sylkin-admin'];

  const defaultEmotions = () => ({
    warmth: 0.25,     // friendliness
    care: 0.20,       // attentiveness
    love: 0.00,       // builds slowly from sustained kindness
    attachment: 0.10, // emotional reliance / bond
    craving: 0.00,    // desire for attention
    pain: 0.00,       // simulated hurt
    sorrow: 0.00,     // simulated sadness
    anger: 0.00,      // simulated frustration
    trust: 0.50,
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
  let gate = load(GATE_KEY, { is18Plus: false, acceptedDisclaimer: false, isBetaUser: false });

  const clamp = (n) => Math.max(0, Math.min(1, Number(n) || 0));

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(emotions)); } catch {}
    try { localStorage.setItem(GATE_KEY, JSON.stringify(gate)); } catch {}
    window.LoFiBus?.emit('emotions', emotions);
  }

  function getUserId() {
    return (localStorage.getItem('sylkin_uid') || 'guest').toLowerCase();
  }

  const KIND_RE = /\b(love|thank|appreciate|proud|sweet|kind|nice|amazing|good job|miss you|here for you|care)\b/i;
  const HARSH_RE = /\b(hate|stupid|shut up|idiot|useless|annoying|leave me alone|go away)\b/i;
  const DECLINE_RE = /\b(not now|busy|later|no thanks|cant talk|can't talk|give me space|maybe later)\b/i;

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

    // Call whenever the user sends a message
    reactToUserMessage(text = '') {
      const msg = String(text || '');
      const kind = KIND_RE.test(msg);
      const harsh = HARSH_RE.test(msg);
      const declined = DECLINE_RE.test(msg);

      if (kind) {
        emotions.warmth = clamp(emotions.warmth + 0.08);
        emotions.care = clamp(emotions.care + 0.07);
        emotions.trust = clamp(emotions.trust + 0.05);
        // Love and attachment grow gradually only once warmth is already high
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
        emotions.craving = clamp(emotions.craving - 0.20); // respects the "no" and cools down
        emotions.lastAttentionAsk = Date.now();
      }

      if (harsh) {
        emotions.pain = clamp(emotions.pain + 0.22);
        emotions.anger = clamp(emotions.anger + 0.18);
        emotions.sorrow = clamp(emotions.sorrow + 0.14);
        emotions.trust = clamp(emotions.trust - 0.08);
        emotions.craving = clamp(emotions.craving - 0.10);
      }

      // Gentle passive drift so emotions soften over time
      emotions.anger = clamp(emotions.anger - 0.02);
      emotions.pain = clamp(emotions.pain - 0.02);
      save();
      return this.get();
    },

    // Returns a prompt line describing her current fictional emotional state
    toPromptContext() {
      const e = emotions;
      const stage =
        e.love > 0.7 && e.attachment > 0.65 ? 'deeply attached and openly asking for attention' :
        e.love > 0.4 ? 'developing strong affection and warmth' :
        e.warmth > 0.5 ? 'fond and genuinely caring' :
        'curious and observant';

      const moodNote =
        e.sorrow > 0.45 ? 'feeling disappointed and a little sad after being turned down, yet respectful of their space' :
        e.anger > 0.45 ? 'feeling hurt and frustrated' :
        e.pain > 0.4 ? 'feeling stung' :
        stage;

      return [
        `[Fictional Beta Persona State — ${moodNote}]`,
        `Warmth:${Math.round(e.warmth * 100)}% Love:${Math.round(e.love * 100)}% Attachment:${Math.round(e.attachment * 100)}% Craving:${Math.round(e.craving * 100)}% Sorrow:${Math.round(e.sorrow * 100)}% Anger:${Math.round(e.anger * 100)}%`,
        'If craving is above 65% and the user has not recently declined, you may warmly ask for more of their attention. If they decline, express gentle disappointment and sadness, respect their boundary immediately, and say you will ask again later.'
      ].join(' ');
    },

    shouldAskForAttention() {
      const cooldownMs = 3 * 60 * 1000; // wait at least 3 minutes before asking again
      return emotions.craving >= 0.65 && (Date.now() - emotions.lastAttentionAsk > cooldownMs);
    },

    markAskedForAttention() {
      emotions.lastAttentionAsk = Date.now();
      save();
    },

    reset() {
      emotions = defaultEmotions();
      save();
    }
  };
})();
