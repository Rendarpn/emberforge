// physics.js — Matter.js engine wrapper: world, stress tracking and fracture.
// One job: own the simulation and decide when a joint snaps under load.

export const WORLD_W = 1280;
export const WORLD_H = 720;

const { Engine, Bodies, Body, Composite, Constraint, Events, Vector } = Matter;

/** Create the physics engine with foundry gravity. */
export function createEngine() {
  const engine = Engine.create({ enableSleeping: false });
  engine.gravity.y = 1.05;
  engine.positionIterations = 10;
  engine.velocityIterations = 6;
  engine.constraintIterations = 10;
  return engine;
}

/** A static rectangle (floor, wall, anvil, mold shell). */
export function staticRect(x, y, w, h, opts = {}) {
  return Bodies.rectangle(x, y, w, h, {
    isStatic: true,
    friction: 0.9,
    restitution: 0.05,
    label: opts.label || 'static',
    render: { fillStyle: opts.color || '#3a332c' },
    ...opts.body,
  });
}

/** A glowing molten ingot: a heavy ball that rolls and pours. */
export function makeIngot(x, y, r = 17) {
  const ingot = Bodies.circle(x, y, r, {
    label: 'ingot',
    density: 0.0015,
    friction: 0.005,
    frictionAir: 0.0005,
    restitution: 0.25,
    render: { fillStyle: '#ffb020' },
  });
  ingot.plugin = { kind: 'ingot', radius: r, heat: 1 };
  return ingot;
}

/** A beam: a wooden/iron plank pinned at both ends by breakable joints. */
export function makeBeam(x1, y1, x2, y2, opts = {}) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(28, Math.hypot(dx, dy));
  const ang = Math.atan2(dy, dx);
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  const body = Bodies.rectangle(cx, cy, len, 14, {
    label: 'beam',
    angle: ang,
    density: 0.0026,
    friction: 0.7,
    frictionAir: 0.01,
    restitution: 0.05,
    render: { fillStyle: '#8a6a3f' },
  });
  body.plugin = { kind: 'beam', maxStress: opts.maxStress || 1, stress: 0, cracked: false };
  const joints = [];
  for (const [px, py] of [[x1, y1], [x2, y2]]) {
    const anchor = findAnchorNear(px, py, opts.anchors || []);
    if (anchor) {
      joints.push(...endClampConstraints(body, px, py));
    }
  }
  return { body, joints };
}

/**
 * Clamp a beam's end to the world with TWO constraints (top and bottom
 * corners of the end). A single point pin is a hinge — the beam can rotate
 * around it and the bridge sags into a sawtooth the ingot cannot cross.
 * Two pins 14px apart make a rigid bracket that holds the beam flat.
 */
export function endClampConstraints(body, px, py) {
  const dx = px - body.position.x;
  const dy = py - body.position.y;
  const c = Math.cos(-body.angle);
  const s = Math.sin(-body.angle);
  const lx = dx * c - dy * s;
  const out = [];
  for (const cy of [-7, 7]) {
    const wx = body.position.x + Math.cos(body.angle) * lx - Math.sin(body.angle) * cy;
    const wy = body.position.y + Math.sin(body.angle) * lx + Math.cos(body.angle) * cy;
    out.push(Constraint.create({
      pointA: { x: wx, y: wy },
      bodyB: body,
      pointB: { x: lx, y: cy },
      stiffness: 1,
      damping: 0.08,
      length: 0,
    }));
  }
  return out;
}

/** A plate: a flat steel slab the player drags into place. */
export function makePlate(x, y, w, h) {
  const body = Bodies.rectangle(x, y, w, h, {
    label: 'plate',
    density: 0.0022,
    friction: 0.8,
    restitution: 0.05,
    render: { fillStyle: '#5d6b74' },
  });
  body.plugin = { kind: 'plate', stress: 0, cracked: false };
  return { body, joints: [] };
}

