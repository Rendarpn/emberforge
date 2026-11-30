// main.js — EMBERFORGE entry point: engine, input, game loop, scoring and
// the deterministic staged shots (?shot=hero|build|fracture|result&seed=1).

import { createEngine, updateStress, fracturePart, removePart } from './physics.js';
import { buildWorld, spawnIngot, ingotInMold, isInLava, clearDynamics } from './world.js';
import { LEVELS, starsFor } from './levels.js';
import { Toolbelt, TOOL_COSTS } from './tools.js';
import { Renderer, mulberry32 } from './render.js';
import { Particles } from './particles.js';
import { FoundryAudio } from './audio.js';
import { FoundryUI } from './ui.js';

const { Engine, Composite, Events, Body } = Matter;

const canvas = document.getElementById('game');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = parseInt(params.get('seed') || '1', 10) || 1;

class Emberforge {
  constructor() {
    this.engine = createEngine();
    this.renderer = new Renderer(canvas);
    this.particles = new Particles();
    this.audio = new FoundryAudio();
    this.ui = new FoundryUI(this);
    this.levelIndex = 0;
    this.level = LEVELS[0];
    this.parts = [];
    this.ingots = [];
    this.paused = false;
    this.slowMo = false;
    this.frozen = false; // staged screenshots freeze the sim, not the pause UI
    this.cast = 0;
    this.score = 0;
    this.seconds = 0;
    this.maxStress = 0;
    this.brokenCount = 0;
    this.startedAt = performance.now();
    this.resultShown = false;
    this.toolbelt = null;
    this.statics = [];
    this.damBlocks = [];
    this.loadLevel(0);
    this.bindInput();
    this.bindKeys();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
    if (shotName) this.stageShot(shotName, seed);
  }

  loadLevel(index) {
    this.levelIndex = index % LEVELS.length;
    this.level = LEVELS[this.levelIndex];
    clearDynamics(this.engine, true);
    Composite.clear(this.engine.world, false, true);
    const built = buildWorld(this.engine, this.level);
    this.statics = built.statics.concat(built.moldParts);
    this.damBlocks = built.damBlocks;
    this.toolbelt = new Toolbelt(this.engine, built.anchors);
    this.toolbelt.onBuild = (part) => {
      this.audio.clank(0.8);
      this.score = Math.max(0, this.score);
    };
    this.toolbelt.onErase = () => this.audio.clank(0.5);
    this.parts = this.toolbelt.parts;
    this.ingots = [];
    this.cast = 0;
    this.seconds = 0;
    this.score = 0;
    this.brokenCount = 0;
    this.maxStress = 0;
    this.resultShown = false;
    this.startedAt = performance.now();
    this.ui.hideResult();
    this.ui.markTool('beam');
    this.ui.update(this.state());
    this.ui.toast(`${this.level.name} — ${this.level.goal}`);
  }

  state() {
    return {
      level: this.level,
      parts: this.parts,
      spent: this.toolbelt ? this.toolbelt.spent : 0,
      cast: this.cast,
      seconds: this.seconds,
      score: this.score,
      maxStress: this.maxStress,
      paused: this.paused,
      slowMo: this.slowMo,
      statics: this.statics,
      damBlocks: this.damBlocks,
      ingots: this.ingots,
      ghost: this.toolbelt ? this.toolbelt.ghost() : null,
    };
  }

  setTool(name) {
    this.toolbelt.setTool(name);
    this.audio.clank(0.3);
  }

  pourIngot() {
    if (this.cast > 0) return;
    const ingot = spawnIngot(this.engine, this.level);
    // A poured ingot leaves the crucible with a roll toward the mold.
    Body.setVelocity(ingot, { x: 9, y: 0 });
    this.ingots.push(ingot);
    this.audio.pour();
    this.particles.burst(ingot.position.x, ingot.position.y, 18, 0.8);
    this.ui.toast('INGOT POURED — guide it into the mold!');
  }

  togglePause() {
    this.paused = !this.paused;
  }

  toggleSlowMo() {
    this.slowMo = !this.slowMo;
    this.ui.toast(this.slowMo ? 'SLOW-MO ON — watch the fracture' : 'SLOW-MO OFF');
  }

  resetLevel() {
    this.loadLevel(this.levelIndex);
  }

  nextLevel() {
    this.loadLevel(this.levelIndex + 1);
  }

