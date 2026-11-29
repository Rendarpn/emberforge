// world.js — builds a level's static foundry from its data.
// One job: turn a LEVELS entry into Matter bodies, the mold sensor and the
// dam blocks, and answer "is the ingot inside the mold?".

import { staticRect, makeIngot } from './physics.js';

const { Bodies, Composite, Body } = Matter;

/** Build all static bodies for a level. Returns { statics, anchors, damBlocks }. */
export function buildWorld(engine, level) {
  const statics = [];
  const anchors = [];
  for (const s of level.statics) {
    if (s.label === 'lava-pit') continue; // lava is visual + a kill zone, not solid
    const body = staticRect(s.x, s.y, s.w, s.h, { label: s.label });
    statics.push(body);
    if (s.label.startsWith('ledge') || s.label === 'floor' || s.label === 'dam-base') anchors.push(body);
  }
  Composite.add(engine.world, statics);

  // The mold: an open tray on the foundry floor — a low lip on the entry
  // side the ingot can roll over, a tall back wall that catches it, and a
  // floor flush with the world floor.
  const m = level.mold;
  const moldParts = [
    staticRect(m.x - m.w / 2 + 6, m.y + m.h / 2 + 4, 12, 8, { label: 'mold-lip', color: '#6b4a1f' }),
    staticRect(m.x + m.w / 2 - 6, m.y - m.h / 2 + 14, 12, m.h + 28, { label: 'mold-right', color: '#6b4a1f' }),
    staticRect(m.x, m.y + m.h / 2 + 8, m.w, 16, { label: 'mold-floor', color: '#6b4a1f' }),
  ];
  Composite.add(engine.world, moldParts);

  // The dam: a stack of loose blocks that a wheel can knock over.
  const damBlocks = [];
  for (const d of level.damBlocks || []) {
    const block = Bodies.rectangle(d.x, d.y, d.w, d.h, {
      label: 'dam-block',
      density: 0.002,
      friction: 0.6,
      restitution: 0.05,
      render: { fillStyle: '#7a5a34' },
    });
    block.plugin = { kind: 'dam', stress: 0 };
    damBlocks.push(block);
  }
  if (damBlocks.length) Composite.add(engine.world, damBlocks);

  return { statics, anchors, moldParts, damBlocks };
}

/** Spawn the molten ingot at the level's drop point. */
export function spawnIngot(engine, level) {
  const ingot = makeIngot(level.ingotSpawn.x, level.ingotSpawn.y);
  Composite.add(engine.world, ingot);
  return ingot;
}

/** True when the ingot's centre is inside the mold's opening. */
export function ingotInMold(ingot, level) {
  const m = level.mold;
  const p = ingot.position;
  return (
    p.x > m.x - m.w / 2 + 10 &&
    p.x < m.x + m.w / 2 - 10 &&
    p.y > m.y - m.h / 2 - 6 &&
    p.y < m.y + m.h / 2 + 30
  );
}

/** True when a body fell into lava (or off the world) and should be removed. */
export function isInLava(body, level) {
  if (!level.lava) return body.position.y > 740;
  const l = level.lava;
  const p = body.position;
  return p.y > l.y - 6 && p.x > l.x - l.w / 2 && p.x < l.x + l.w / 2;
}

/** Remove every dynamic body from the world (used by REBUILD). */
export function clearDynamics(engine, keepStatics) {
  const all = Composite.allBodies(engine.world);
  for (const b of all) {
    if (!b.isStatic) Composite.remove(engine.world, b);
  }
  const cons = Composite.allConstraints(engine.world);
  for (const c of cons) Composite.remove(engine.world, c);
}
