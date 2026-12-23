// Original artwork. Each character is two shapes on a 24 x 24 grid: a coloured body and dark details.
// Those with "stars" open up once you have earned that many in the levels. Red and gold are left out, because they already mean "sentry" and "best spot".
export type Runner = { id: string; name: string; color: string; body: string; detail: string; stars?: number };

const eye = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`;

export const runners: Runner[] = [
  { id: "ball", name: "Ball", color: "#4de3c1", body: eye(12, 12, 11), detail: "M5 11a7 7 0 0 1 7-7v2.4A4.6 4.6 0 0 0 7.4 11z" },
  { id: "ghost", name: "Ghost", color: "#c9b6ff", body: "M12 1a9 9 0 0 0-9 9v13l3-2.5 3 2.5 3-2.5 3 2.5 3-2.5 3 2.5V10a9 9 0 0 0-9-9z", detail: eye(8.6, 10, 2) + eye(15.4, 10, 2) },
  { id: "robot", name: "Robot", color: "#6ec8ff", body: "M11 1h2v4h5a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3h5z", detail: "M6.5 9.5h4v4h-4zM13.5 9.5h4v4h-4zM8 16.5h8v2.2H8z" },
  { id: "cat", name: "Cat", color: "#ff9ee0", body: "M3 2l5 4.2a11 11 0 0 1 8 0L21 2v11a9 9 0 0 1-18 0z", detail: eye(8.4, 12, 1.8) + eye(15.6, 12, 1.8) + "M10.3 15.8h3.4L12 18z" },
  { id: "star", name: "Star", color: "#b8f06a", body: "M12 1l3.3 7.2 7.7.9-5.7 5.3 1.5 7.6L12 18.2 5.2 22l1.5-7.6L1 9.1l7.7-.9z", detail: eye(9.7, 12, 1.4) + eye(14.3, 12, 1.4) },
  { id: "rocket", name: "Rocket", color: "#f2f5fa", body: "M12 1c4 3 5.5 7 5.5 11v2l3.5 4v3l-5.5-2h-7L3 21v-3l3.5-4v-2C6.5 8 8 4 12 1z", detail: eye(12, 9.5, 2.6) },
  { id: "alien", name: "Alien", color: "#7cf29a", stars: 5, body: "M12 1c6 0 10 4 10 9.5C22 17 16 23 12 23S2 17 2 10.5C2 5 6 1 12 1z", detail: "M5 10c3 0 5 2 5.5 5C7 15 5 13 5 10zM19 10c-3 0-5 2-5.5 5C17 15 19 13 19 10z" },
  { id: "fish", name: "Fish", color: "#5fb8ff", stars: 12, body: "M1 12C4 6 9 4 13 5c3 .8 5 3 6.5 5.5L23 7v10l-3.5-3.5C18 16 16 18.2 13 19 9 20 4 18 1 12z", detail: eye(7, 10.5, 1.7) },
  { id: "panda", name: "Panda", color: "#f2f5fa", stars: 20, body: eye(4.5, 5, 3.5) + eye(19.5, 5, 3.5) + eye(12, 13, 10), detail: eye(8, 12, 2.6) + eye(16, 12, 2.6) + "M10.3 16.5h3.4L12 18.6z" },
  { id: "flower", name: "Flower", color: "#8fa8ff", stars: 32, body: eye(12, 5.2, 4.2) + eye(18, 8.6, 4.2) + eye(18, 15.4, 4.2) + eye(12, 18.8, 4.2) + eye(6, 15.4, 4.2) + eye(6, 8.6, 4.2) + eye(12, 12, 5), detail: eye(12, 12, 3.2) },
  { id: "ufo", name: "UFO", color: "#c2cde0", stars: 46, body: "M12 3c4 0 7 3 7 7 3 .8 4.5 2 4.5 3.5C23.5 17 18 19 12 19S.5 17 .5 13.5C.5 12 2 10.8 5 10c0-4 3-7 7-7z", detail: eye(6, 14, 1.4) + eye(12, 15.3, 1.4) + eye(18, 14, 1.4) },
  { id: "donut", name: "Donut", color: "#ffb38a", stars: 60, body: eye(12, 12, 11), detail: eye(12, 12, 3.8) + "M5 7l2-1.5.8 1-2 1.5zM16 5l2 1.3-.7 1-2-1.3zM18 15l1.2-2 1 .6-1.2 2zM6 17l1.8 1.5-.8 1L5.2 18z" },
];

const KEY = "shotcaller-runner";

export function savedRunner(): Runner {
  let id: string | null = null;
  try { id = localStorage.getItem(KEY); } catch { /* storage is unavailable, so use the first one */ }
  return runners.find((r) => r.id === id) ?? runners[0];
}

export function saveRunner(runner: Runner) {
  try { localStorage.setItem(KEY, runner.id); } catch { /* the choice lasts until the page closes */ }
}