  bindInput() {
    const toGame = (e) => {
      const r = canvas.getBoundingClientRect();
      const sx = canvas.width / r.width;
      const sy = canvas.height / r.height;
      return { x: (e.clientX - r.left) * sx, y: (e.clientY - r.top) * sy };
    };
    canvas.addEventListener('pointerdown', (e) => {
      this.audio.ensure();
      this.toolbelt.pointerDown(toGame(e));
    });
    canvas.addEventListener('pointermove', (e) => this.toolbelt.pointerMove(toGame(e)));
    canvas.addEventListener('pointerup', (e) => this.toolbelt.pointerUp(toGame(e)));
    canvas.addEventListener('pointerleave', () => {
      this.toolbelt.dragStart = null;
      this.toolbelt.dragNow = null;
    });
  }

  bindKeys() {
    const keys = { 1: 'beam', 2: 'plate', 3: 'chain', 4: 'wheel', 5: 'ingot', 6: 'eraser' };
    window.addEventListener('keydown', (e) => {
      if (keys[e.key]) { this.setTool(keys[e.key]); this.ui.markTool(keys[e.key]); }
      else if (e.code === 'Space') { e.preventDefault(); this.togglePause(); }
      else if (e.key === 's' || e.key === 'S') this.toggleSlowMo();
      else if (e.key === 'p' || e.key === 'P') this.pourIngot();
      else if (e.key === 'r' || e.key === 'R') this.resetLevel();
    });
  }

  loop() {
    const dt = this.slowMo ? 1 / 120 : 1 / 60;
    if (!this.paused && !this.frozen) {
      Engine.update(this.engine, 1000 * dt);
      this.seconds = (performance.now() - this.startedAt) / 1000;
      this.tickGame(dt);
      this.particles.update(dt);
    }
    this.renderer.frame(this.state());
    this.particles.draw(this.renderer.ctx);
    this.ui.update(this.state());
    requestAnimationFrame(this.loop);
  }

  tickGame(dt) {
    // Stress + fracture.
    const { maxStress, breaks } = updateStress(this.engine, this.parts);
    this.maxStress = Math.max(this.maxStress * 0.995, maxStress);
    for (const part of breaks) {
      fracturePart(this.engine, part);
      this.brokenCount++;
      const b = part.body;
      if (b) {
        this.particles.burst(b.position.x, b.position.y, 30, 1.2);
        this.particles.smoke(b.position.x, b.position.y, 8);
      }
      this.audio.crack();
      this.ui.toast('⚠ BEAM SNAPPED — the load was too much!');
    }
    // Lava: ingots that fall in are lost with a sizzle.
    for (const ingot of [...this.ingots]) {
      if (isInLava(ingot, this.level)) {
        Composite.remove(this.engine.world, ingot);
        this.ingots = this.ingots.filter((i) => i !== ingot);
        this.particles.burst(ingot.position.x, 660, 24, 1);
        this.audio.sizzle();
        this.ui.toast('The ingot fell into the lava! Press POUR again.');
      }
    }
    // Win: ingot resting inside the mold.
    if (!this.resultShown) {
      for (const ingot of this.ingots) {
        if (ingotInMold(ingot, this.level) && Math.abs(ingot.velocity.y) < 1.2) {
          this.finishCast();
          break;
        }
      }
    }
    // Ambient embers from the lava.
    if (this.level.lava && Math.random() < 0.25) {
      const l = this.level.lava;
      this.particles.ember(l.x + (Math.random() - 0.5) * l.w, l.y - 10);
    }
    // Hard landings clank.
    for (const part of this.parts) {
      const b = part.body;
      if (b && Math.abs(b.velocity.y) > 9 && !b.plugin.clanked) {
        b.plugin.clanked = true;
        this.audio.clank(0.6);
        setTimeout(() => { b.plugin.clanked = false; }, 600);
      }
    }
  }

  finishCast() {
    this.resultShown = true;
    this.cast = 1;
    const partsUsed = this.parts.length;
    const destruction = this.parts.length
      ? Math.round((this.brokenCount / this.parts.length) * 100)
      : 0;
    const timeBonus = Math.max(0, 900 - Math.floor(this.seconds) * 10);
    const partBonus = Math.max(0, (this.level.budget - partsUsed) * 40);
    this.score = 1000 + timeBonus + partBonus;
    const stars = starsFor({ partsUsed, seconds: this.seconds }, this.level);
    this.audio.chime();
    const mold = this.level.mold;
    this.particles.burst(mold.x, mold.y, 40, 1.5);
    this.ui.showResult({
      stars, cast: 1, partsUsed, destruction,
      seconds: this.seconds, score: this.score,
    });
  }

