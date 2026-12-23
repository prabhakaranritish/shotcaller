import { describe, expect, it } from "vitest";
import { campaign, worlds } from "./campaign";
import { blockedShare, canPlace, exposure, hitsRect, sentryAt, smokeCredit } from "./logic";
import { cleanStars, isUnlocked, starGoals, starsFor } from "./progress";

describe("adventure", () => {
  it("has 24 levels with different names", () => {
    expect(worlds.map((w) => w.levels.length)).toEqual([6, 6, 6, 6]);
    expect(new Set(campaign.map((l) => l.name)).size).toBe(24);
  });
});

describe.each(campaign)("$name", (level) => {
  it("can be solved well, and needs every smoke", () => {
    expect(level.best).toHaveLength(level.smokes!);
    expect(blockedShare(level, level.best)).toBeGreaterThan(0.8);
    expect(Math.min(...smokeCredit(level, level.best))).toBeGreaterThan(0.03);
  });
  it("is dangerous without smokes", () => expect(exposure(level, [])).toBeGreaterThan(30));
  it("has a best answer that avoids the vents", () => expect(level.best.every((b) => canPlace(b, level.vents))).toBe(true));
  it("is not solved by smoking the sentries", () => {
    if (level.sentries.length <= level.smokes!) return; // the easy ones are allowed to be
    const pick = (from: typeof level.sentries, n: number): (typeof level.sentries)[] => (n === 0 ? [[]] : from.flatMap((s, i) => pick(from.slice(i + 1), n - 1).map((rest) => [s, ...rest])));
    expect(Math.max(...pick(level.sentries, level.smokes!).map((s) => blockedShare(level, s)))).toBeLessThan(blockedShare(level, level.best) - 0.1);
  });
  it("keeps sentries on the map and out of the walls, even while walking", () => {
    for (const s of level.sentries) for (const t of [0, 0.5, 1]) {
      const p = sentryAt(s, t);
      expect(p.x > 20 && p.x < 940 && p.y > 20 && p.y < 520).toBe(true);
      expect(level.walls.some((w) => hitsRect(p, p, w))).toBe(false);
    }
  });
});

describe("stars", () => {
  it("gives three for the best plan and none for nothing", () => {
    for (const level of campaign) {
      expect(starsFor(level, blockedShare(level, level.best))).toBe(3);
      expect(starsFor(level, 0)).toBe(0);
      const goals = starGoals(level);
      expect(goals[0] < goals[1] && goals[1] < goals[2]).toBe(true);
    }
  });
  it("opens a level once the one before is passed", () => {
    expect([0, 1, 2].map((i) => isUnlocked([1, 0, 0], i))).toEqual([true, true, false]);
  });
  it("survives damaged storage", () => {
    expect(cleanStars("junk", 3)).toEqual([0, 0, 0]);
    expect(cleanStars([2, 9, null, -4, 1], 4)).toEqual([2, 3, 0, 0]);
  });
});
