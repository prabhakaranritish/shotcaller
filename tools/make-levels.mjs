// Invents balanced levels for the adventure. Run: node tools/make-levels.mjs <world 1-4> [seed] [level 1-6]
// It tries random layouts, solves each one, and keeps those that reward thinking.
import { blockedShare, canPlace, canSee, distanceToSegment, exposure, hitsRect, smokeCredit } from "../src/logic.ts";

const world = Number(process.argv[2] ?? 1);
let seed = Number(process.argv[3] ?? 11) * 7919 + world;
const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const between = (a, b, step = 10) => a + Math.floor(random() * ((b - a) / step + 1)) * step;

const only = Number(process.argv[4] ?? 0); // 0 makes all six

// sentries, smokes, how many walk, vents
const plans = [
  [[2, 2, 0, 0], [3, 2, 0, 0], [4, 2, 0, 0], [4, 3, 0, 0], [5, 3, 0, 0], [6, 3, 0, 0]],
  [[2, 2, 1, 0], [3, 2, 1, 0], [4, 3, 1, 0], [4, 3, 2, 0], [5, 3, 2, 0], [5, 3, 3, 0]],
  [[3, 2, 0, 1], [4, 3, 0, 1], [4, 3, 0, 2], [5, 3, 0, 2], [5, 3, 1, 2], [5, 3, 2, 2]],
  [[5, 3, 2, 1], [6, 4, 1, 2], [6, 3, 2, 1], [6, 4, 3, 2], [7, 4, 2, 3], [7, 4, 3, 3]],
][world - 1];

const grow = (r, by) => ({ x: r.x - by, y: r.y - by, w: r.w + by * 2, h: r.h + by * 2 });
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const toPath = (p, path) => Math.min(...path.slice(1).map((q, i) => distanceToSegment(p, path[i], q)));

function layout() {
  const walls = [];
  for (let tries = 0; walls.length < between(3, 5, 1) && tries < 60; tries++) {
    const kind = random(), [w, h] = kind < 0.4 ? [40, between(120, 200, 20)] : kind < 0.8 ? [between(120, 220, 20), 40] : [between(80, 120, 20), between(80, 100, 20)];
    const wall = { x: between(140, 820 - w, 20), y: between(40, 500 - h, 20), w, h };
    if (!walls.some((o) => overlap(grow(wall, 50), o))) walls.push(wall);
  }
  for (let tries = 0; tries < 40; tries++) {
    const turns = between(3, 5, 1), path = [{ x: 60, y: between(90, 460) }];
    for (let i = 1; i < turns; i++) path.push({ x: Math.round((60 + ((between(620, 780) - 60) * i) / (turns - 1)) / 10) * 10, y: between(90, 460) });
    const clear = path.slice(1).every((q, i) => Math.hypot(q.x - path[i].x, q.y - path[i].y) > 110 && !walls.some((w) => hitsRect(path[i], q, grow(w, 28))));
    if (clear) return { walls, path };
  }
  return null;
}

function addSentries({ walls, path }, count, walking) {
  const sentries = [], free = (p) => !walls.some((w) => hitsRect(p, p, grow(w, 28)));
  for (let tries = 0; sentries.length < count && tries < 400; tries++) {
    const s = { x: between(40, 920), y: between(50, 490) };
    if (!free(s) || toPath(s, path) < 110 || sentries.some((o) => Math.hypot(o.x - s.x, o.y - s.y) < 100)) continue;
    if (sentries.length < walking) {
      const angle = Math.floor(random() * 4) * (Math.PI / 2), far = between(120, 240, 20);
      s.to = { x: Math.round(s.x + Math.cos(angle) * far), y: Math.round(s.y + Math.sin(angle) * far) };
      const middle = { x: (s.x + s.to.x) / 2, y: (s.y + s.to.y) / 2 };
      if (s.to.x < 40 || s.to.x > 920 || s.to.y < 50 || s.to.y > 490 || walls.some((w) => hitsRect(s, s.to, grow(w, 24))) || toPath(s.to, path) < 100 || toPath(middle, path) < 90) continue;
    }
    if (exposure({ walls, path, sentries: [s] }, []) < 7) continue;
    sentries.push(s);
  }
  return sentries.length === count ? sentries : null;
}

/** Picks smokes one at a time, then nudges each until nothing helps. */
function solve(level, count) {
  const share = (smokes) => blockedShare(level, smokes), smokes = [];
  for (let n = 0; n < count; n++) {
    let best = null, top = -1;
    for (let x = 40; x <= 920; x += 40) for (let y = 30; y <= 510; y += 40) if (canPlace({ x, y }, level.vents)) {
      const value = share([...smokes, { x, y }]);
      if (value > top) { top = value; best = { x, y }; }
    }
    smokes.push(best);
  }
  for (const step of [20, 10]) for (let round = 0; round < 2; round++) smokes.forEach((_, i) => {
    let top = share(smokes);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const p = { x: smokes[i].x + dx * step, y: smokes[i].y + dy * step }, next = smokes.map((s, j) => (j === i ? p : s));
      if (p.x < 0 || p.x > 960 || p.y < 0 || p.y > 540 || !canPlace(p, level.vents)) continue;
      const value = share(next);
      if (value > top) { top = value; smokes[i] = p; }
    }
  });
  return smokes;
}

/** The best you can do by simply covering sentries. */
function lazy(level, count) {
  const pick = (from, left) => (left === 0 ? [[]] : from.flatMap((s, i) => pick(from.slice(i + 1), left - 1).map((rest) => [s, ...rest])));
  return Math.max(...pick(level.sentries, Math.min(count, level.sentries.length)).map((s) => blockedShare(level, s)));
}

plans.forEach(([count, smokes, walking, vents], index) => {
  if (only && only !== index + 1) return;
  let kept = null;
  const stop = Date.now() + (only ? 25000 : 9000);
  while (Date.now() < stop) {
    const base = layout(), sentries = base && addSentries(base, count, walking);
    if (!sentries) continue;
    const level = { ...base, sentries, smokes };
    if (vents) { // block the obvious answers, so another angle is needed
      level.vents = solve(level, smokes).slice(0, vents).map((s) => ({ x: Math.max(0, Math.min(960 - 130, s.x - 65)), y: Math.max(0, Math.min(540 - 110, s.y - 55)), w: 130, h: 110 }));
      if (level.vents.some((v, i) => level.vents.some((o, j) => j > i && overlap(v, o)) || sentries.some((s) => overlap(grow(v, 20), { ...s, w: 0, h: 0 })))) continue;
    }
    level.best = solve(level, smokes);
    const top = blockedShare(level, level.best), easy = smokes >= count ? 0 : lazy(level, smokes);
    const value = top - Math.max(0, easy - 0.7) * 1.5;
    if (top < 0.8 || easy > top - 0.12) continue;
    if (Math.min(...smokeCredit(level, level.best)) < 0.05) continue; // every smoke must earn its place
    if (!kept || value > kept.value) kept = { value, top, easy, level };
    if (value > 0.95) break;
  }
  console.error(`world ${world} level ${index + 1}:`, kept ? `best ${kept.top.toFixed(2)}, lazy ${kept.easy.toFixed(2)}, exposure ${exposure(kept.level, [])}` : "NONE");
  if (kept) console.log(JSON.stringify(kept.level));
});
