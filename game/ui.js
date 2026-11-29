// ui.js — the HUD, toolbar and result overlay.
// One job: move numbers and labels between the game state and the DOM.

export class FoundryUI {
  constructor(game) {
    this.game = game;
    this.el = (id) => document.getElementById(id);
    this.toastTimer = null;
    this.bindToolbar();
    this.bindButtons();
  }

  bindToolbar() {
    for (const tool of document.querySelectorAll('.tool')) {
      tool.addEventListener('click', () => {
        this.game.setTool(tool.dataset.tool);
        this.markTool(tool.dataset.tool);
      });
    }
  }

  markTool(name) {
    for (const tool of document.querySelectorAll('.tool')) {
      tool.classList.toggle('active', tool.dataset.tool === name);
    }
  }

  bindButtons() {
    this.el('btnPour').addEventListener('click', () => this.game.pourIngot());
    this.el('btnPause').addEventListener('click', () => this.game.togglePause());
    this.el('btnSlow').addEventListener('click', () => this.game.toggleSlowMo());
    this.el('btnReset').addEventListener('click', () => this.game.resetLevel());
    this.el('btnNext').addEventListener('click', () => this.game.nextLevel());
    this.el('btnNextLevel').addEventListener('click', () => {
      this.hideResult();
      this.game.nextLevel();
    });
  }

  /** Refresh every HUD number from the live state. */
  update(state) {
    this.el('chalName').textContent = state.level.name;
    this.el('chalGoal').textContent = state.level.goal;
    this.el('statParts').textContent = `${state.parts.length} / ${state.level.budget}`;
    this.el('statBudget').textContent = `$${state.spent}`;
    this.el('statCast').textContent = `${state.cast} / 1`;
    const mins = Math.floor(state.seconds / 60);
    const secs = Math.floor(state.seconds % 60).toString().padStart(2, '0');
    this.el('statTime').textContent = `${mins}:${secs}`;
    this.el('statScore').textContent = state.score.toLocaleString('en-US');
    const pct = Math.round(Math.min(1, state.maxStress) * 100);
    this.el('stressFill').style.width = `${pct}%`;
    const label = pct >= 100 ? 'CRITICAL — SNAPPING!' : pct >= 70 ? 'High load — brace it!' : pct >= 40 ? 'Loaded' : 'Stable';
    this.el('stressText').textContent = `${label} — ${pct}%`;
    this.el('btnPause').textContent = state.paused ? '▶ RESUME' : '⏸ PAUSE';
    this.el('btnPause').classList.toggle('on', state.paused);
    this.el('btnSlow').classList.toggle('on', state.slowMo);
  }

  toast(text, ms = 2200) {
    const t = this.el('toast');
    t.textContent = text;
    t.style.display = 'block';
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { t.style.display = 'none'; }, ms);
  }

  showResult(result) {
    this.el('resTitle').textContent = 'CAST COMPLETE!';
    this.el('resStars').textContent = '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars);
    this.el('resCast').textContent = `${result.cast} / 1`;
    this.el('resParts').textContent = `${result.partsUsed}`;
    this.el('resDestr').textContent = `${result.destruction}%`;
    const mins = Math.floor(result.seconds / 60);
    const secs = Math.floor(result.seconds % 60).toString().padStart(2, '0');
    this.el('resTime').textContent = `${mins}:${secs}`;
    this.el('resScore').textContent = result.score.toLocaleString('en-US');
    this.el('result').style.display = 'flex';
  }

  hideResult() {
    this.el('result').style.display = 'none';
  }
}
