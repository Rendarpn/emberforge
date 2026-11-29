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
    const g = ctx.createLinearGradient(0, 0, 0, this.h);
    g.addColorStop(0, '#241a13');
    g.addColorStop(0.55, '#1a1512');
    g.addColorStop(1, '#120d0a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, this.h);
    // Brick courses on the back wall.
    ctx.strokeStyle = 'rgba(255,176,32,0.05)';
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
    const fg = ctx.createRadialGradient(640, 60, 10, 640, 60, 260);
    fg.addColorStop(0, 'rgba(255,122,0,0.35)');
    fg.addColorStop(1, 'rgba(255,122,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(340, 0, 600, 320);
    // Hanging chains from the top beam.
    ctx.strokeStyle = '#4a4238';
    ctx.lineWidth = 4;
    for (const cx of [200, 1080]) {
      ctx.beginPath(); ctx.moveTo(cx, 54); ctx.lineTo(cx, 210); ctx.stroke();
      ctx.fillStyle = '#ffb020';
      ctx.beginPath(); ctx.arc(cx, 216, 5, 0, Math.PI * 2); ctx.fill();
    }
    // Wall torches with live flame glow.
    for (const tx of [320, 960]) {
      ctx.fillStyle = '#3a332c';
      ctx.fillRect(tx - 4, 200, 8, 26);
      const tg = ctx.createRadialGradient(tx, 190, 2, tx, 190, 60);
      tg.addColorStop(0, 'rgba(255,176,32,0.85)');
      tg.addColorStop(0.4, 'rgba(255,122,0,0.35)');
      tg.addColorStop(1, 'rgba(255,122,0,0)');
      ctx.fillStyle = tg;
      ctx.beginPath(); ctx.arc(tx, 190, 60, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb020';
      ctx.shadowColor = '#ff7a00'; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.ellipse(tx, 188, 8, 13 + Math.sin(this.time * 5 + tx) * 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.fillRect(560, 54, 160, 34);
    ctx.fillStyle = '#ff7a00';
    ctx.shadowColor = '#ff7a00'; ctx.shadowBlur = 24;
    ctx.fillRect(576, 66, 128, 12);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#3a332c';
    ctx.fillRect(556, 54, 8, 40); ctx.fillRect(716, 54, 8, 40);
    // Riveted girders left and right.
    ctx.fillStyle = '#2e2a26';
    ctx.fillRect(0, 54, 26, 666); ctx.fillRect(1254, 54, 26, 666);
    ctx.fillStyle = '#ffb020';
    for (let y = 90; y < 700; y += 60) {
      ctx.beginPath(); ctx.arc(13, y, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(1267, y, 3, 0, Math.PI * 2); ctx.fill();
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
    g.addColorStop(0, '#ff7a00');
    g.addColorStop(0.5, '#e63b1f');
    g.addColorStop(1, '#8a1a08');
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
    ctx.fillStyle = '#ffb020';
    ctx.shadowColor = '#ffb020'; ctx.shadowBlur = 18;
    for (let x = 0; x < lava.w; x += 46) {
      const bx = lava.x - lava.w / 2 + x + Math.sin(t * 2 + x) * 4;
      ctx.beginPath(); ctx.arc(bx, lava.y - 8 + Math.sin(t * 4 + x) * 2, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.shadowBlur = 0;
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
    ctx.fillStyle = '#ffb020';
    ctx.fillRect(-len / 2, -7, len, 2);
    for (let x = -len / 2 + 10; x < len / 2 - 6; x += 26) {
      ctx.beginPath(); ctx.arc(x, 0, 2, 0, Math.PI * 2); ctx.fill();
    }
    if (stress > 0.45) {
      const glow = Math.min(1, stress);
      ctx.strokeStyle = `rgba(230,59,31,${glow})`;
      ctx.lineWidth = 3 + glow * 3;
      ctx.shadowColor = '#e63b1f'; ctx.shadowBlur = 14 * glow;
      ctx.beginPath(); ctx.moveTo(-len / 2 + 4, 0); ctx.lineTo(len / 2 - 4, 0); ctx.stroke();
      ctx.shadowBlur = 0;
      if (cracked || stress > 0.8) {
        // Jagged glowing crack across the beam.
        ctx.strokeStyle = '#ffd97a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(-4, -2); ctx.lineTo(3, 2); ctx.lineTo(-2, 7);
        ctx.stroke();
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
        ingot.position.x, ingot.position.y, r * 2.2 * pulse,
      );
      g.addColorStop(0, 'rgba(255,217,122,0.9)');
      g.addColorStop(0.4, 'rgba(255,122,0,0.45)');
      g.addColorStop(1, 'rgba(255,122,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(ingot.position.x, ingot.position.y, r * 2.2 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb020';
      ctx.shadowColor = '#ff7a00'; ctx.shadowBlur = 20;
      ctx.beginPath(); ctx.arc(ingot.position.x, ingot.position.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffd97a';
      ctx.beginPath(); ctx.arc(ingot.position.x - 5, ingot.position.y - 5, r * 0.45, 0, Math.PI * 2); ctx.fill();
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
