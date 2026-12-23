import { describe, expect, it } from "vitest";
import { dailyScore, mirror, pickMaps, seeded, shareText, today } from "./daily";
import { levels } from "./levels";
import { blockedShare, exposure, smokeCredit } from "./logic";

describe("mirrored maps", () => {
  it.each(levels)("$name is just as hard when mirrored", (level) => {
    for (const [x, y] of [[true, false], [false, true], [true, true]]) {
      const flipped = mirror(level, x, y);
      expect(Math.abs(exposure(flipped, []) - exposure(level, []))).toBeLessThanOrEqual(2); // rounding at wall edges
      expect(blockedShare(flipped, flipped.best)).toBeCloseTo(blockedShare(level, level.best), 1);
      expect(mirror(flipped, x, y)).toEqual(level);
    }
  });
});

describe("daily challenge", () => {
  const names = (date: string) => JSON.stringify(pickMaps(levels, 3, seeded(date)));
  it("gives everyone the same maps on the same day", () => expect(names("2026-12-23")).toBe(names("2026-12-23")));
  it("changes from day to day", () => {
    const month = new Set(Array.from({ length: 30 }, (_, i) => names(`2027-01-${i + 1}`)));
    expect(month.size).toBeGreaterThan(25);
  });
  it("never repeats a map within a game", () => {
    for (let i = 0; i < 50; i++) expect(new Set(pickMaps(levels, 3).map((l) => l.name)).size).toBe(3);
  });
  it("writes the date with two digits", () => expect(today(new Date(2027, 0, 5))).toBe("2027-01-05"));
  it("works without storage", () => expect(dailyScore("2027-01-05")).toBeNull());
  it("shares a result without spoilers", () => expect(shareText("2027-01-05", 2100, [0.9, 0.6, 0.1], "https://x.test/")).toBe("Shotcaller daily 2027-01-05: 2100\n🟩🟨🟥\nhttps://x.test/"));
});

describe("credit for each smoke", () => {
  it.each(levels)("adds up to the total on $name", (level) => {
    const credit = smokeCredit(level, level.best);
    expect(credit).toHaveLength(3);
    expect(credit.reduce((a, b) => a + b, 0)).toBeCloseTo(blockedShare(level, level.best));
    expect(Math.min(...credit)).toBeGreaterThanOrEqual(0);
  });
});
