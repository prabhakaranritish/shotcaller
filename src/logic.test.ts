import { describe, expect, it } from "vitest";
import { levels } from "./levels";
import { blockedShare, canSee, distanceToSegment, exposure, healthTimeline, hitsRect, roundScore, type Point } from "./logic";

const left = { x: 0, y: 0 }, right = { x: 200, y: 0 };

describe("line of sight", () => {
  it("measures distance to a segment", () => expect(distanceToSegment({ x: 100, y: 30 }, left, right)).toBe(30));
  it("is open with nothing in the way", () => expect(canSee(left, right, [], [])).toBe(true));
  it("is blocked by a wall", () => expect(canSee(left, right, [{ x: 90, y: -10, w: 20, h: 20 }], [])).toBe(false));
  it("is blocked by a smoke", () => expect(canSee(left, right, [], [{ x: 100, y: 20 }])).toBe(false));
  it("ignores a smoke that is too far away", () => expect(canSee(left, right, [], [{ x: 100, y: 90 }])).toBe(true));
});

describe("scoring", () => {
  it("gives nothing for smokes that block nothing", () => expect(roundScore(0, 10, 10)).toBe(0));
  it("rewards blocking and speed", () => expect(roundScore(1, 5, 10)).toBe(1100));
});

/** Tries smoke spots one at a time, keeping the best each time. */
function goodSmokes(level: (typeof levels)[number]): Point[] {
  const smokes: Point[] = [];
  for (let n = 0; n < 3; n++) {
    let best = { x: 0, y: 0 }, bestShare = -1;
    for (let x = 20; x < 960; x += 20) for (let y = 20; y < 500; y += 20) {
      const share = blockedShare(level, [...smokes, { x, y }]);
      if (share > bestShare) { bestShare = share; best = { x, y }; }
    }
    smokes.push(best);
  }
  return smokes;
}

describe.each(levels)("$name", (level) => {
  it("is dangerous without smokes", () => expect(exposure(level, [])).toBeGreaterThan(30));
  it("can be solved well", () => expect(blockedShare(level, goodSmokes(level))).toBeGreaterThan(0.85));
  it("rewards thinking over smoking each sentry", () => {
    const spots = level.sentries;
    const shares = spots.flatMap((a, i) => spots.slice(i + 1).flatMap((b, j) => spots.slice(i + j + 2).map((c) => blockedShare(level, [a, b, c]))));
    expect(blockedShare(level, goodSmokes(level))).toBeGreaterThan(Math.max(...shares) + 0.1);
  });
  it("shows hints that are close to the best answer", () => {
    expect(level.best).toHaveLength(3);
    expect(blockedShare(level, level.best)).toBeGreaterThan(blockedShare(level, goodSmokes(level)) - 0.03);
  });
  it("ends with health equal to the share blocked, and never heals", () => {
    for (const smokes of [[], level.best]) {
      const health = healthTimeline(level, smokes);
      expect(health[health.length - 1]).toBeCloseTo(blockedShare(level, smokes));
      health.slice(1).forEach((h, i) => expect(h).toBeLessThanOrEqual(health[i]));
    }
  });
  it("keeps every sentry clear of the walls", () => {
    for (const s of level.sentries) for (const w of level.walls) expect(hitsRect(s, s, w)).toBe(false);
  });
  it("is not solved by smokes in the corner", () => expect(blockedShare(level, [{ x: 20, y: 20 }])).toBeLessThan(0.3));
});
