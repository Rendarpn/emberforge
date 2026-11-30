// render.js — draws the foundry: textured iron, molten lava, glowing ingots,
// stressed beams that burn red before they snap. One job: paint one frame.

import { WORLD_W, WORLD_H } from './physics.js';

const { Composite } = Matter;

/** Seeded pseudo-random for deterministic staged shots. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Renderer {
  constructor(canvas) {
    this.ctx = canvas.getContext('2d');
    this.w = WORLD_W;
    this.h = WORLD_H;
    this.time = 0;
  }

  frame(state) {
    const ctx = this.ctx;
    this.time += 0.016;
    this.drawBackground(ctx, state);
    this.drawStatics(ctx, state);
    this.drawLava(ctx, state);
    this.drawMold(ctx, state);
    this.drawParts(ctx, state);
    this.drawIngots(ctx, state);
    this.drawGhost(ctx, state);
  }

  drawBackground(ctx, state) {
    // Warm charcoal base, slightly lighter toward the middle so the arena
    // reads as a lit foundry hall instead of a black void.
    const g = ctx.createLinearGradient(0, 0, 0, this.h);
    g.addColorStop(0, '#3d2a18');
    g.addColorStop(0.35, '#33220f');
    g.addColorStop(0.55, '#251a12');
    g.addColorStop(1, '#191009');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, this.h);
    // Broad ambient orange-gold glow filling the middle of the arena.
    const mg = ctx.createRadialGradient(640, 340, 40, 640, 340, 520);
    mg.addColorStop(0, 'rgba(255,122,0,0.30)');
    mg.addColorStop(0.55, 'rgba(255,122,0,0.13)');
    mg.addColorStop(1, 'rgba(255,122,0,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, this.w, this.h);
    // Heat rising off the lava: a warm wash over the lower middle.
    const lg = ctx.createRadialGradient(640, 600, 20, 640, 600, 430);
    lg.addColorStop(0, 'rgba(255,122,0,0.32)');
    lg.addColorStop(1, 'rgba(255,122,0,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(140, 140, 1000, 580);
    // ---- Industrial forge silhouette layer (behind gameplay) ----
    // Great furnace arch, centred: a dark iron arch with a glowing rim
    // and a hot interior wash — the focal structure of the hall.
    ctx.fillStyle = '#20160f';
    ctx.beginPath();
    ctx.moveTo(430, 340);
    ctx.lineTo(430, 150);
    ctx.quadraticCurveTo(430, 60, 640, 60);
    ctx.quadraticCurveTo(850, 60, 850, 150);
    ctx.lineTo(850, 340);
    ctx.lineTo(800, 340);
    ctx.lineTo(800, 160);
    ctx.quadraticCurveTo(800, 108, 640, 108);
    ctx.quadraticCurveTo(480, 108, 480, 160);
    ctx.lineTo(480, 340);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,176,32,0.55)';
    ctx.lineWidth = 4;
    ctx.stroke();
    const ag = ctx.createRadialGradient(640, 200, 10, 640, 200, 260);
    ag.addColorStop(0, 'rgba(255,122,0,0.36)');
    ag.addColorStop(1, 'rgba(255,122,0,0)');
    ctx.fillStyle = ag;
    ctx.fillRect(430, 60, 420, 280);
    // Furnace interior detail: glowing brick courses, grate bars and side
    // crucibles inside the arch, so it reads as a built furnace, not a flat
    // glow block. Clipped to the arch interior; kept clear of the centre
    // focal point (the ingot hangs just below the arch base).
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(480, 340);
    ctx.lineTo(480, 160);
    ctx.quadraticCurveTo(480, 108, 640, 108);
    ctx.quadraticCurveTo(800, 108, 800, 160);
    ctx.lineTo(800, 340);
    ctx.closePath();
    ctx.clip();
    // Brick courses with staggered joints.
    ctx.strokeStyle = 'rgba(255,176,32,0.15)';
    ctx.lineWidth = 1;
    for (let y = 140; y < 340; y += 34) {
      ctx.beginPath(); ctx.moveTo(480, y); ctx.lineTo(800, y); ctx.stroke();
    }
    for (let y = 140; y < 340; y += 34) {
      const off = ((y / 34) % 2) * 36;
      for (let x = 480 + off; x < 800; x += 72) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 34); ctx.stroke();
      }
    }
    // Vertical grate bars with a hot edge.
    for (const gx of [552, 640, 728]) {
      ctx.fillStyle = '#170f0a';
      ctx.fillRect(gx - 6, 150, 12, 150);
      ctx.fillStyle = 'rgba(255,176,32,0.55)';
      ctx.fillRect(gx + 4, 150, 2, 150);
    }
    // Side crucibles: dark iron pots with molten tops, flanking the centre.
    for (const px of [520, 760]) {
      ctx.fillStyle = '#241a10';
      ctx.beginPath();
      ctx.moveTo(px - 26, 288); ctx.lineTo(px + 26, 288);
      ctx.lineTo(px + 18, 316); ctx.lineTo(px - 18, 316);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff7a00';
      ctx.shadowColor = '#ff7a00'; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.ellipse(px, 288, 24, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
    // Glowing furnace floor line at the arch base.
    ctx.fillStyle = 'rgba(255,176,32,0.5)';
    ctx.fillRect(480, 336, 320, 3);
    ctx.restore();
    // Furnace mouth: the glowing slot at the top of the arch.
    ctx.fillStyle = '#3a2a16';
    ctx.fillRect(560, 54, 160, 34);
    ctx.fillStyle = '#ff7a00';
    ctx.shadowColor = '#ff7a00'; ctx.shadowBlur = 24;
    ctx.fillRect(576, 66, 128, 12);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#3a332c';
    ctx.fillRect(556, 54, 8, 40); ctx.fillRect(716, 54, 8, 40);
    // Flue chimneys flanking the arch: dark stacks with a hot rim on
    // their inner edge and a glowing vent slit near the top.
    for (const cx of [392, 888]) {
      ctx.fillStyle = '#1c140f';
      ctx.fillRect(cx - 22, 96, 44, 260);
      ctx.fillStyle = 'rgba(255,176,32,0.30)';
      ctx.fillRect(cx + (cx < 640 ? 18 : -22), 96, 4, 260);
      ctx.fillStyle = '#ff7a00';
      ctx.shadowColor = '#ff7a00'; ctx.shadowBlur = 12;
      ctx.fillRect(cx - 12, 116, 24, 5);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,176,32,0.55)';
      for (let y = 170; y < 340; y += 42) {
        ctx.beginPath(); ctx.arc(cx, y, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Cross-beam girder spanning the hall below the top bar.
    ctx.fillStyle = '#221a13';
    ctx.fillRect(0, 128, this.w, 16);
    ctx.fillStyle = 'rgba(255,176,32,0.28)';
    ctx.fillRect(0, 128, this.w, 2);
    ctx.fillStyle = 'rgba(255,176,32,0.5)';
    for (let x = 40; x < this.w; x += 80) {
      ctx.beginPath(); ctx.arc(x, 136, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    // Brick courses on the back wall.
    ctx.strokeStyle = 'rgba(255,176,32,0.07)';
    ctx.lineWidth = 1;
    for (let y = 90; y < 660; y += 46) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.w, y); ctx.stroke();
    }
    for (let y = 90; y < 660; y += 46) {
      for (let x = ((y / 46) % 2) * 40; x < this.w; x += 80) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 46); ctx.stroke();
      }
    }
    // Furnace glow at the top centre.
    const fg = ctx.createRadialGradient(640, 60, 10, 640, 60, 320);
    fg.addColorStop(0, 'rgba(255,122,0,0.58)');
    fg.addColorStop(1, 'rgba(255,122,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(340, 0, 600, 320);
    // Hanging chains: linked rings (not plain lines) from the top beam,
    // at measured positions that frame — never cross — the centre focal point.
    const chain = (cx, top, len) => {
      ctx.strokeStyle = '#4a4238';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, top); ctx.lineTo(cx, top + len); ctx.stroke();
      ctx.strokeStyle = '#6b5d4a';
      ctx.lineWidth = 2;
      for (let y = top + 8; y < top + len; y += 14) {
        ctx.beginPath(); ctx.ellipse(cx, y, 4, 6, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = '#ffb020';
      ctx.beginPath(); ctx.arc(cx, top + len + 6, 5, 0, Math.PI * 2); ctx.fill();
    };
    chain(200, 54, 150);
    chain(430, 144, 130);
    chain(850, 144, 130);
    chain(1080, 54, 150);
    // Measured embers: a fixed seeded scatter across the mid-arena so the
    // middle never reads empty, even at 300px. Deterministic — the same
    // dots every frame and every staged shot.
    const erng = mulberry32(20261129);
    for (let i = 0; i < 40; i++) {
      const ex = 90 + erng() * 1100;
      const ey = 150 + erng() * 300;
      const es = 1.5 + erng() * 2;
      const ec = erng() < 0.55 ? '#ffb020' : erng() < 0.8 ? '#ff7a00' : '#e63b1f';
      ctx.fillStyle = ec;
      ctx.shadowColor = '#ff7a00'; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(ex, ey, es, 0, Math.PI * 2); ctx.fill();
    }
    ctx.shadowBlur = 0;
    // A few larger haloed embers as mid-field accents.
    for (const [hx, hy, hr] of [[330, 260, 9], [950, 280, 9], [640, 420, 11], [180, 380, 8], [1100, 390, 8], [260, 300, 8], [1020, 300, 8]]) {
      const hg = ctx.createRadialGradient(hx, hy, 1, hx, hy, hr);
      hg.addColorStop(0, 'rgba(255,176,32,0.9)');
      hg.addColorStop(0.4, 'rgba(255,122,0,0.35)');
      hg.addColorStop(1, 'rgba(255,122,0,0)');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd97a';
      ctx.beginPath(); ctx.arc(hx, hy, 2, 0, Math.PI * 2); ctx.fill();
    }
    // Ember trails rising off the lava.
    ctx.fillStyle = '#ffb020';
    for (const tx of [200, 420, 600]) {
      for (let k = 0; k < 4; k++) {
        const ty = 560 - k * 14;
        ctx.globalAlpha = 0.85 - k * 0.18;
        ctx.beginPath(); ctx.arc(tx + (k % 2 ? 6 : -6), ty, 2, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // Wall torches with live flame glow.
    for (const tx of [320, 960]) {
      ctx.fillStyle = '#3a332c';
      ctx.fillRect(tx - 4, 200, 8, 26);
      const tg = ctx.createRadialGradient(tx, 190, 2, tx, 190, 90);
      tg.addColorStop(0, 'rgba(255,176,32,0.85)');
      tg.addColorStop(0.4, 'rgba(255,122,0,0.35)');
      tg.addColorStop(1, 'rgba(255,122,0,0)');
      ctx.fillStyle = tg;
      ctx.beginPath(); ctx.arc(tx, 190, 90, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb020';
      ctx.shadowColor = '#ff7a00'; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.ellipse(tx, 188, 8, 13 + Math.sin(this.time * 5 + tx) * 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      // Warm light pool on the floor below each torch.
      const pg = ctx.createRadialGradient(tx, 610, 4, tx, 610, 110);
      pg.addColorStop(0, 'rgba(255,122,0,0.14)');
      pg.addColorStop(1, 'rgba(255,122,0,0)');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(tx, 610, 110, 0, Math.PI * 2); ctx.fill();
    }
    // Riveted girders left and right.
    ctx.fillStyle = '#2e2a26';
    ctx.fillRect(0, 54, 26, 666); ctx.fillRect(1254, 54, 26, 666);
    ctx.fillStyle = '#ffb020';
    for (let y = 90; y < 700; y += 60) {
      ctx.beginPath(); ctx.arc(13, y, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(1267, y, 3, 0, Math.PI * 2); ctx.fill();
    }
    // Victory warmth: once the cast lands, the whole hall burns a little
    // brighter so the result screen sits on a living foundry, not a dim one.
    if (state.cast) {
      const vg = ctx.createRadialGradient(640, 360, 60, 640, 360, 560);
      vg.addColorStop(0, 'rgba(255,122,0,0.18)');
      vg.addColorStop(1, 'rgba(255,122,0,0)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, this.w, this.h);
    }
  }

  drawStatics(ctx, state) {
    for (const b of state.statics) {
      const verts = b.vertices;
      ctx.beginPath();
      ctx.moveTo(verts[0].x, verts[0].y);
      for (let i = 1; i < verts.length; i++) ctx.lineTo(verts[i].x, verts[i].y);
      ctx.closePath();
      const label = b.label || '';
      if (label.startsWith('ledge') || label === 'floor') {
        ctx.fillStyle = '#3a332c';
        ctx.fill();
        ctx.strokeStyle = '#ffb020';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Hazard stripe on ledge edges.
        ctx.fillStyle = '#ffb020';
        const top = Math.min(...verts.map((v) => v.y));
        for (let x = Math.min(...verts.map((v) => v.x)) + 6; x < Math.max(...verts.map((v) => v.x)) - 6; x += 24) {
          ctx.fillRect(x, top - 4, 12, 4);
        }
      } else {
        ctx.fillStyle = '#2e2a26';
        ctx.fill();
      }
      // Anvils and crucible props.
      if (label === 'ledge-left') this.drawCrucible(ctx, 150, 468);
    }
    // Dam blocks.
    for (const b of state.damBlocks || []) {
      ctx.save();
      ctx.translate(b.position.x, b.position.y);
      ctx.rotate(b.angle);
      ctx.fillStyle = '#7a5a34';
      ctx.fillRect(-30, -30, 60, 60);
      ctx.strokeStyle = '#ffb020';
      ctx.lineWidth = 2;
      ctx.strokeRect(-30, -30, 60, 60);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(-30, -30, 60, 10);
      ctx.restore();
    }
  }

  drawCrucible(ctx, x, y) {
    ctx.fillStyle = '#4a3a28';
    ctx.beginPath();
    ctx.moveTo(x - 46, y); ctx.lineTo(x + 46, y); ctx.lineTo(x + 34, y + 26);
    ctx.lineTo(x - 34, y + 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff7a00';
    ctx.shadowColor = '#ff7a00'; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.ellipse(x, y + 2, 38, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }

  drawLava(ctx, state) {
    const lava = state.level.lava;
    if (!lava) return;
    const t = this.time;
    const g = ctx.createLinearGradient(0, lava.y - lava.h / 2, 0, lava.y + lava.h / 2);
    g.addColorStop(0, '#ff9a1f');
    g.addColorStop(0.5, '#f04a17');
    g.addColorStop(1, '#a02008');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(lava.x - lava.w / 2, lava.y + lava.h / 2);
    ctx.lineTo(lava.x - lava.w / 2, lava.y - 6);
    for (let x = 0; x <= lava.w; x += 20) {
      ctx.lineTo(lava.x - lava.w / 2 + x, lava.y - 6 - Math.sin(x * 0.05 + t * 3) * 5);
    }
    ctx.lineTo(lava.x + lava.w / 2, lava.y + lava.h / 2);
    ctx.closePath();
    ctx.fill();
    // Hot crest line along the lava surface so the pool reads instantly.
    ctx.strokeStyle = 'rgba(255,217,122,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= lava.w; x += 20) {
      const px = lava.x - lava.w / 2 + x;
      const py = lava.y - 6 - Math.sin(x * 0.05 + t * 3) * 5;
      if (x === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = '#ffb020';
    ctx.shadowColor = '#ffb020'; ctx.shadowBlur = 18;
    for (let x = 0; x < lava.w; x += 30) {
      const bx = lava.x - lava.w / 2 + x + Math.sin(t * 2 + x) * 4;
      ctx.beginPath(); ctx.arc(bx, lava.y - 8 + Math.sin(t * 4 + x) * 2, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.shadowBlur = 0;
    // A few bigger glowing bubbles breaking the surface.
    for (let x = 15; x < lava.w; x += 90) {
      const bx = lava.x - lava.w / 2 + x;
      ctx.fillStyle = 'rgba(255,217,122,0.9)';
      ctx.beginPath(); ctx.arc(bx, lava.y - 10 + Math.sin(t * 3 + x) * 2, 5, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawMold(ctx, state) {
    const m = state.level.mold;
    // Tall back wall (right), low entry lip (left), floor flush with the ground.
    ctx.fillStyle = '#6b4a1f';
    ctx.fillRect(m.x + m.w / 2 - 12, m.y - m.h / 2, 12, m.h + 16);
    ctx.fillRect(m.x - m.w / 2, m.y + m.h / 2, 12, 8);
    ctx.fillRect(m.x - m.w / 2, m.y + m.h / 2, m.w, 16);
    ctx.fillStyle = '#ffb020';
    ctx.font = '900 15px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MOLD', m.x, m.y + m.h / 2 + 32);
    if (state.cast) {
      ctx.fillStyle = '#ff7a00';
      ctx.shadowColor = '#ff7a00'; ctx.shadowBlur = 22;
      ctx.beginPath(); ctx.ellipse(m.x, m.y + m.h / 2 - 4, m.w / 2 - 14, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      ctx.fillStyle = 'rgba(255,176,32,0.5)';
      ctx.beginPath(); ctx.ellipse(m.x, m.y - m.h / 2 + 6, m.w / 2 - 16, 5, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawParts(ctx, state) {
    for (const part of state.parts) {
      const bodies = part.bodies || (part.body ? [part.body] : []);
      for (const b of bodies) {
        const kind = (b.plugin && b.plugin.kind) || part.kind;
        ctx.save();
        ctx.translate(b.position.x, b.position.y);
        ctx.rotate(b.angle);
        if (kind === 'beam') this.drawBeam(ctx, b, part);
        else if (kind === 'plate') this.drawPlate(ctx, b);
        else if (kind === 'chain') this.drawChainLink(ctx, b);
        else if (kind === 'wheel') this.drawWheel(ctx, b);
        ctx.restore();
      }
      // Joint pins.
      for (const j of part.joints || []) {
        if (!j.bodyB) continue;
        ctx.fillStyle = '#ffb020';
        ctx.beginPath(); ctx.arc(j.pointA.x, j.pointA.y, 5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#241300'; ctx.lineWidth = 1.5; ctx.stroke();
      }
    }
  }

  drawBeam(ctx, b, part) {
    const w = Math.abs(b.vertices[0].x - b.vertices[2].x) || 80;
    const len = Math.hypot(b.vertices[1].x - b.vertices[0].x, b.vertices[1].y - b.vertices[0].y);
    const stress = (b.plugin && b.plugin.stress) || 0;
    const cracked = b.plugin && b.plugin.cracked;
    // Iron beam with a molten-hot top edge and gold rivets.
    ctx.fillStyle = cracked ? '#5a1a10' : '#a97c46';
    ctx.fillRect(-len / 2, -7, len, 14);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-len / 2, -7, len, 4);
    ctx.fillStyle = '#ffd97a';
    ctx.fillRect(-len / 2, -7, len, 3);
    for (let x = -len / 2 + 10; x < len / 2 - 6; x += 26) {
      ctx.beginPath(); ctx.arc(x, 0, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    if (stress > 0.45) {
      const glow = Math.min(1, stress);
      ctx.strokeStyle = `rgba(230,59,31,${glow})`;
      ctx.lineWidth = 3 + glow * 3;
      ctx.shadowColor = '#e63b1f'; ctx.shadowBlur = 14 * glow;
      ctx.beginPath(); ctx.moveTo(-len / 2 + 4, 0); ctx.lineTo(len / 2 - 4, 0); ctx.stroke();
      ctx.shadowBlur = 0;
      if (cracked || stress > 0.8) {
        // Fracture starburst at the break point: a hot white-yellow core
        // with a red halo, so the snap reads even at thumbnail size.
        const fg = ctx.createRadialGradient(0, 0, 1, 0, 0, 30);
        fg.addColorStop(0, 'rgba(255,217,122,0.95)');
        fg.addColorStop(0.4, 'rgba(230,59,31,0.55)');
        fg.addColorStop(1, 'rgba(230,59,31,0)');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
        // Three jagged glowing cracks fanning out from the break point.
        // Seeded on the stable body id so the pattern never flickers.
        const crng = mulberry32((b.id || 1) * 7919 + 13);
        ctx.strokeStyle = '#ffd97a';
        ctx.lineWidth = 2;
        ctx.shadowColor = '#ff7a00'; ctx.shadowBlur = 8;
        for (let c = 0; c < 3; c++) {
          const cx0 = (crng() - 0.5) * 14;
          const dir = c === 0 ? 1 : c === 1 ? -1 : (crng() < 0.5 ? 1 : -1);
          ctx.beginPath();
          ctx.moveTo(cx0, -7);
          let px = cx0; let py = -7;
          for (let s = 0; s < 3; s++) {
            px += dir * (4 + crng() * 8) * (s % 2 ? -0.6 : 1);
            py += 5 + crng() * 2;
            ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
      }
    }
  }

  drawPlate(ctx, b) {
    const w = Math.abs(b.vertices[1].x - b.vertices[0].x);
    const h = Math.abs(b.vertices[2].y - b.vertices[1].y);
    ctx.fillStyle = '#5d6b74';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(-w / 2, -h / 2, w, 5);
    ctx.strokeStyle = '#2fb3a6';
    ctx.lineWidth = 2;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
  }

  drawChainLink(ctx, b) {
    ctx.strokeStyle = '#9aa4ab';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffb020';
    ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();
  }

  drawWheel(ctx, b) {
    const r = (b.plugin && b.plugin.radius) || 26;
    ctx.fillStyle = '#4a5560';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, r - 3, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#2e2a26'; ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4)); ctx.stroke();
    }
    ctx.fillStyle = '#ffb020';
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  }

  drawIngots(ctx, state) {
    for (const ingot of state.ingots) {
      const r = (ingot.plugin && ingot.plugin.radius) || 17;
      const pulse = 1 + Math.sin(this.time * 6) * 0.08;
      const g = ctx.createRadialGradient(
        ingot.position.x, ingot.position.y, 2,
        ingot.position.x, ingot.position.y, r * 3.0 * pulse,
      );
      g.addColorStop(0, 'rgba(255,217,122,0.95)');
      g.addColorStop(0.4, 'rgba(255,122,0,0.5)');
      g.addColorStop(1, 'rgba(255,122,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(ingot.position.x, ingot.position.y, r * 3.0 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb020';
      ctx.shadowColor = '#ff7a00'; ctx.shadowBlur = 26;
      ctx.beginPath(); ctx.arc(ingot.position.x, ingot.position.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffd97a';
      ctx.beginPath(); ctx.arc(ingot.position.x - 5, ingot.position.y - 5, r * 0.45, 0, Math.PI * 2); ctx.fill();
      // Thin hot ring around the ingot so it stays distinct against glow.
      ctx.strokeStyle = 'rgba(255,217,122,0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(ingot.position.x, ingot.position.y, r + 3, 0, Math.PI * 2); ctx.stroke();
    }
  }

  drawGhost(ctx, state) {
    const ghost = state.ghost;
    if (!ghost) return;
    const { start, end, valid } = ghost;
    ctx.save();
    ctx.strokeStyle = valid ? '#2fb3a6' : '#e63b1f';
    ctx.fillStyle = valid ? 'rgba(47,179,166,0.35)' : 'rgba(230,59,31,0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    ctx.translate((start.x + end.x) / 2, (start.y + end.y) / 2);
    ctx.rotate(ang);
    ctx.fillRect(-len / 2, -7, len, 14);
    ctx.strokeRect(-len / 2, -7, len, 14);
    ctx.setLineDash([]);
    // Snap grid dots around the drag.
    ctx.fillStyle = 'rgba(255,176,32,0.6)';
    for (let gx = Math.floor((start.x - 60) / 20) * 20; gx <= start.x + 60; gx += 20) {
      for (let gy = Math.floor((start.y - 60) / 20) * 20; gy <= start.y + 60; gy += 20) {
        ctx.fillRect(gx - 1, gy - 1, 2, 2);
      }
    }
    ctx.restore();
  }
}
