import { describe, expect, it } from "vitest";
import { Quality } from "./quality";

const feed = (q: Quality, ms: number, frames = 45) => { for (let i = 0; i < frames; i++) q.record(ms); };

describe("adaptive quality", () => {
  it("stays sharp on a fast device", () => {
    const q = new Quality();
    feed(q, 16.7, 500);
    expect(q.scale).toBe(1);
  });
  it("steps down on a slow device, and stays there if it helps", () => {
    const q = new Quality();
    feed(q, 40);
    expect(q.scale).toBe(0.75);
    feed(q, 17, 500);
    expect(q.scale).toBe(0.75);
  });
  it("goes back to sharp when the frame rate is simply capped at 30", () => {
    const q = new Quality();
    feed(q, 33.3, 500);
    expect(q.scale).toBe(1);
  });
  it("stays sharp after a few hiccups", () => {
    const q = new Quality();
    for (let i = 0; i < 20; i++) { feed(q, 200, 5); feed(q, 16.7, 40); }
    expect(q.scale).toBe(1);
  });
  it("ignores the gap left by a hidden tab", () => {
    const q = new Quality();
    feed(q, 5000, 100);
    expect(q.scale).toBe(1);
  });
});
