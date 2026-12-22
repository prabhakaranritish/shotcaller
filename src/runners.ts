// Original artwork. Each character is two shapes on a 24 x 24 grid: a coloured body and dark details.
// Red and gold are left out, because they already mean "sentry" and "best spot".
export type Runner = { id: string; name: string; color: string; body: string; detail: string };

const eye = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`;

export const runners: Runner[] = [
  { id: "ball", name: "Ball", color: "#4de3c1", body: eye(12, 12, 11), detail: "M5 11a7 7 0 0 1 7-7v2.4A4.6 4.6 0 0 0 7.4 11z" },
  { id: "ghost", name: "Ghost", color: "#c9b6ff", body: "M12 1a9 9 0 0 0-9 9v13l3-2.5 3 2.5 3-2.5 3 2.5 3-2.5 3 2.5V10a9 9 0 0 0-9-9z", detail: eye(8.6, 10, 2) + eye(15.4, 10, 2) },
  { id: "robot", name: "Robot", color: "#6ec8ff", body: "M11 1h2v4h5a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3h5z", detail: "M6.5 9.5h4v4h-4zM13.5 9.5h4v4h-4zM8 16.5h8v2.2H8z" },
  { id: "cat", name: "Cat", color: "#ff9ee0", body: "M3 2l5 4.2a11 11 0 0 1 8 0L21 2v11a9 9 0 0 1-18 0z", detail: eye(8.4, 12, 1.8) + eye(15.6, 12, 1.8) + "M10.3 15.8h3.4L12 18z" },
  { id: "star", name: "Star", color: "#b8f06a", body: "M12 1l3.3 7.2 7.7.9-5.7 5.3 1.5 7.6L12 18.2 5.2 22l1.5-7.6L1 9.1l7.7-.9z", detail: eye(9.7, 12, 1.4) + eye(14.3, 12, 1.4) },
  { id: "rocket", name: "Rocket", color: "#f2f5fa", body: "M12 1c4 3 5.5 7 5.5 11v2l3.5 4v3l-5.5-2h-7L3 21v-3l3.5-4v-2C6.5 8 8 4 12 1z", detail: eye(12, 9.5, 2.6) },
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
