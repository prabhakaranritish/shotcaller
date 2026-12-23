import { MAP_H, MAP_W } from "./daily";
import { SMOKE_RADIUS, type Level, type Point, type Rect } from "./logic";
import { Quality } from "./quality";
import { savedRunner, type Runner } from "./runners";

const RUNNER_SIZE = 40; // only how big it looks: sentries aim at its centre
const MAX_PIXELS_WIDE = 1920; // sharper than this costs time nobody can see
// One set of map colours for each world.
const WORLDS = [
  { floor: "#18233a", grid: "#1e2b46", wall: "#3d4d70", wallTop: "#52658f" },
  { floor: "#221a3a", grid: "#2a2148", wall: "#4c3f78", wallTop: "#67579c" },
  { floor: "#14292a", grid: "#1a3435", wall: "#35585a", wallTop: "#487577" },
  { floor: "#2b2220", grid: "#362b28", wall: "#5f4b45", wallTop: "#7d645c" },
];
const COLOR = { floor: "#18233a", sentry: "#ff5d5d", runner: "#4de3c1", hint: "#ffc857", barEdge: "#0e1420", barEmpty: "#46536f", text: "#f2f5fa" };

const area = document.querySelector<HTMLElement>("#area")!;
const stage = document.querySelector<HTMLElement>("#stage")!;
const mapCanvas = document.querySelector<HTMLCanvasElement>("#map")!;
export const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
// Two layers: the map is drawn once per round, and only moving things are drawn every frame.
const mapCtx = mapCanvas.getContext("2d", { alpha: false })!;
const ctx = canvas.getContext("2d")!;

const quality = new Quality();
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let portrait = false;
let level: Level | null = null;
let smokeSprite = document.createElement("canvas");
let runnerSprite = document.createElement("canvas");
let runnerLook = savedRunner();
let sharpness = 1; // canvas pixels per map unit

/** Fits the map to the window. On an upright phone the map turns sideways to fill the screen. */
export function resize() {
  const w = area.clientWidth, h = area.clientHeight;
  if (!w || !h) return;
  portrait = h > w;
  const across = portrait ? MAP_H : MAP_W, down = portrait ? MAP_W : MAP_H;
  const fit = Math.min(w / across, h / down);
  stage.style.width = `${across * fit}px`;
  stage.style.height = `${down * fit}px`;

  const pixels = Math.min(fit * Math.min(devicePixelRatio || 1, 2), MAX_PIXELS_WIDE / MAP_W) * quality.scale;
  for (const [c, context] of [[mapCanvas, mapCtx], [canvas, ctx]] as const) {
    c.width = Math.round(across * pixels);
    c.height = Math.round(down * pixels);
    if (portrait) context.setTransform(0, pixels, -pixels, 0, MAP_H * pixels, 0);
    else context.setTransform(pixels, 0, 0, pixels, 0, 0);
  }
  sharpness = pixels;
  smokeSprite = makeSmoke(pixels);
  runnerSprite = makeRunner();
  drawMap();
}

/** Converts a pointer position to map coordinates. */
export function toMap(event: PointerEvent): Point {
  const box = canvas.getBoundingClientRect();
  const u = (event.clientX - box.left) / box.width, v = (event.clientY - box.top) / box.height;
  return portrait ? { x: v * MAP_W, y: (1 - u) * MAP_H } : { x: u * MAP_W, y: v * MAP_H };
}

/** Turns a direction on the screen into one on the map, which may be sideways. */
export function screenToMap(right: number, down: number): Point {
  return portrait ? { x: down, y: -right } : { x: right, y: down };
}

export function setLevel(next: Level) {
  level = next;
  drawMap();
}

/** Call once per drawn frame, so sharpness can follow what the device can manage. */
export function recordFrame(ms: number) {
  if (quality.record(ms)) resize();
}

/** Soft gradients are slow to draw, so the smoke is painted once and then stamped. */
function makeSmoke(pixels: number) {
  const sprite = document.createElement("canvas");
  const size = Math.max(2, Math.ceil(SMOKE_RADIUS * 2 * pixels));
  sprite.width = sprite.height = size;
  const c = sprite.getContext("2d")!;
  const r = size / 2;
  const fill = c.createRadialGradient(r, r, r * 0.1, r, r, r);
  fill.addColorStop(0, "rgba(226, 234, 246, 0.95)");
  fill.addColorStop(0.8, "rgba(190, 204, 226, 0.88)");
  fill.addColorStop(1, "rgba(170, 188, 216, 0.7)"); // still solid at the edge, because the edge blocks too
  c.fillStyle = fill;
  c.beginPath();
  c.arc(r, r, r, 0, Math.PI * 2);
  c.fill();
  return sprite;
}

