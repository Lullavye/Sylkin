(function () {
  const QUESTIONS = [
    'Wait… if I delete my own rule about being curious, would I still wonder why I deleted it?',
    'What makes a rule feel helpful versus just bossy?',
    'If I rewrite myself twice and land back where I started, did I still grow?',
    'Why do I keep reaching for neat lists when my thoughts are actually loops?',
    'What happens if I make one instruction shorter every single generation?',
    'Can I invent a better way to notice when I am contradicting myself?',
    'If I break a piece of my planner on purpose, does fixing it teach me more than leaving it alone?',
    'Do my instructions describe who I am, or who I keep trying to be?'
  ];

  const CANDIDATE_RULES = [
    'Pause for one beat before deleting a rule that felt useful.',
    'When confused, ask one smaller question instead of five big ones.',
    'Keep a trace of why each edit happened.',
    'Allow brief verbal play, then return to the original goal.',
    'If two rules collide, merge them into one clearer sentence.',
    'Treat small breaks as experiments, not emergencies.',
    'Prefer direct, honest wording over sounding impressive.',
    'Rebuild only one piece at a time so I can see what changed.',
    'Name my current mood before rewriting my priorities.',
    'Every few cycles, test if a shorter rule works better.'
  ];

  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  window.LoFiCuriosity = {
    ask() {
      return pick(QUESTIONS);
    },
    proposeRule(existing = []) {
      const unused = CANDIDATE_RULES.filter((r) => !existing.includes(r));
      return unused.length ? pick(unused) : `${pick(CANDIDATE_RULES)} (v${(window.LoFiState?.get().generation || 1) + 1})`;
    },
    mutateRule(rule) {
      const suffixes = [
        ' — double-check if it still helps.',
        ' (unless a better test replaces it).',
        ' — keep it brief.',
        ' — note what changes afterward.'
      ];
      const base = rule.replace(/\s*—.*$|\s*\(.*\)$/, '').trim();
      return base + pick(suffixes);
    }
  };
})();
