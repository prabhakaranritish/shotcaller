import { describe, expect, it } from "vitest";
import { clean } from "./leaderboard";

describe("saved scores", () => {
  it("survives damaged storage", () => {
    for (const bad of [null, 5, "text", {}, [null, 3, { name: "A" }, { score: 9 }, { name: "B", score: "9" }]]) expect(clean(bad)).toEqual([]);
  });
  it("keeps good scores, best first, ten at most", () => {
    const scores = clean([null, ...Array.from({ length: 12 }, (_, i) => ({ name: `P${i}`, score: i }))]);
    expect(scores).toHaveLength(10);
    expect(scores[0].score).toBe(11);
  });
});