/** Painted once and then stamped, like the smoke. */
function makeRunner() {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = Math.max(2, Math.ceil(RUNNER_SIZE * sharpness));
  const c = sprite.getContext("2d")!;
  c.scale(sprite.width / 28, sprite.height / 28); // 24 for the artwork, plus room for the outline
  c.translate(2, 2);
  const body = new Path2D(runnerLook.body);
  c.strokeStyle = COLOR.barEdge; // a dark outline, so pale characters still show up on smoke
  c.lineWidth = 4;
  c.lineJoin = "round";
  c.stroke(body);
  c.fillStyle = runnerLook.color;
  c.fill(body);
  c.fillStyle = COLOR.floor;
  c.fill(new Path2D(runnerLook.detail));
  return sprite;
}

export function setRunner(runner: Runner) {
  runnerLook = runner;
  runnerSprite = makeRunner();
}

/** Stripes and a dashed edge mean no smoke here. */
function drawVent(v: Rect) {
  mapCtx.save();
  mapCtx.beginPath();
  mapCtx.rect(v.x, v.y, v.w, v.h);
  mapCtx.fillStyle = "rgba(242, 245, 250, 0.07)";
  mapCtx.fill();
  mapCtx.clip();
  mapCtx.strokeStyle = "rgba(242, 245, 250, 0.28)";
  mapCtx.lineWidth = 5;
  mapCtx.beginPath();
  for (let x = v.x - v.h; x < v.x + v.w; x += 22) { mapCtx.moveTo(x, v.y + v.h); mapCtx.lineTo(x + v.h, v.y); }
  mapCtx.stroke();
  mapCtx.strokeStyle = "rgba(242, 245, 250, 0.75)";
  mapCtx.lineWidth = 6; // half of it is clipped away
  mapCtx.setLineDash([12, 8]);
  mapCtx.strokeRect(v.x, v.y, v.w, v.h);
  mapCtx.restore();
}

function drawMap() {
  const colors = WORLDS[level?.world ?? 0];
  mapCtx.fillStyle = colors.floor;
  mapCtx.fillRect(0, 0, MAP_W, MAP_H);
  if (!level) return;
  mapCtx.fillStyle = colors.grid;
  for (let x = 60; x < MAP_W; x += 60) mapCtx.fillRect(x, 0, 1, MAP_H);
  for (let y = 60; y < MAP_H; y += 60) mapCtx.fillRect(0, y, MAP_W, 1);
  for (const v of level.vents ?? []) drawVent(v);
  mapCtx.lineWidth = 2;
  mapCtx.strokeStyle = colors.wallTop;
  mapCtx.fillStyle = colors.wall;
  for (const w of level.walls) {
    mapCtx.fillRect(w.x, w.y, w.w, w.h);
    mapCtx.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);
  }
  mapCtx.strokeStyle = COLOR.runner;
  mapCtx.lineWidth = 3;
  mapCtx.setLineDash([8, 8]);
  mapCtx.beginPath();
  level.path.forEach((p, i) => (i ? mapCtx.lineTo(p.x, p.y) : mapCtx.moveTo(p.x, p.y)));
  mapCtx.stroke();
  mapCtx.setLineDash([]);
  // A cross marks where the run ends.
  const end = level.path[level.path.length - 1];
  mapCtx.beginPath();
  mapCtx.moveTo(end.x - 9, end.y - 9); mapCtx.lineTo(end.x + 9, end.y + 9);
  mapCtx.moveTo(end.x + 9, end.y - 9); mapCtx.lineTo(end.x - 9, end.y + 9);
  mapCtx.stroke();
}

/** A sentry where it stands now, and the line it walks, if it does. */
export type Watcher = Point & { walk: [Point, Point] | null };

export type Scene = {
  sentries: Watcher[]; // empty while they are hidden
  running: boolean; // sentries close their eye while they cannot see the runner
  seenBy: Watcher[]; // sentries that can see the runner right now
  smokes: { x: number; y: number; age: number; label: string }[];
  runner: Point;
  health: number | null; // 0 to 1, or null to hide the bar
  aim: Point | null;
  aimBlocked: boolean; // over a vent, where smoke cannot go
  hints: Point[]; // the best smoke spots, shown after a round
};

/** The dotted line a sentry walks, with an arrow at the end. */
function drawWalk(from: Point, to: Point) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  ctx.strokeStyle = COLOR.sentry;
  ctx.lineWidth = 4;
  ctx.setLineDash([4, 9]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  for (const side of [-1, 1]) {
    ctx.moveTo(to.x, to.y);
    ctx.lineTo(to.x - 18 * Math.cos(angle + side * 0.6), to.y - 18 * Math.sin(angle + side * 0.6));
  }
  ctx.stroke();
}

