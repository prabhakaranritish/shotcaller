import { blockedShare, type Level } from "./logic";

const KEY = "shotcaller-stars";
let memory: number[] = []; // used if browser storage is unavailable

/** Drops anything that isn't a proper list of stars, so damaged storage can't break the game. */
export function cleanStars(saved: unknown, count: number): number[] {
  const list = Array.isArray(saved) ? saved : [];
  return Array.from({ length: count }, (_, i) => (Number.isInteger(list[i]) ? Math.max(0, Math.min(3, list[i])) : 0));
}

/** The best stars so far for every level, where 0 means not passed yet. */
export function loadStars(count: number): number[] {
  try {
    const stored = localStorage.getItem(KEY);
    return cleanStars(stored === null ? memory : JSON.parse(stored), count);
  } catch {
    return cleanStars(memory, count);
  }
}

/** Keeps the better of the old and new result. */
export function saveStars(index: number, stars: number, count: number): number[] {
  memory = loadStars(count).map((old, i) => (i === index ? Math.max(old, stars) : old));
  try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* keep the copy in memory */ }
  return memory;
}

export const total = (stars: number[]) => stars.reduce((sum, s) => sum + s, 0);
export const isUnlocked = (stars: number[], index: number) => index === 0 || stars[index - 1] > 0;

/** The share to block for one, two and three stars. It's measured against the best plan for that level. */
export function starGoals(level: Level): number[] {
  const best = blockedShare(level, level.best);
  return [0.5, 0.7, 0.88].map((part) => part * best);
}

export const starsFor = (level: Level, share: number) => starGoals(level).filter((goal) => share >= goal).length;
