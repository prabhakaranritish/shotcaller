import { campaign, worlds } from "./campaign";
import { dailyScore, MAP_H, MAP_W, pickMaps, saveDaily, seeded, shareText, today } from "./daily";
import { add, callsign, clear, top } from "./leaderboard";
import { levels } from "./levels";
import { blockedShare, canPlace, canSee, healthTimeline, pointOnPath, roundScore, sentryAt, smokeCredit, SMOKES, type Level, type Point } from "./logic";
import { isUnlocked, loadStars, saveStars, starGoals, starsFor, total } from "./progress";
import { runners, savedRunner, saveRunner } from "./runners";
import { isMuted, prepare, sound, toggleMute, unlock } from "./sound";
import { canvas, drawScene, recordFrame, screenToMap, setLevel, setRunner, shake, toMap, type Watcher } from "./view";

type Mode = "quick" | "daily" | "level";
type Phase = "title" | "levels" | "rules" | "scout" | "place" | "run" | "review" | "result";
const SECONDS = { place: 10, run: 3.4, review: 3 };
const SCOUT_SECONDS = [6, 5, 4]; // quick play: a gentle first round, then less time to memorise
const RUN_SECONDS = 3; // the runner arrives just before the run phase ends
const ROUNDS = 3;
const COUNT_UP = 0.8;
const IDLE_LIMIT = 60; // a quick game or pause that nobody comes back to returns to the title

// Quick play mixes the first maps with the adventure levels that follow the same simple rules.
const quickMaps = [...levels, ...campaign.filter((l) => l.smokes === SMOKES && !l.vents && l.sentries.every((s) => !s.to))];

const find = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const ui = {
  screen: find("screen"), headline: find("headline"), line1: find("line1"), line2: find("line2"), tip: find("tip"), shares: find("shares"),
  picker: find("picker"), choices: find("choices"), chosen: find("chosen"), rules: find("rules"), rulesRunner: find("rules-runner"), levels: find("levels"),
  buttons: [find<HTMLButtonElement>("play"), find<HTMLButtonElement>("extra"), find<HTMLButtonElement>("menu")],
  round: find("round"), prompt: find("prompt"), score: find("score"), mute: find<HTMLButtonElement>("mute"), pause: find<HTMLButtonElement>("pause"),
};

const newGame = (mode: Mode = "quick", maps: Level[] = pickMaps(quickMaps, ROUNDS), index = 0) => ({
  mode, maps, index, date: "", phase: "title" as Phase, time: 0, ticked: 0, round: 0,
  smokes: [] as (Point & { placed: number })[], credit: [] as number[], shares: [] as number[],
  score: 0, gained: 0, share: 0, seen: 0, refused: -9, name: "", rank: null as number | null, stars: 0, opened: "",
  health: [1], paused: false, pausedFor: 0,
});
let game = newGame();
let aim: Point | null = null; // the preview ring, moved by the mouse or arrow keys
const clock = () => performance.now() / 1000;
const percent = (share: number) => `${Math.round(share * 100)}%`;
const starText = (stars: number) => "★".repeat(stars) + "☆".repeat(3 - stars);

const level = () => game.maps[game.round];
const smokeCount = () => level().smokes ?? SMOKES;
/** Is a round on the go? The menus and results are not part of one. */
const playing = () => game.phase === "scout" || game.phase === "place" || game.phase === "run" || game.phase === "review";

function phaseSeconds(): number {
  if (game.phase === "scout") return game.mode === "level" ? Math.max(5, level().sentries.length) : SCOUT_SECONDS[game.round];
  if (game.phase === "place" || game.phase === "run" || game.phase === "review") return SECONDS[game.phase];
  return game.phase === "title" || game.phase === "levels" || game.mode === "level" ? Infinity : IDLE_LIMIT;
}

/** Changes text only when it's different, so the browser has no layout work on most frames. */
function setText(element: HTMLElement, value: string) {
  if (element.textContent !== value) element.textContent = value;
}

// ---- Screens ----

type Button = { label: string; go: () => void; off?: boolean };
type Screen = { headline: string; line1?: string; line2?: string; shares?: string; tip?: string; gold?: boolean; show?: "picker" | "rules" | "levels"; small?: boolean; buttons: Button[]; guard?: number };
let actions: Button[] = [];
let readyAt = 0; // clicks before this are ignored, so a double click can't skip a screen

