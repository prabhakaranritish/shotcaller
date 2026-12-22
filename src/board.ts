import { onChange, top, type Entry } from "./leaderboard";

const list = document.querySelector<HTMLOListElement>("#list")!;

let shown: Entry[] | null = null;
const key = (entry: Entry) => `${entry.name}/${entry.score}`;

function show(entries: Entry[]) {
  // Scores that were not here a moment ago light up, so the player can find theirs.
  const before = shown && new Set(shown.map(key));
  shown = entries;
  if (!entries.length) {
    const empty = document.createElement("li");
    empty.textContent = "No scores yet. Be the first!";
    list.replaceChildren(empty);
    return;
  }
  list.replaceChildren(...entries.map((entry, i) => {
    const row = document.createElement("li");
    const name = document.createElement("span");
    const score = document.createElement("span");
    name.textContent = `${i + 1}. ${entry.name}`;
    score.textContent = String(entry.score);
    row.append(name, score);
    if (before && !before.has(key(entry))) row.className = "new";
    return row;
  }));
}

show(top());
onChange(show);
