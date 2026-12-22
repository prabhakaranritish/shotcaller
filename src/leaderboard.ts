export type Entry = { name: string; score: number };

const KEY = "shotcaller-scores";
const SIZE = 10;
// Older browsers lack this. The game still works there, just without live second-screen updates.
const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(KEY);
/** Drops anything that isn't a proper score, so damaged storage can't break the game. */
export function clean(saved: unknown): Entry[] {
  if (!Array.isArray(saved)) return [];
  return saved
    .filter((e): e is Entry => typeof e?.name === "string" && Number.isFinite(e?.score))
    .sort((a, b) => b.score - a.score)
    .slice(0, SIZE);
}

let memory: Entry[] = []; // used if browser storage is unavailable

export function top(): Entry[] {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === null) return memory;
    return clean(JSON.parse(stored));
  } catch {
    return memory;
  }
}

function save(entries: Entry[]) {
  memory = entries;
  try { localStorage.setItem(KEY, JSON.stringify(entries)); } catch { /* keep the copy in memory */ }
  channel?.postMessage(entries);
}

/** Saves a score and returns its rank, or null if it missed the board. */
export function add(entry: Entry): number | null {
  const entries = [...top(), entry].sort((a, b) => b.score - a.score).slice(0, SIZE);
  save(entries);
  const rank = entries.indexOf(entry);
  return rank === -1 ? null : rank + 1;
}

export const clear = () => save([]);
export const onChange = (listener: (entries: Entry[]) => void) => {
  if (channel) channel.onmessage = (event: MessageEvent<Entry[]>) => listener(event.data);
};

// Random callsigns mean no typing and no personal data at the booth.
const first = ["Amber", "Cobalt", "Silent", "Lucky", "Rapid", "Velvet", "Solar", "Iron"];
const second = ["Fox", "Heron", "Comet", "Otter", "Lynx", "Raven", "Tiger", "Moth"];
const pick = (words: string[]) => words[Math.floor(Math.random() * words.length)];
export const callsign = () => `${pick(first)} ${pick(second)} ${Math.floor(10 + Math.random() * 90)}`;
