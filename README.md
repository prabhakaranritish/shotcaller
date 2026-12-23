# Shotcaller

Memorise where the sentries are, then place smokes to block their view before your runner moves. Play a quick one-minute game, or work through 24 levels.

## Play it

**[Play it online](https://shotcaller-green.vercel.app)**, or run it yourself:

```bash
npm install
npm run dev
```

Open the address it prints. Add `/board.html` in a second window of the same browser for the live leaderboard.

| Command | What it does |
|---|---|
| `npm test` | Checks the rules, the map balance and the adaptive sharpness |
| `npm run build` | Makes the finished site in `dist` |
| `npm run preview` | Runs the finished site locally |

**Booth staff:** Shift + R clears the leaderboard, and F fills the screen.

## Features

- **Levels:** 24 levels in four worlds, with up to three stars each. Passing a level opens the next one
- **Walking sentries:** some follow a dotted line while your runner moves
- **Vents:** striped areas where smoke can't be placed
- **Quick play:** three random maps, each of which can appear in four mirrored versions
- Less time to memorise each quick play round: 6, 5, then 4 seconds
- A daily challenge: the same maps for everyone that day, one try, and a result to share
- After each round, see how much each smoke blocked and where the best spots were
- Mouse, touch or keyboard (arrow keys to aim, Enter or Space to place), on wide screens and upright phones (the map turns to fit)
- Works offline after the first online visit
- A rules screen before the first round. "Play again" skips it
- Twelve characters: six from the start, and six to unlock with stars. They only change the look, so scores stay fair
- Results show how much you blocked each round, and call out a new top score
- New scores light up on the second screen
- Pause at any time with the pause button, P or Escape. Switching tab or app pauses it too. Pausing while memorising hides the sentries, to keep it fair
- A health bar that drains while a sentry can see the runner, and ends at the share you blocked
- Sounds made in code, with a mute button
- Shapes as well as colours tell things apart, and the "reduce motion" setting is respected

## How it stays smooth

- **Everything runs on the player's device.** There is no game server, so network lag can't affect play
- **Small download.** The page and its scripts total under 20 KB compressed, with no images, fonts or audio files
- **Two drawing layers.** The map is drawn once per round, and only moving things are redrawn each frame
- **Sharpness adapts.** If a device can't keep up, the game draws fewer pixels (`src/quality.ts`)
- **Fair on slow devices.** Movement follows the clock, and scoring doesn't depend on frame rate

## Adding a map

For quick play, add it to `src/levels.ts` and run `npm test`. The tests fail if a map is too easy, can't be solved, is beaten by smoking the sentries directly, or has poor `best` spots.

The 24 levels are in `src/campaign.ts`. `node tools/make-levels.mjs 2 5` invents and solves six new layouts for world 2, where 5 is any number you like. It prints them as data to paste in, and only keeps maps that reward thinking.

## Limits

Scores and stars are saved in each browser, so they don't follow you to another device.

## Credits

The starter code and much of this version were written with help from Claude.

## Licence

[MIT](LICENSE)