function show(screen: Screen) {
  setText(ui.headline, screen.headline);
  ui.headline.classList.toggle("top", !!screen.gold);
  for (const line of ["line1", "line2", "shares", "tip"] as const) setText(ui[line], screen[line] ?? "");
  ui.picker.hidden = screen.show !== "picker";
  ui.rules.hidden = screen.show !== "rules";
  ui.levels.hidden = screen.show !== "levels";
  ui.screen.classList.toggle("reading", !!screen.small);
  actions = screen.buttons;
  ui.buttons.forEach((button, i) => {
    button.hidden = !actions[i];
    button.disabled = !!actions[i]?.off;
    setText(button, actions[i]?.label ?? "");
  });
  setText(ui.prompt, "");
  ui.prompt.classList.remove("hurry");
  readyAt = clock() + (screen.guard ?? 0.4);
  ui.screen.hidden = false;
}

ui.buttons.forEach((button, i) => button.addEventListener("click", () => {
  unlock();
  if (clock() >= readyAt) actions[i]?.go();
}));

function enter(phase: Phase) {
  game.phase = phase;
  game.time = 0;
  game.ticked = 0;
  ui.pause.hidden = !playing();
  if (playing()) ui.screen.hidden = true;
}

function showTitle() {
  game = newGame();
  setLevel(level());
  enter("title");
  drawPause();
  drawChoices();
  const best = top()[0], done = dailyScore(today());
  show({
    headline: "Shotcaller", line1: "Memorise the red sentries. Smoke their view.", line2: best ? `Score to beat: ${best.score}` : "", show: "picker", guard: 0,
    buttons: [
      { label: "Play", go: showRules },
      { label: "Levels", go: showLevels },
      { label: done === null ? "Daily" : `Daily: ${done}`, off: done !== null, go: startDaily },
    ],
  });
}

function showRules() {
  enter("rules");
  const { color, body, detail } = savedRunner();
  ui.rulesRunner.innerHTML = `<path fill="${color}" d="${body}"/><path fill="#18233a" d="${detail}"/>`;
  show({
    headline: game.mode === "daily" ? "Daily challenge" : "How to play", show: "rules", small: true,
    line2: game.mode === "daily" ? "The same maps for everyone today. You get one try."
      : game.mode === "level" ? "Block enough of their view to earn stars."
      : `${ROUNDS} rounds. Block more and place faster to score higher.`,
    buttons: [{ label: "Start", go: () => startRound(0) }, { label: "Back", go: game.mode === "level" ? showLevels : showTitle }],
  });
}

function startDaily() {
  const date = today();
  game = newGame("daily", pickMaps(quickMaps, ROUNDS, seeded(date)));
  game.date = date;
  setLevel(level());
  showRules();
}

function showLevels() {
  const stars = loadStars(campaign.length);
  enter("levels");
  ui.levels.replaceChildren(...worlds.map((world, w) => {
    const row = document.createElement("section");
    const name = document.createElement("h2");
    name.textContent = world.name;
    row.dataset.world = String(w);
    row.append(name, ...world.levels.map((l) => {
      const index = campaign.indexOf(l), open = isUnlocked(stars, index);
      const button = document.createElement("button"), earned = document.createElement("small");
      button.type = "button";
      button.disabled = !open;
      button.append(String(index + 1), earned);
      earned.textContent = open ? starText(stars[index]) : "";
      button.setAttribute("aria-label", `Level ${index + 1}, ${l.name}, ${open ? `${stars[index]} of 3 stars` : "locked"}`);
      button.addEventListener("click", () => { unlock(); if (clock() >= readyAt) startLevel(index); });
      return button;
    }));
    return row;
  }));
  show({ headline: "Levels", line1: `${total(stars)} of ${campaign.length * 3} stars`, show: "levels", small: true, buttons: [{ label: "Back", go: showTitle }] });
}

function startLevel(index: number) {
  const stars = loadStars(campaign.length), world = worlds.find((w) => w.levels[0] === campaign[index]);
  game = newGame("level", [campaign[index]], index);
  setLevel(level());
  if (index === 0 && !stars[0]) showRules();
  else if (world?.intro && !stars[index]) {
    enter("rules");
    show({ headline: world.name, line1: world.intro, small: true, buttons: [{ label: "Start", go: () => startRound(0) }, { label: "Back", go: showLevels }] });
  } else startRound(0);
}

