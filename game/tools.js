// tools.js — the build toolbar: what each tool costs and how a drag
// becomes a part. One job: turn mouse drags into beams, plates, chains,
// wheels, ingots — or erase a part.

import { makeBeam, makePlate, makeChain, makeWheel, makeIngot, addPart, removePart, endClampConstraints } from './physics.js';

export const TOOL_COSTS = { beam: 40, plate: 60, chain: 25, wheel: 50, ingot: 0, eraser: 0 };
export const TOOL_NAMES = {
  beam: 'BEAM', plate: 'PLATE', chain: 'CHAIN', wheel: 'WHEEL', ingot: 'INGOT', eraser: 'ERASER',
};

const GRID = 20;

/** Snap a point to the 20px build grid. */
export function snap(p) {
  return { x: Math.round(p.x / GRID) * GRID, y: Math.round(p.y / GRID) * GRID };
}

/** Is this point inside the buildable area (below the top bar, above lava)? */
export function inBuildArea(p) {
  return p.x > 30 && p.x < 1250 && p.y > 60 && p.y < 690;
}

export class Toolbelt {
  constructor(engine, anchors) {
    this.engine = engine;
    this.anchors = anchors;
    this.tool = 'beam';
    this.dragStart = null;
    this.dragNow = null;
    this.parts = [];      // player-built parts
    this.spent = 0;
    this.onBuild = null; // (part, cost) => void
    this.onErase = null;
  }

  setTool(name) {
    this.tool = name;
    this.dragStart = null;
    this.dragNow = null;
  }

  get count() { return this.parts.length; }

  pointerDown(p) {
    if (!inBuildArea(p)) return;
    if (this.tool === 'eraser') { this.eraseAt(p); return; }
    if (this.tool === 'ingot') { this.spawnIngotAt(p); return; }
    if (this.tool === 'wheel') { this.placeWheel(p); return; }
    this.dragStart = snap(p);
    this.dragNow = snap(p);
  }

  pointerMove(p) {
    if (this.dragStart) this.dragNow = snap(p);
  }

  pointerUp(p) {
    if (!this.dragStart) return;
    const end = snap(p);
    const start = this.dragStart;
    this.dragStart = null;
    this.dragNow = null;
    if (Math.hypot(end.x - start.x, end.y - start.y) < 24) return;
    this.buildDrag(start, end);
  }

  /** Finish a drag: create the part for the current tool. */
  buildDrag(start, end) {
    const cost = TOOL_COSTS[this.tool] || 0;
    let part = null;
    if (this.tool === 'beam') {
      // Seat the beam 7px below the drag line so its top sits flush with the
      // ledge it is pinned to — no lip for the ingot to trip on.
      const s = { x: start.x, y: start.y + 7 };
      const e = { x: end.x, y: end.y + 7 };
      const made = makeBeam(s.x, s.y, e.x, e.y, { anchors: this.anchors });
      part = { ...made, kind: 'beam', cost, stress: 0, span: { x1: s.x, y1: s.y, x2: e.x, y2: e.y } };
    } else if (this.tool === 'plate') {
      const w = Math.abs(end.x - start.x);
      const h = Math.abs(end.y - start.y);
      if (w < 30 || h < 12) return;
      const made = makePlate((start.x + end.x) / 2, (start.y + end.y) / 2, w, Math.max(12, h));
      part = { ...made, kind: 'plate', cost, stress: 0 };
    } else if (this.tool === 'chain') {
      const made = makeChain(start.x, start.y, end.x, end.y);
      part = { bodies: made.bodies, joints: made.joints, kind: 'chain', cost, stress: 0 };
      // Pin the chain's first link to the nearest anchor.
      const anchor = this.anchors[0];
      if (anchor) {
        const { Constraint } = Matter;
        part.joints.push(Constraint.create({
          pointA: { x: start.x, y: start.y },
          bodyB: made.bodies[0],
          pointB: { x: 0, y: 0 },
          stiffness: 0.9, length: 0,
        }));
      }
    }
    if (!part) return;
    addPart(this.engine, part);
    if (part.kind === 'beam') this.rivetBeamEnds(part);
    this.parts.push(part);
    this.spent += cost;
    if (this.onBuild) this.onBuild(part, cost);
  }

  /**
   * Rivet a new beam's ends to the ends of existing beams that meet it:
   * both ends get pinned to the shared world point, so a bridge of several
   * beams behaves as one span instead of loose planks.
   */
  rivetBeamEnds(newPart) {
    const { Composite } = Matter;
    const fresh = [];
    for (const [ex, ey] of [[newPart.span.x1, newPart.span.y1], [newPart.span.x2, newPart.span.y2]]) {
      for (const p of this.parts) {
        if (p.kind !== 'beam' || !p.span) continue;
        for (const [px, py] of [[p.span.x1, p.span.y1], [p.span.x2, p.span.y2]]) {
          if (Math.hypot(px - ex, py - ey) < 30) {
            const a = endClampConstraints(newPart.body, px, py);
            const b = endClampConstraints(p.body, px, py);
            newPart.joints.push(...a);
            p.joints.push(...b);
            fresh.push(...a, ...b);
          }
        }
      }
    }
    if (fresh.length) Composite.add(this.engine.world, fresh);
  }

  placeWheel(p) {
    const made = makeWheel(p.x, p.y);
    const part = { ...made, kind: 'wheel', cost: TOOL_COSTS.wheel, stress: 0 };
    addPart(this.engine, part);
    this.parts.push(part);
    this.spent += part.cost;
    if (this.onBuild) this.onBuild(part, part.cost);
  }

  spawnIngotAt(p) {
    const ingot = makeIngot(p.x, p.y);
    const { Composite } = Matter;
    Composite.add(this.engine.world, ingot);
    const part = { body: ingot, joints: [], kind: 'ingot', cost: 0, stress: 0 };
    this.parts.push(part);
    if (this.onBuild) this.onBuild(part, 0);
    return ingot;
  }

  /** Erase the nearest player part to a point. */
  eraseAt(p) {
    let best = null;
    let bestD = 40;
    for (const part of this.parts) {
      const bodies = part.bodies || (part.body ? [part.body] : []);
      for (const b of bodies) {
        const d = Math.hypot(b.position.x - p.x, b.position.y - p.y);
        if (d < bestD) { best = part; bestD = d; }
      }
    }
    if (!best) return;
    removePart(this.engine, best);
    this.parts = this.parts.filter((x) => x !== best);
    this.spent = Math.max(0, this.spent - best.cost);
    if (this.onErase) this.onErase(best);
  }

  /** Remove every player part (REBUILD). */
  clearAll() {
    for (const part of this.parts) removePart(this.engine, part);
    this.parts = [];
    this.spent = 0;
  }

  /** Ghost preview of the drag in progress: { start, end, valid }. */
  ghost() {
    if (!this.dragStart || !this.dragNow) return null;
    const len = Math.hypot(this.dragNow.x - this.dragStart.x, this.dragNow.y - this.dragStart.y);
    return { start: this.dragStart, end: this.dragNow, valid: len >= 24 };
  }
}
