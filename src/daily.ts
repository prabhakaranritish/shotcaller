import type { Level, Point, Rect } from "./logic";

export const MAP_W = 960, MAP_H = 540;

/** Mirrors a map. Distances and sightlines don't change, so it stays exactly as hard. */
export function mirror(level: Level, flipX: boolean, flipY: boolean): Level {
  const point = (p: Point) => ({ x: flipX ? MAP_W - p.x : p.x, y: flipY ? MAP_H - p.y : p.y });
  const rect = (r: Rect) => ({ x: flipX ? MAP_W - r.x - r.w : r.x, y: flipY ? MAP_H - r.y - r.h : r.y, w: r.w, h: r.h });
  return {
    ...level,
    walls: level.walls.map(rect),
    sentries: level.sentries.map((s) => (s.to ? { ...point(s), to: point(s.to) } : point(s))),
    path: level.path.map(point),
    best: level.best.map(point),
    ...(level.vents && { vents: level.vents.map(rect) }),
  };
}

/** Picks maps in a random order, each one possibly mirrored, so they can't simply be learned by heart. */
export function pickMaps(levels: Level[], count: number, random: () => number = Math.random): Level[] {
  const pool = [...levels];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).map((level) => mirror(level, random() < 0.5, random() < 0.5));
}

/** Random numbers that come out the same for the same text, so a date gives everyone the same maps. */
export function seeded(text: string): () => number {
  let state = 2166136261;
  for (const letter of text) state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The player's own date, such as 2026-12-23. */
export function today(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** A result to paste into a chat. It gives nothing away about the maps. */
export function shareText(date: string, score: number, shares: number[], link: string): string {
  const squares = shares.map((s) => (s >= 0.8 ? "🟩" : s >= 0.5 ? "🟨" : "🟥")).join("");
  return `Shotcaller daily ${date}: ${score}\n${squares}\n${link}`;
}

const KEY = "shotcaller-daily";

/** Today's daily score, or null if it hasn't been played yet. */
export function dailyScore(date: string): number | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return saved?.date === date && Number.isFinite(saved.score) ? saved.score : null;
  } catch {
    return null;
  }
}

export function saveDaily(date: string, score: number) {
  try { localStorage.setItem(KEY, JSON.stringify({ date, score })); } catch { /* it can be played again */ }
}