/** One short piece of advice, based on how the game went. */
function tip(average: number) {
  if (average < 0.4) return "Try smoking the runner's path, not the empty floor.";
  if (average < 0.8) return "One smoke can block two sentries where their views cross.";
  return "Great smokes. Place them faster for more points.";
}

function showResult() {
  enter("result");
  if (game.mode === "level") {
    const next = starGoals(level())[game.stars], more = game.index + 1 < campaign.length;
    const again: Button = { label: "Try again", go: () => startLevel(game.index) };
    show({
      headline: starText(game.stars), gold: true, line1: `${level().name}: you blocked ${percent(game.share)}`,
      line2: next === undefined ? (more ? "Full marks!" : "That's the last level. Brilliant!") : `Block ${Math.ceil(next * 100)}% for ${["one star", "two stars", "three stars"][game.stars]}`,
      tip: game.opened ? `New character: ${game.opened}!` : "",
      buttons: [...(game.stars && more ? [{ label: "Next level", go: () => startLevel(game.index + 1) }] : []), again, { label: "Levels", go: showLevels }],
    });
    return;
  }
  const share: Button = { label: "Share", go: () => void shareDaily() };
  show({
    headline: "0", gold: game.rank === 1, line1: game.name, guard: 1,
    line2: game.rank === 1 ? "New top score!" : game.rank ? `Number ${game.rank} on the board` : "Not on the board yet",
    shares: `Blocked: ${game.shares.map(percent).join(", ")}`,
    tip: tip(game.shares.reduce((sum, s) => sum + s, 0) / game.shares.length),
    buttons: [{ label: "Play again", go: () => { game = newGame(); startRound(0); } }, ...(game.mode === "daily" ? [share] : []), { label: "Menu", go: showTitle }],
  });
}

async function shareDaily() {
  const text = shareText(game.date, game.score, game.shares, location.origin + location.pathname);
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      setText(ui.buttons[1], "Copied");
    }
  } catch { /* they closed the share sheet, or copying isn't allowed here */ }
}

// ---- Playing ----

function startRound(round: number) {
  game.round = round;
  game.smokes = [];
  game.seen = 0;
  game.health = [1];
  setLevel(level());
  enter("scout");
}

function placeSmoke(point: Point) {
  if (!canPlace(point, level().vents)) {
    game.refused = clock();
    sound.refuse();
    return;
  }
  game.smokes.push({ ...point, placed: clock() });
  sound.smoke();
  if (game.smokes.length === smokeCount()) startRun();
}

function startRun() {
  // The score is worked out here in one go, so a slow device scores the same as a fast one.
  const left = SECONDS.place - game.time;
  game.share = blockedShare(level(), game.smokes);
  game.credit = smokeCredit(level(), game.smokes);
  game.health = healthTimeline(level(), game.smokes);
  game.gained = roundScore(game.share, left, SECONDS.place);
  game.score += game.gained;
  game.shares.push(game.share);
  enter("run");
}

function finish() {
  sound.finish();
  if (game.mode === "level") {
    game.stars = starsFor(level(), game.share);
    const before = total(loadStars(campaign.length)), after = total(saveStars(game.index, game.stars, campaign.length));
    game.opened = runners.filter((r) => r.stars && r.stars > before && r.stars <= after).map((r) => r.name).join(" and ");
  } else {
    game.name = callsign();
    if (game.mode === "daily") saveDaily(game.date, game.score);
    // Someone who walked away scores 0, which would only clutter the board.
    game.rank = game.score > 0 ? add({ name: game.name, score: game.score }) : null;
  }
  showResult();
}

function nextPhase() {
  if (game.phase === "scout") enter("place");
  else if (game.phase === "place") startRun();
  else if (game.phase === "run") {
    sound.round(game.share);
    enter("review");
  } else if (game.phase === "review") {
    if (game.round + 1 < game.maps.length) startRound(game.round + 1);
    else finish();
  } else showTitle(); // nobody is there any more
}

canvas.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  unlock();
  if (game.phase === "review" && game.time > 0.6) nextPhase(); // tap to skip the hint
  else if (game.phase === "place") placeSmoke(toMap(event));
});
canvas.addEventListener("pointermove", (event) => { aim = event.pointerType === "mouse" ? toMap(event) : null; });
canvas.addEventListener("pointerleave", () => { aim = null; });
addEventListener("contextmenu", (event) => event.preventDefault()); // a long press must not open a menu