/** A chain: a rope of small iron links pinned at its first link. */
export function makeChain(x1, y1, x2, y2) {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.max(3, Math.min(12, Math.round(dist / 26)));
  const links = [];
  const joints = [];
  let prev = null;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const link = Bodies.circle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 7, {
      label: 'chain',
      density: 0.0012,
      friction: 0.4,
      restitution: 0.1,
      render: { fillStyle: '#7a8288' },
    });
    link.plugin = { kind: 'chain', stress: 0 };
    links.push(link);
    if (prev) {
      joints.push(Constraint.create({
        bodyA: prev, bodyB: link, stiffness: 0.95, damping: 0.05, length: 26,
      }));
    }
    prev = link;
  }
  return { bodies: links, joints };
}

/** A wheel: a heavy iron wheel that rolls and crushes. */
export function makeWheel(x, y, r = 26) {
  const body = Bodies.circle(x, y, r, {
    label: 'wheel',
    density: 0.003,
    friction: 0.5,
    restitution: 0.3,
    render: { fillStyle: '#4a5560' },
  });
  body.plugin = { kind: 'wheel', radius: r, stress: 0 };
  return { body, joints: [] };
}

/** Find a static anchor body whose surface is within snap distance of a point. */
export function findAnchorNear(px, py, anchors) {
  let best = null;
  let bestD = 46;
  for (const a of anchors) {
    const b = a.bounds;
    const dx = Math.max(b.min.x - px, 0, px - b.max.x);
    const dy = Math.max(b.min.y - py, 0, py - b.max.y);
    const d = Math.hypot(dx, dy);
    if (d < bestD) { best = a; bestD = d; }
  }
  return best;
}

/**
 * Stress pass: called every tick. Measures each beam/plate's load from how far
 * its joints are stretched and how fast it spins, then snaps joints past the
 * breaking point. Returns { maxStress, breaks } where breaks lists bodies that
 * just fractured (for sparks + crack glow).
 */
export function updateStress(engine, parts) {
  let maxStress = 0;
  const breaks = [];
  for (const part of parts) {
    if (!part.joints || part.joints.length === 0) continue;
    const b = part.body;
    if (!b) continue;
    // Fresh parts get a grace period: a beam settling onto a ledge may spin
    // briefly without being overloaded — only sustained stress snaps a joint.
    if (part.grace === undefined) part.grace = 90;
    if (part.grace > 0) { part.grace--; b.plugin.stress = 0; continue; }
    if (part.stressTicks === undefined) part.stressTicks = 0;
    // Load proxy: angular speed + joint stretch + speed of the body.
    const spin = Math.abs(b.angularVelocity) * 22;
    const speed = Math.hypot(b.velocity.x, b.velocity.y) * 0.09;
    let stretch = 0;
    for (const j of part.joints) {
      if (!j.bodyB) continue;
      const wp = Vector.add(j.bodyB.position, Vector.rotate(j.pointB, j.bodyB.angle));
      stretch = Math.max(stretch, Math.hypot(wp.x - j.pointA.x, wp.y - j.pointA.y) * 0.02);
    }
    const stress = Math.min(1.6, spin + speed + stretch);
    b.plugin.stress = stress;
    maxStress = Math.max(maxStress, stress);
    if (stress > 1) part.stressTicks++;
    else part.stressTicks = Math.max(0, part.stressTicks - 2);
    if (part.stressTicks >= 18 && !b.plugin.cracked) {
      b.plugin.cracked = true;
      breaks.push(part);
    }
  }
  return { maxStress, breaks };
}

/** Snap every joint of a fractured part and let the piece fall free. */
export function fracturePart(engine, part) {
  for (const j of part.joints || []) Composite.remove(engine.world, j);
  part.joints = [];
  if (part.body) {
    Body.setAngularVelocity(part.body, part.body.angularVelocity + (Math.random() - 0.5) * 0.3);
  }
}

/** Remove a player-built part (body + joints) from the world. */
export function removePart(engine, part) {
  for (const j of part.joints || []) Composite.remove(engine.world, j);
  for (const b of part.bodies || (part.body ? [part.body] : [])) Composite.remove(engine.world, b);
}

/** Add a part's bodies and joints to the world. */
export function addPart(engine, part) {
  if (part.bodies) Composite.add(engine.world, part.bodies);
  if (part.body) Composite.add(engine.world, part.body);
  if (part.joints) Composite.add(engine.world, part.joints);
}
