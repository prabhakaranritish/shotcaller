export type Point = { x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number };
/** A sentry with a "to" walks there in a straight line while the runner runs. */
export type Sentry = Point & { to?: Point };
export type Level = {
  name: string;
  walls: Rect[];
  sentries: Sentry[];
  path: Point[];
  best: Point[];
  vents?: Rect[]; // smoke can't be placed here
  smokes?: number; // three if left out
  world?: number; // which colours to use
};

export const SMOKE_RADIUS = 48;
export const SMOKES = 3;

/** Shortest distance from point c to the line segment a-b. */
export function distanceToSegment(c: Point, a: Point, b: Point): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0
    : Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / lengthSquared));
  return Math.hypot(c.x - (a.x + t * dx), c.y - (a.y + t * dy));
}

/** Does the segment a-b pass through the rectangle? */
export function hitsRect(a: Point, b: Point, r: Rect): boolean {
  let near = 0, far = 1;
  const sides: [number, number, number, number][] = [
    [a.x, b.x - a.x, r.x, r.x + r.w],
    [a.y, b.y - a.y, r.y, r.y + r.h],
  ];
  for (const [start, delta, min, max] of sides) {
    if (delta === 0) {
      if (start < min || start > max) return false;
      continue;
    }
    const t1 = (min - start) / delta, t2 = (max - start) / delta;
    near = Math.max(near, Math.min(t1, t2));
    far = Math.min(far, Math.max(t1, t2));
    if (near > far) return false;
  }
  return true;
}

/** Where a sentry stands at moment t of the run, from 0 to 1. */
export function sentryAt(sentry: Sentry, t: number): Point {
  if (!sentry.to) return sentry;
  const k = Math.max(0, Math.min(1, t));
  return { x: sentry.x + (sentry.to.x - sentry.x) * k, y: sentry.y + (sentry.to.y - sentry.y) * k };
}

/** Can a smoke be placed here? */
export function canPlace(p: Point, vents: Rect[] = []): boolean {
  return !vents.some((v) => p.x >= v.x && p.x <= v.x + v.w && p.y >= v.y && p.y <= v.y + v.h);
}

export function canSee(from: Point, to: Point, walls: Rect[], smokes: Point[]): boolean {
  return !walls.some((w) => hitsRect(from, to, w))
    && !smokes.some((s) => distanceToSegment(s, from, to) < SMOKE_RADIUS);
}

/** Position along the path, where t runs from 0 (start) to 1 (end). */
export function pointOnPath(path: Point[], t: number): Point {
  const lengths = path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.y - path[i].y));
  let left = Math.max(0, Math.min(1, t)) * lengths.reduce((sum, l) => sum + l, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i]) {
      const k = lengths[i] === 0 ? 0 : left / lengths[i];
      return { x: path[i].x + (path[i + 1].x - path[i].x) * k, y: path[i].y + (path[i + 1].y - path[i].y) * k };
    }
    left -= lengths[i];
  }
  return path[path.length - 1];
}

/** How many moments of the run are seen, added up over every sentry. */
export function exposure(level: Level, smokes: Point[], samples = 60): number {
  let seen = 0;
  for (let i = 0; i <= samples; i++) {
    const runner = pointOnPath(level.path, i / samples);
    for (const sentry of level.sentries) if (canSee(sentryAt(sentry, i / samples), runner, level.walls, smokes)) seen++;
  }
  return seen;
}

/** Share of the danger your smokes removed, from 0 to 1. */
export function blockedShare(level: Level, smokes: Point[]): number {
  const before = exposure(level, []);
  return before === 0 ? 0 : 1 - exposure(level, smokes) / before;
}

/** How much each smoke added, in the order they were placed. Together they make up blockedShare. */
export function smokeCredit(level: Level, smokes: Point[]): number[] {
  const totals = [0, ...smokes.map((_, i) => blockedShare(level, smokes.slice(0, i + 1)))];
  return smokes.map((_, i) => totals[i + 1] - totals[i]);
}

/**
 * The runner's health at each moment of the run, from 1 (full) to 0.
 * It drops whenever a sentry sees the runner, and ends equal to blockedShare,
 * so the bar and the score always agree.
 */
export function healthTimeline(level: Level, smokes: Point[], samples = 60): number[] {
  const worst = exposure(level, [], samples) || 1;
  let seen = 0;
  return Array.from({ length: samples + 1 }, (_, i) => {
    const runner = pointOnPath(level.path, i / samples);
    for (const sentry of level.sentries) if (canSee(sentryAt(sentry, i / samples), runner, level.walls, smokes)) seen++;
    return 1 - seen / worst;
  });
}

/** Up to 1000 for blocking, plus up to 200 for speed. Speed only counts if the smokes helped. */
export function roundScore(share: number, secondsLeft: number, placeSeconds: number): number {
  return Math.round(1000 * share + 200 * share * Math.max(0, secondsLeft / placeSeconds));
}