// ---- Pause, sound and characters ----

function setPaused(paused: boolean) {
  if (!playing() || paused === game.paused) return;
  game.paused = paused;
  game.pausedFor = 0;
  if (paused) show({ headline: "Paused", guard: 0, buttons: [{ label: "Resume", go: () => setPaused(false) }, { label: game.mode === "level" ? "Levels" : "Menu", go: () => { game.paused = false; drawPause(); if (game.mode === "level") showLevels(); else showTitle(); } }] });
  else ui.screen.hidden = true;
  drawPause();
}

function drawPause() {
  ui.pause.classList.toggle("paused", game.paused);
  ui.pause.setAttribute("aria-label", game.paused ? "Resume" : "Pause");
}

ui.pause.addEventListener("click", () => {
  unlock();
  setPaused(!game.paused);
});

/** The character picker. These are real radio buttons, so arrow keys and screen readers work. */
function drawChoices() {
  const earned = total(loadStars(campaign.length)), current = savedRunner();
  setText(ui.chosen, current.name);
  ui.choices.replaceChildren(...runners.map((runner) => {
    const label = document.createElement("label"), locked = (runner.stars ?? 0) > earned;
    label.title = locked ? `${runner.name}: earn ${runner.stars} stars` : runner.name;
    label.classList.toggle("locked", locked);
    label.innerHTML = `<input type="radio" name="runner" value="${runner.id}" aria-label="${label.title}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="${locked ? "#2f3f5f" : runner.color}" d="${runner.body}"/>${locked ? "" : `<path fill="#18233a" d="${runner.detail}"/>`}</svg>${locked ? `<b>★${runner.stars}</b>` : ""}`;
    const input = label.querySelector("input")!;
    input.checked = runner === current;
    input.disabled = locked;
    input.addEventListener("change", () => {
      setRunner(runner);
      saveRunner(runner);
      setText(ui.chosen, runner.name);
    });
    return label;
  }));
}

function drawMute() {
  setText(ui.mute, isMuted() ? "Sound off" : "Sound on");
}
ui.mute.addEventListener("click", () => {
  unlock();
  toggleMute();
  drawMute();
});
drawMute();

// ---- Keyboard ----

// Playing without a mouse: arrow keys move the ring, and Enter or Space places a smoke.
const ARROWS: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
const AIM_SPEED = 420; // map units a second
const held = new Set<string>();
addEventListener("keydown", (event) => {
  if (!playing() || game.paused || (event.target instanceof HTMLButtonElement && !ARROWS[event.code])) return;
  if (ARROWS[event.code]) {
    event.preventDefault();
    held.add(event.code);
  } else if (!event.repeat && (event.code === "Enter" || event.code === "Space")) {
    event.preventDefault();
    unlock();
    if (game.phase === "review" && game.time > 0.6) nextPhase();
    else if (game.phase === "place" && aim) placeSmoke(aim);
  }
});
addEventListener("keyup", (event) => held.delete(event.code));
addEventListener("blur", () => held.clear());

function moveAim(seconds: number) {
  if (game.phase !== "place" || !held.size) return;
  let right = 0, down = 0;
  for (const code of held) { right += ARROWS[code][0]; down += ARROWS[code][1]; }
  const length = Math.hypot(right, down);
  if (!length) return;
  const by = screenToMap((right / length) * AIM_SPEED * seconds, (down / length) * AIM_SPEED * seconds);
  const from = aim ?? { x: MAP_W / 2, y: MAP_H / 2 };
  aim = { x: Math.max(0, Math.min(MAP_W, from.x + by.x)), y: Math.max(0, Math.min(MAP_H, from.y + by.y)) };
}

addEventListener("keydown", (event) => {
  if (event.repeat || event.metaKey || event.ctrlKey) return;
  if (event.code === "KeyP" || event.code === "Escape") setPaused(!game.paused);
  if (event.code === "KeyF") { // fills the screen
    if (document.fullscreenElement) void document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => { /* not allowed here */ });
  }
  if (event.shiftKey && event.code === "KeyR" && confirm("Clear the leaderboard?")) {
    clear();
    if (game.phase === "title") showTitle();
  }
});

