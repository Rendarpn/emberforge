// levels.js — the four foundry challenges: data only, no physics.
// Each level describes its static world, the ingot drop point, the mold,
// the part budget and the goal text the HUD shows.

export const LEVELS = [
  {
    id: 'bridge',
    name: 'BRIDGE THE CRUCIBLE',
    goal: 'Bridge the lava gap — roll the ingot into the mold.',
    hint: 'Drag BEAM from the left ledge to the right ledge, then POUR the ingot. A beam that glows red is about to SNAP.',
    budget: 12,
    maxCost: 480,
    ingotSpawn: { x: 150, y: 120 },
    mold: { x: 1160, y: 564, w: 130, h: 40 },
    // Static world pieces: [x, y, w, h, label]
    statics: [
      { x: 640, y: 620, w: 1280, h: 40, label: 'floor' },
      { x: 150, y: 540, w: 300, h: 120, label: 'ledge-left' },
      { x: 1040, y: 540, w: 120, h: 120, label: 'ledge-right' },
      { x: 640, y: 690, w: 560, h: 20, label: 'lava-pit' },
      { x: 60, y: 300, w: 24, h: 600, label: 'wall-left' },
      { x: 1220, y: 300, w: 24, h: 600, label: 'wall-right' },
    ],
    lava: { x: 360, y: 588, w: 560, h: 52 },
    // Pre-built scenery that is NOT player parts (anvils, crucible, chains).
    props: [
      { kind: 'crucible', x: 150, y: 390 },
      { kind: 'anvil', x: 1050, y: 440 },
      { kind: 'furnace', x: 640, y: 120 },
    ],
    par: { parts: 4, seconds: 60 },
  },
  {
    id: 'tower',
    name: 'TOWER THE MOLD',
    goal: 'Build a tower to catch the ingot dropped from the crane.',
    hint: 'Stack PLATES and BEAMS under the crane hook. The ingot falls fast — a soft catch scores more.',
    budget: 14,
    maxCost: 560,
    ingotSpawn: { x: 640, y: 60 },
    mold: { x: 640, y: 564, w: 140, h: 40 },
    statics: [
      { x: 640, y: 620, w: 1280, h: 40, label: 'floor' },
      { x: 60, y: 300, w: 24, h: 600, label: 'wall-left' },
      { x: 1220, y: 300, w: 24, h: 600, label: 'wall-right' },
      { x: 640, y: 40, w: 500, h: 18, label: 'crane-rail' },
    ],
    lava: null,
    props: [
      { kind: 'crane', x: 640, y: 40 },
      { kind: 'anvil', x: 300, y: 560 },
      { kind: 'anvil', x: 980, y: 560 },
    ],
    par: { parts: 6, seconds: 75 },
  },
  {
    id: 'dam',
    name: 'BREAK THE DAM',
    goal: 'Smash the dam wall — free the flow into the mold.',
    hint: 'Drop a WHEEL from the top ledge to smash the dam. Then roll the ingot through the breach.',
    budget: 10,
    maxCost: 400,
    ingotSpawn: { x: 180, y: 120 },
    mold: { x: 1080, y: 564, w: 130, h: 40 },
    statics: [
      { x: 640, y: 620, w: 1280, h: 40, label: 'floor' },
      { x: 60, y: 300, w: 24, h: 600, label: 'wall-left' },
      { x: 1220, y: 300, w: 24, h: 600, label: 'wall-right' },
      { x: 900, y: 560, w: 24, h: 120, label: 'dam-base' },
    ],
    lava: { x: 420, y: 588, w: 300, h: 52 },
    props: [
      { kind: 'crucible', x: 180, y: 390 },
      { kind: 'furnace', x: 640, y: 120 },
    ],
    // The dam wall: stack of breakable blocks the wheel must knock down.
    damBlocks: [
      { x: 760, y: 560, w: 60, h: 60 }, { x: 760, y: 500, w: 60, h: 60 },
      { x: 820, y: 560, w: 60, h: 60 }, { x: 820, y: 500, w: 60, h: 60 },
      { x: 790, y: 440, w: 120, h: 40 },
    ],
    par: { parts: 3, seconds: 60 },
  },
  {
    id: 'free',
    name: 'FREE BUILD',
    goal: 'No rules — forge whatever the foundry can hold.',
    hint: 'Every tool is unlocked. Build a machine, a tower, a trap — then smash it.',
    budget: 30,
    maxCost: 1200,
    ingotSpawn: { x: 640, y: 90 },
    mold: { x: 1160, y: 564, w: 130, h: 40 },
    statics: [
      { x: 640, y: 620, w: 1280, h: 40, label: 'floor' },
      { x: 150, y: 540, w: 300, h: 120, label: 'ledge-left' },
      { x: 1040, y: 540, w: 120, h: 120, label: 'ledge-right' },
      { x: 60, y: 300, w: 24, h: 600, label: 'wall-left' },
      { x: 1220, y: 300, w: 24, h: 600, label: 'wall-right' },
    ],
    lava: { x: 360, y: 588, w: 560, h: 52 },
    props: [
      { kind: 'crucible', x: 150, y: 390 },
      { kind: 'furnace', x: 640, y: 120 },
      { kind: 'anvil', x: 1050, y: 440 },
    ],
    par: { parts: 0, seconds: 0 },
  },
];

/** Score thresholds: stars from parts used, time and destruction. */
export function starsFor(result, level) {
  let stars = 1;
  if (result.partsUsed <= level.par.parts && result.seconds <= level.par.seconds) stars = 3;
  else if (result.partsUsed <= level.par.parts + 3 || result.seconds <= level.par.seconds + 30) stars = 2;
  return stars;
}
