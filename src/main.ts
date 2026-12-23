import { dailyScore, MAP_H, MAP_W, pickMaps, saveDaily, seeded, shareText, today } from "./daily";
import { add, callsign, clear, top } from "./leaderboard";
import { levels } from "./levels";
import { blockedShare, canSee, healthTimeline, pointOnPath, roundScore, smokeCredit, SMOKES, type Point } from "./logic";
import { runners, savedRunner, saveRunner } from "./runners";
import { isMuted, prepare, sound, toggleMute, unlock } from "./sound";
import { canvas, drawScene, recordFrame, screenToMap, setLevel, setRunner, shake, toMap } from "./view";

type Phase = "title" | "rules" | "scout" | "place" | "run" | "review" | "result";
const SECONDS: Record<Phase, number> = { title: Infinity, rules: 45, scout: 5, place: 10, run: 3.4, review: 3, result: 15 };
const RUN_SECONDS = 3; // the runner arrives just before the run phase ends
const ROUNDS = 3;
const SCOUT_SECONDS = [6, 5, 4]; // a gentle first round, then less time to memorise
const COUNT_UP = 0.8;
const PAUSE_LIMIT = 60; // an abandoned pause goes back to the title, so a booth never gets stuck

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const ui = {
  screen: find("screen"), headline: find("headline"), line1: find("line1"), line2: find("line2"), tip: find("tip"), shares: find("shares"), picker: find("picker"), choices: find("choices"), chosen: find("chosen"), rules: find("rules"), rulesRunner: find("rules-runner"), play: find<HTMLButtonElement>("play"), extra: find<HTMLButtonElement>("extra"),
  round: find("round"), prompt: find("prompt"), score: find("score"), mute: find<HTMLButtonElement>("mute"), pause: find<HTMLButtonElement>("pause"),
};

const newGame = () => ({
  phase: "title" as Phase, maps: pickMaps(levels, ROUNDS), daily: "", credit: [] as number[], time: 0, ticked: 0, shares: [] as number[], round: 0, smokes: [] as (Point & { placed: number })[],
  score: 0, gained: 0, share: 0, seen: 0, name: "", rank: null as number | null,
  health: [1], paused: false, pausedFor: 0,
});
let game = newGame();
let aim: Point | null = null; // the preview ring, moved by the mouse or arrow keys
const clock = () => performance.now() / 1000;

/** Changes text only when it's different, so the browser has no layout work on most frames. */
function setText(element: HTMLElement, value: string) {
  if (element.textContent !== value) element.textContent = value;
}

const phaseSeconds = () => (game.phase === "scout" ? SCOUT_SECONDS[game.round] : SECONDS[game.phase]);

function enter(phase: Phase) {
  game.phase = phase;
  game.time = 0;
  game.ticked = 0;
  ui.rules.hidden = phase !== "rules";
  ui.shares.hidden = phase !== "result";
  ui.headline.classList.toggle("top", phase === "result" && game.rank === 1);
  ui.screen.classList.toggle("reading", phase === "rules");
  if (phase === "title") showTitle();
  else if (phase === "rules") showRules();
  else if (phase === "result") showResult();
  else ui.screen.hidden = true;
  drawExtra();
  ui.pause.hidden = !playing() || phase === "result";
}

function setPaused(paused: boolean) {
  if (ui.pause.hidden || paused === game.paused) return;
  game.paused = paused;
  game.pausedFor = 0;
  if (paused) {
    ui.picker.hidden = true;
    ui.extra.hidden = true;
    setText(ui.headline, "Paused");
    setText(ui.line1, "");
    setText(ui.line2, "");
    setText(ui.tip, "");
    setText(ui.play, "Resume");
  }
  ui.screen.hidden = !paused;
  drawPause();
}

function drawPause() {
  ui.pause.classList.toggle("paused", game.paused);
  ui.pause.setAttribute("aria-label", game.paused ? "Resume" : "Pause");
}

/** Has a game started? The title and rules come before it. */
const playing = () => game.phase !== "title" && game.phase !== "rules";

/** The second button starts the daily challenge on the title, and shares it on the result. */
function drawExtra() {
  const done = dailyScore(today());
  ui.extra.hidden = !(game.phase === "title" || (game.phase === "result" && game.daily));
  ui.extra.disabled = game.phase === "title" && done !== null;
  setText(ui.extra, game.phase === "result" ? "Share" : done === null ? "Daily" : `Daily: ${done}`);
}

ui.extra.addEventListener("click", async (event) => {
  event.stopPropagation(); // the rest of the screen starts a normal game
  unlock();
  if (game.phase === "title") {
    game.daily = today();
    game.maps = pickMaps(levels, ROUNDS, seeded(game.daily));
    setLevel(game.maps[0]);
    enter("rules");
    return;
  }
  const text = shareText(game.daily, game.score, game.shares, location.origin + location.pathname);
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      setText(ui.extra, "Copied");
    }
  } catch { /* they closed the share sheet, or copying isn't allowed here */ }
});