// Switching app or tab pauses the game, so nobody comes back to a round already running.
document.addEventListener("visibilitychange", () => { if (document.hidden) setPaused(true); });

// ---- Drawing ----

/** Health between two samples, so the bar drains smoothly. */
function healthNow() {
  if (game.phase !== "run") return game.health[game.health.length - 1];
  const at = Math.min(1, game.time / RUN_SECONDS) * (game.health.length - 1);
  const i = Math.floor(at);
  const next = game.health[Math.min(i + 1, game.health.length - 1)];
  return game.health[i] + (next - game.health[i]) * (at - i);
}

function promptText(left: number): string {
  const smokes = smokeCount() - game.smokes.length;
  if (game.phase === "scout") return `Memorise the sentries: ${left}`;
  if (game.phase === "place") return clock() - game.refused < 1 ? "No smoke on the vents" : `Place ${smokes} smoke${smokes === 1 ? "" : "s"}: ${left}`;
  if (game.phase === "review") return `You blocked ${percent(game.share)}. Gold is best`;
  return `${percent(game.share)} blocked${game.mode === "level" ? "" : `, +${game.gained}`}`;
}

function draw() {
  if (game.phase === "result") {
    if (game.mode === "level") return;
    const k = Math.min(1, game.time / COUNT_UP);
    setText(ui.headline, String(Math.round(game.score * (1 - (1 - k) ** 3))));
    return;
  }
  const map = level(), running = game.phase === "run";
  const at = running ? Math.min(1, game.time / RUN_SECONDS) : game.phase === "review" ? 1 : 0;
  const runner = pointOnPath(map.path, at);
  const sentries: Watcher[] = map.sentries.map((s) => ({ ...sentryAt(s, at), walk: s.to ? [s, s.to] : null }));
  const seenBy = running ? sentries.filter((s) => canSee(s, runner, map.walls, game.smokes)) : [];
  if (seenBy.length > game.seen) {
    shake();
    sound.spotted();
  }
  game.seen = seenBy.length;

  const now = clock();
  drawScene({
    // Hidden in the menus and while paused too, or waiting there would give free time to memorise them.
    sentries: game.phase === "place" || !playing() || (game.phase === "scout" && game.paused) ? [] : sentries,
    running,
    seenBy,
    smokes: game.smokes.map((s, i) => ({ x: s.x, y: s.y, age: now - s.placed, label: game.phase === "review" ? percent(game.credit[i]) : "" })),
    runner,
    health: playing() ? healthNow() : null,
    hints: game.phase === "review" ? map.best : [],
    aim: game.phase === "place" ? aim : null,
    aimBlocked: !!aim && !canPlace(aim, map.vents),
  });
  if (!playing()) {
    setText(ui.round, "");
    setText(ui.score, "");
    return;
  }

  const left = Math.max(0, Math.ceil(phaseSeconds() - game.time));
  setText(ui.prompt, promptText(left));
  const hurry = !game.paused && (game.phase === "scout" || game.phase === "place") && left <= 3;
  ui.prompt.classList.toggle("hurry", hurry);
  if (hurry && game.ticked !== left) {
    game.ticked = left;
    sound.tick();
  }
  setText(ui.round, game.mode === "level" ? `Level ${game.index + 1}` : `Round ${game.round + 1} of ${game.maps.length}`);
  setText(ui.score, game.mode === "level" ? `Goal ${Math.ceil(starGoals(map)[0] * 100)}%` : String(game.score));
}

let last = performance.now();
function frame(now: number) {
  const ms = Math.max(0, now - last);
  last = now;
  const seconds = Math.min(0.1, ms / 1000); // a hidden tab never skips ahead
  if (game.paused) {
    game.pausedFor += seconds;
    if (game.pausedFor >= IDLE_LIMIT && game.mode !== "level") showTitle();
  } else {
    game.time += seconds;
    moveAim(seconds);
  }
  if (game.time >= phaseSeconds()) nextPhase();
  draw();
  if (playing()) recordFrame(ms);
  requestAnimationFrame(frame);
}
showTitle();
requestAnimationFrame((now) => {
  frame(now);
  setTimeout(prepare); // straight after the first paint, before anyone can press Play
});

// After the first visit the game loads from the device, so it also works without Wi-Fi.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  addEventListener("load", () => { navigator.serviceWorker.register("./sw.js").catch(() => { /* the game works without it */ }); });
}