  // ---- Deterministic staged shots for screenshots ----
  // Staged shots are frozen (paused) the moment they are built, so the
  // ingot hangs mid-air and the sparks hang mid-burst when the screenshot
  // is taken — a still of the exact dramatic instant.
  stageShot(name, seed) {
    const rng = mulberry32(seed * 7919 + name.length * 131);
    this.frozen = true;
    const place = (tool, x1, y1, x2, y2) => {
      this.toolbelt.setTool(tool);
      this.toolbelt.pointerDown({ x: x1, y: y1 });
      this.toolbelt.pointerMove({ x: x2, y: y2 });
      this.toolbelt.pointerUp({ x: x2, y: y2 });
    };
    if (name === 'hero') {
      // Bridge mid-collapse: three beams, middle one pre-cracked, ingot flying over lava.
      place('beam', 300, 480, 560, 480);
      place('beam', 560, 480, 820, 480);
      place('beam', 820, 480, 980, 480);
      const mid = this.parts[1];
      if (mid && mid.body) {
        mid.body.plugin.stress = 1.15;
        mid.body.plugin.cracked = true;
        fracturePart(this.engine, mid);
        // Freeze it mid-tumble: tilted and dropping toward the lava.
        Body.setAngle(mid.body, 0.4);
        Body.setPosition(mid.body, { x: 690, y: 515 });
        this.brokenCount++;
      }
      const ingot = spawnIngot(this.engine, this.level);
      Body.setPosition(ingot, { x: 640, y: 330 });
      Body.setVelocity(ingot, { x: 3.5, y: -1 });
      this.ingots.push(ingot);
      for (let i = 0; i < 60; i++) {
        this.particles.burst(560 + rng() * 260, 440 + rng() * 60, 2, 1);
      }
      this.seconds = 41;
      this.score = 1240;
    } else if (name === 'build') {
      // Core gameplay: beam being placed with ghost preview + snap grid.
      place('beam', 300, 480, 560, 480);
      this.toolbelt.setTool('beam');
      this.toolbelt.dragStart = { x: 560, y: 480 };
      this.toolbelt.dragNow = { x: 820, y: 480 };
      const ingot = spawnIngot(this.engine, this.level);
      Body.setPosition(ingot, { x: 150, y: 463 });
      Body.setVelocity(ingot, { x: 0, y: 0 });
      this.ingots.push(ingot);
      this.seconds = 12;
      this.score = 120;
    } else if (name === 'fracture') {
      // Stress showcase: the wheel's weight overloaded the bridge — the
      // right beam REALLY snapped (the same fracturePart the live game
      // calls when a joint breaks) and is frozen mid-plunge toward the
      // lava, while the left beam still glows red-hot at 97% stress.
      // Slow-mo on.
      place('beam', 300, 480, 620, 480);
      place('beam', 620, 480, 980, 480);
      place('wheel', 640, 340, 640, 340);
      const left = this.parts[0];
      if (left && left.body) {
        left.body.plugin.stress = 0.97;
        left.body.plugin.cracked = true;
      }
      const right = this.parts[1];
      if (right && right.body) {
        right.body.plugin.stress = 1.15;
        right.body.plugin.cracked = true;
        fracturePart(this.engine, right);
        // Freeze it mid-tumble: tilted and plunging toward the lava.
        Body.setAngle(right.body, 0.5);
        Body.setPosition(right.body, { x: 800, y: 508 });
        this.brokenCount++;
      }
      this.maxStress = 0.97;
      this.slowMo = true;
      const ingot = spawnIngot(this.engine, this.level);
      Body.setPosition(ingot, { x: 640, y: 240 });
      Body.setVelocity(ingot, { x: 0.5, y: 2 });
      this.ingots.push(ingot);
      // Spark + debris bursts at the snap point and along the hot beam.
      for (let i = 0; i < 30; i++) {
        this.particles.burst(760 + rng() * 100, 460 + rng() * 40, 2, 1.2);
      }
      for (let i = 0; i < 15; i++) {
        this.particles.burst(340 + rng() * 240, 470 + rng() * 20, 2, 1);
      }
      this.particles.smoke(800, 480, 8);
      this.seconds = 33;
      this.score = 640;
    } else if (name === 'result') {
      // Full loop: finished bridge, ingot resting in the mold, result overlay.
      place('beam', 300, 480, 560, 480);
      place('beam', 560, 480, 820, 480);
      place('beam', 820, 480, 980, 480);
      const ingot = spawnIngot(this.engine, this.level);
      Body.setPosition(ingot, { x: 1160, y: 567 });
      Body.setVelocity(ingot, { x: 0, y: 0 });
      this.ingots.push(ingot);
      this.seconds = 42;
      this.score = 1250;
      this.cast = 1;
      this.resultShown = true;
      this.ui.showResult({
        stars: 3, cast: 1, partsUsed: 3, destruction: 0,
        seconds: 42, score: 1250,
      });
    }
    this.ui.update(this.state());
  }
}

window.__emberforge = new Emberforge();