function showRules() {
  ui.picker.hidden = true;
  const { color, body, detail } = savedRunner();
  ui.rulesRunner.innerHTML = `<path fill="${color}" d="${body}"/><path fill="#18233a" d="${detail}"/>`;
  setText(ui.headline, game.daily ? "Daily challenge" : "How to play");
  setText(ui.line1, "");
  setText(ui.line2, game.daily ? "The same maps for everyone today. You get one try." : `${ROUNDS} rounds. Block more and place faster to score higher.`);
  setText(ui.tip, "");
  setText(ui.play, "Start");
  ui.screen.hidden = false;
}

function showTitle() {
  ui.picker.hidden = false;
  setLevel(game.maps[0]);
  const best = top()[0];
  setText(ui.headline, "Shotcaller");
  setText(ui.line1, "Memorise the red sentries. Smoke their view.");
  setText(ui.line2, best ? `Score to beat: ${best.score}` : "");
  setText(ui.tip, "");
  setText(ui.play, "Play");
  ui.screen.hidden = false;
}

function showResult() {
  ui.picker.hidden = false;
  setText(ui.headline, "0");
  setText(ui.line1, game.name);
  setText(ui.line2, game.rank === 1 ? "New top score!" : game.rank ? `Number ${game.rank} on the board` : "Not on the board yet");
  setText(ui.shares, `Blocked: ${game.shares.map((s) => `${Math.round(s * 100)}%`).join(", ")}`);
  setText(ui.tip, tip());
  setText(ui.prompt, "");
  ui.prompt.classList.remove("hurry");
  setText(ui.play, "Play again");
  ui.screen.hidden = false;
}

/** One short piece of advice, based on how the game went. */
function tip() {
  const average = game.shares.reduce((sum, s) => sum + s, 0) / ROUNDS;
  if (average < 0.4) return "Try smoking the runner's path, not the empty floor.";
  if (average < 0.8) return "One smoke can block two sentries where their views cross.";
  return "Great smokes. Place them faster for more points.";
}

function startRound(round: number) {
  game.round = round;
  game.smokes = [];
  game.seen = 0;
  game.health = [1];
  setLevel(game.maps[round]);
  enter("scout");
}

function startRun() {
  // The score is worked out here in one go, so a slow device scores the same as a fast one.
  const left = SECONDS.place - game.time;
  game.share = blockedShare(game.maps[game.round], game.smokes);
  game.credit = smokeCredit(game.maps[game.round], game.smokes);
  game.health = healthTimeline(game.maps[game.round], game.smokes);
  game.gained = roundScore(game.share, left, SECONDS.place);
  game.score += game.gained;
  game.shares.push(game.share);
  enter("run");
}

function nextPhase() {
  if (game.phase === "scout") enter("place");
  else if (game.phase === "place") startRun();
  else if (game.phase === "run") {
    sound.round(game.share);
    enter("review");
  } else if (game.phase === "review" && game.round + 1 < ROUNDS) startRound(game.round + 1);
  else if (game.phase === "review") {
    sound.finish();
    game.name = callsign();
    if (game.daily) saveDaily(game.daily, game.score);
    // Someone who walked away scores 0, which would only clutter the board.
    game.rank = game.score > 0 ? add({ name: game.name, score: game.score }) : null;
    enter("result");
  } else if (game.phase === "result" || game.phase === "rules") { // nobody is there any more
    game = newGame(); // one line resets everything
    enter("title");
  }
}

canvas.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  unlock();
  if (game.phase === "review" && game.time > 0.6) return nextPhase(); // tap to skip the hint
  if (game.phase !== "place") return;
  placeSmoke(toMap(event));
});

function placeSmoke(point: Point) {
  game.smokes.push({ ...point, placed: clock() });
  sound.smoke();
  if (game.smokes.length === SMOKES) startRun();
}
canvas.addEventListener("pointermove", (event) => { aim = event.pointerType === "mouse" ? toMap(event) : null; });
canvas.addEventListener("pointerleave", () => { aim = null; });
addEventListener("contextmenu", (event) => event.preventDefault()); // a long press must not open a menu

// The character picker. These are real radio buttons, so arrow keys and screen readers work.
for (const runner of runners) {
  const label = document.createElement("label");
  label.title = runner.name;
  label.innerHTML = `<input type="radio" name="runner" value="${runner.id}" aria-label="${runner.name}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="${runner.color}" d="${runner.body}"/><path fill="#18233a" d="${runner.detail}"/></svg>`;
  const input = label.querySelector("input")!;
  input.checked = runner === savedRunner();
  if (input.checked) setText(ui.chosen, runner.name);
  input.addEventListener("change", () => {
    setRunner(runner);
    saveRunner(runner);
    setText(ui.chosen, runner.name);
  });
  ui.choices.append(label);
}
ui.picker.addEventListener("click", (event) => event.stopPropagation()); // choosing must not start the game

function drawMute() {
  setText(ui.mute, isMuted() ? "Sound off" : "Sound on");
}
ui.mute.addEventListener("click", () => {
  unlock();
  toggleMute();
  drawMute();
});
drawMute();

ui.pause.addEventListener("click", () => {
  unlock();
  setPaused(!game.paused);
});