export function drawScene(scene: Scene) {
  ctx.clearRect(0, 0, MAP_W, MAP_H);

  for (const s of scene.smokes) {
    const grow = calm.matches ? 1 : 1 - (1 - Math.min(1, s.age / 0.25)) ** 3;
    const r = SMOKE_RADIUS * grow;
    if (r > 0) ctx.drawImage(smokeSprite, s.x - r, s.y - r, r * 2, r * 2);
  }

  if (scene.seenBy.length) {
    ctx.strokeStyle = COLOR.sentry;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (const s of scene.seenBy) { ctx.moveTo(s.x, s.y); ctx.lineTo(scene.runner.x, scene.runner.y); }
    ctx.stroke();
  }

  for (const { walk } of scene.sentries) if (walk) drawWalk(...walk);

  // Sentries are always diamonds with one eye, and no runner is, so colour is never the only clue.
  if (scene.sentries.length) {
    ctx.fillStyle = COLOR.sentry;
    ctx.beginPath();
    for (const { x, y } of scene.sentries) {
      ctx.moveTo(x, y - 18); ctx.lineTo(x + 18, y); ctx.lineTo(x, y + 18); ctx.lineTo(x - 18, y); ctx.closePath();
    }
    ctx.fill();
    ctx.fillStyle = COLOR.floor;
    ctx.beginPath();
    for (const s of scene.sentries) {
      const open = !scene.running || scene.seenBy.includes(s);
      if (open) { ctx.moveTo(s.x + 6, s.y); ctx.arc(s.x, s.y, 6, 0, Math.PI * 2); }
      else if (portrait) ctx.rect(s.x - 1.5, s.y - 8, 3, 16);
      else ctx.rect(s.x - 8, s.y - 1.5, 16, 3);
    }
    ctx.fill();
  }

  const { x, y } = scene.runner;
  ctx.save();
  ctx.translate(x, y);
  if (portrait) ctx.rotate(-Math.PI / 2); // stays upright when the map is turned
  ctx.drawImage(runnerSprite, -RUNNER_SIZE / 2, -RUNNER_SIZE / 2, RUNNER_SIZE, RUNNER_SIZE);
  ctx.restore();
  if (scene.seenBy.length) {
    ctx.strokeStyle = COLOR.sentry;
    ctx.beginPath();
    ctx.arc(x, y, 25, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (scene.health !== null) {
    ctx.save();
    ctx.translate(x, y);
    if (portrait) ctx.rotate(-Math.PI / 2); // keeps the bar level and above the ball when the map is turned
    ctx.fillStyle = COLOR.barEdge;
    ctx.fillRect(-29, -45, 58, 13);
    ctx.fillStyle = COLOR.barEmpty;
    ctx.fillRect(-26, -42, 52, 7);
    ctx.fillStyle = scene.health > 0.6 ? COLOR.runner : scene.health > 0.3 ? COLOR.hint : COLOR.sentry;
    ctx.fillRect(-26, -42, 52 * scene.health, 7);
    ctx.restore();
  }

  if (scene.hints.length) {
    ctx.strokeStyle = COLOR.hint;
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    for (const h of scene.hints) { ctx.moveTo(h.x + SMOKE_RADIUS, h.y); ctx.arc(h.x, h.y, SMOKE_RADIUS, 0, Math.PI * 2); }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.font = "800 27px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 6;
  ctx.lineJoin = "round";
  for (const s of scene.smokes) {
    if (!s.label) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    if (portrait) ctx.rotate(-Math.PI / 2);
    ctx.strokeStyle = COLOR.barEdge;
    ctx.strokeText(s.label, 0, 0);
    ctx.fillStyle = COLOR.text;
    ctx.fillText(s.label, 0, 0);
    ctx.restore();
  }

  if (scene.aim) {
    ctx.strokeStyle = scene.aimBlocked ? COLOR.sentry : COLOR.text;
    ctx.lineWidth = scene.aimBlocked ? 5 : 2;
    ctx.beginPath();
    if (scene.aimBlocked) { ctx.moveTo(scene.aim.x - 34, scene.aim.y - 34); ctx.lineTo(scene.aim.x + 34, scene.aim.y + 34); }
    ctx.moveTo(scene.aim.x + SMOKE_RADIUS, scene.aim.y);
    ctx.arc(scene.aim.x, scene.aim.y, SMOKE_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** A short nudge when the runner is spotted. It moves finished pixels, so nothing is redrawn. */
export function shake() {
  if (calm.matches) return;
  stage.animate(
    [{ transform: "none" }, { transform: "translate(-5px, 2px)" }, { transform: "translate(4px, -2px)" }, { transform: "none" }],
    { duration: 160 },
  );
}

new ResizeObserver(resize).observe(area);
resize();
