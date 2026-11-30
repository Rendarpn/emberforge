// particles.js — sparks, embers and smoke: the foundry's feedback.
// One job: spawn, update and draw short-lived particles; nothing else.

export class Particles {
  constructor() {
    this.list = [];
  }

  /** A burst of molten sparks at (x, y). A quarter of the burst is solid
   *  molten chips — tumbling iron shards with a glowing edge — so a
   *  fracture throws visible debris, not just light. */
  burst(x, y, n = 26, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (1 + Math.random() * 4.5) * power;
      this.list.push({
        kind: 'spark',
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 2,
        life: 0.5 + Math.random() * 0.7,
        max: 1.2,
        size: 2 + Math.random() * 2.5,
        color: Math.random() < 0.5 ? '#ffb020' : '#ff7a00',
      });
    }
    for (let i = 0; i < Math.max(2, Math.round(n / 4)); i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.5 + Math.random() * 3) * power;
      this.list.push({
        kind: 'chip',
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 1.5,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.4,
        life: 0.7 + Math.random() * 0.8,
        max: 1.5,
        size: 2.5 + Math.random() * 2.5,
        color: '#4a3a28',
      });
    }
  }

  /** A slow column of embers rising from the lava. */
  ember(x, y) {
    this.list.push({
      kind: 'ember',
      x: x + (Math.random() - 0.5) * 8,
      y,
      vx: (Math.random() - 0.5) * 0.3,
      vy: -0.6 - Math.random() * 0.9,
      life: 1.4 + Math.random(),
      max: 2.4,
      size: 1 + Math.random() * 2,
      color: Math.random() < 0.6 ? '#ff7a00' : '#e63b1f',
    });
  }

  /** Grey smoke puffing from a fresh fracture. */
  smoke(x, y, n = 8) {
    for (let i = 0; i < n; i++) {
      this.list.push({
        kind: 'smoke',
        x: x + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 0.6,
        vy: -0.4 - Math.random() * 0.5,
        life: 1 + Math.random() * 0.8,
        max: 1.8,
        size: 5 + Math.random() * 8,
        color: '#8a7a68',
      });
    }
  }

  update(dt) {
    for (const p of this.list) {
      p.life -= dt;
      p.x += p.vx;
      p.y += p.vy;
      if (p.kind === 'spark') p.vy += 0.12;
      if (p.kind === 'chip') { p.vy += 0.18; p.rot += p.vr; }
      if (p.kind === 'smoke') { p.size += 0.25; p.vx *= 0.98; }
    }
    this.list = this.list.filter((p) => p.life > 0);
  }

  draw(ctx) {
    for (const p of this.list) {
      const a = Math.max(0, Math.min(1, p.life / p.max));
      if (p.kind === 'smoke') {
        ctx.globalAlpha = a * 0.35;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'chip') {
        // Tumbling molten chip: dark iron shard with a glowing gold edge.
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.strokeStyle = '#ffb020';
        ctx.lineWidth = 1;
        ctx.strokeRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.shadowColor = '#ff7a00';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        // Hot white-yellow core so sparks read at thumbnail size.
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffe9a8';
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, p.size * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }
}