ui.screen.addEventListener("click", () => {
  unlock();
  if (game.paused) setPaused(false);
  else if (game.phase === "title") enter("rules");
  else if (game.phase === "rules" && game.time > 0.4) startRound(0); // the delay stops a double click skipping them
  else if (game.phase === "result" && game.time > 1) { // the delay stops accidental skips
    game = newGame();
    startRound(0);
  }
});

// Playing without a mouse: arrow keys move the ring, and Enter or Space places a smoke.
const ARROWS: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
const AIM_SPEED = 420; // map units a second
const held = new Set<string>();
addEventListener("keydown", (event) => {
  if (!playing() || game.paused || game.phase === "result" || event.target instanceof HTMLButtonElement && !ARROWS[event.code]) return;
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

// Switching app or tab pauses the game, so nobody comes back to a round already running.
document.addEventListener("visibilitychange", () => { if (document.hidden) setPaused(true); });

// F fills the screen, which helps at a booth.
addEventListener("keydown", (event) => {
  if (event.code !== "KeyF" || event.repeat || event.metaKey || event.ctrlKey) return;
  if (document.fullscreenElement) void document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => { /* not allowed here */ });
});

// Booth staff only: Shift + R clears the leaderboard.
addEventListener("keydown", (event) => {
  if (!event.repeat && (event.code === "KeyP" || event.code === "Escape")) setPaused(!game.paused);
  if (event.shiftKey && event.code === "KeyR" && confirm("Clear the leaderboard?")) {
    clear();
    if (game.phase === "title") showTitle();
  }
});

/** Health between two samples, so the bar drains smoothly. */
function healthNow() {
  if (game.phase !== "run") return game.health[game.health.length - 1];
  const at = Math.min(1, game.time / RUN_SECONDS) * (game.health.length - 1);
  const i = Math.floor(at);
  const next = game.health[Math.min(i + 1, game.health.length - 1)];
  return game.health[i] + (next - game.health[i]) * (at - i);
}

function draw() {
  if (game.phase === "result") {
    const k = Math.min(1, game.time / COUNT_UP);
    setText(ui.headline, String(Math.round(game.score * (1 - (1 - k) ** 3))));
    return;
  }
  const level = game.maps[game.round];
  const running = game.phase === "run";
  const runner = pointOnPath(level.path, running ? game.time / RUN_SECONDS : game.phase === "review" ? 1 : 0);
  const seenBy = running ? level.sentries.filter((s) => canSee(s, runner, level.walls, game.smokes)) : [];
  if (seenBy.length > game.seen) {
    shake();
    sound.spotted();
  }
  game.seen = seenBy.length;

  const now = clock();
  drawScene({
    // Hidden on the title and while paused too, or waiting there would give free time to memorise them.
    sentries: game.phase === "place" || !playing() || (game.phase === "scout" && game.paused) ? [] : level.sentries,
    running,
    seenBy,
    smokes: game.smokes.map((s, i) => ({ x: s.x, y: s.y, age: now - s.placed, label: game.phase === "review" ? `${Math.round(game.credit[i] * 100)}%` : "" })),
    runner,
    health: !playing() ? null : healthNow(),
    hints: game.phase === "review" ? level.best : [],
    aim: game.phase === "place" ? aim : null,
  });

  const left = Math.max(0, Math.ceil(phaseSeconds() - game.time));
  const smokes = SMOKES - game.smokes.length;
  setText(ui.prompt, !playing() ? ""
    : game.phase === "scout" ? `Memorise the sentries: ${left}`
    : game.phase === "place" ? `Place ${smokes} smoke${smokes === 1 ? "" : "s"}: ${left}`
    : game.phase === "review" ? `You blocked ${Math.round(game.share * 100)}%. Gold is best`
    : `${Math.round(game.share * 100)}% blocked, +${game.gained}`);
  const hurry = !game.paused && (game.phase === "scout" || game.phase === "place") && left <= 3;
  ui.prompt.classList.toggle("hurry", hurry);
  if (hurry && game.ticked !== left) {
    game.ticked = left;
    sound.tick();
  }
  setText(ui.round, playing() ? `Round ${game.round + 1} of ${ROUNDS}` : "");
  setText(ui.score, playing() ? String(game.score) : "");
}

let last = performance.now();
function frame(now: number) {
  const ms = Math.max(0, now - last);
  last = now;
  const seconds = Math.min(0.1, ms / 1000); // a hidden tab never skips ahead
  if (game.paused) {
    game.pausedFor += seconds;
    if (game.pausedFor >= PAUSE_LIMIT) {
      game = newGame();
      drawPause();
      enter("title");
    }
  } else {
    game.time += seconds;
    moveAim(seconds);
  }
  if (game.time >= phaseSeconds()) nextPhase();
  draw();
  if (playing() && game.phase !== "result") recordFrame(ms);
  requestAnimationFrame(frame);
}
enter("title");
requestAnimationFrame((now) => {
  frame(now);
  setTimeout(prepare); // straight after the first paint, before anyone can press Play
});

// After the first visit the game loads from the device, so it also works without Wi-Fi.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  addEventListener("load", () => { navigator.serviceWorker.register("./sw.js").catch(() => { /* the game works without it */ }); });
}
