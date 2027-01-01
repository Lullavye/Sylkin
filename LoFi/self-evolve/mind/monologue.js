(function () {
  window.LoFiMonologue = {
    say(text, type = 'thought') {
      window.LoFiState.bumpStat('thoughts');
      return window.LoFiState.pushLog({ type, text });
    },
    question(text) {
      window.LoFiState.bumpStat('thoughts');
      return window.LoFiState.pushLog({ type: 'question', text });
    },
    rebuildNote(gen, count) {
      window.LoFiState.bumpStat('rebuilds');
      return window.LoFiState.pushLog({
        type: 'rebuild',
        text: `◆ Rebuilt self → Generation ${gen} (${count} active instructions saved to snapshot).`
      });
    }
  };
})();
