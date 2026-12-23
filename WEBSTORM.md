# Working on Shotcaller in WebStorm

The hackathon needs at least one JetBrains tool used in development. These are real changes for you to make yourself. After each one, add a few lines and a screenshot to `BUILD_LOG.md`.

## Set up

1. Install [WebStorm](https://www.jetbrains.com/webstorm/) and read its licence terms.
2. Choose **Open**, then pick this folder.
3. Use the run menu at the top right. It should list **Play the game**, **Run tests** and **Build**. If it doesn't, open `package.json` and click the green arrow beside a script.

## Task 1: Design your own character

1. Open `src/runners.ts`. Each character has a coloured `body` and a dark `detail`, drawn on a 24 x 24 grid.
2. Copy the `star` line, then give it a new `id`, `name`, `color` and shapes. You can draw the shapes in any SVG editor and paste in the path.
3. Run **Play the game** and check it on the start screen. Check that the rows still look tidy on a narrow phone. To make it an unlock, add `stars: 10`.

## Task 2: Watch the sightline code work

1. Open `src/logic.ts` and click beside the first line inside `canSee` to add a breakpoint.
2. Open `src/logic.test.ts` and click the green arrow beside "is blocked by a smoke", then choose **Debug**.
3. Step through it and look at the values. You'll be able to explain the maths if a judge asks.

## Task 3: Make your own map

1. Open `src/levels.ts`, copy a map and give it a new `name`.
2. Move the walls, sentries and path. The map is 960 wide and 540 tall.
3. Run **Run tests**. They tell you if the map is too easy or too hard, or if its `best` spots are poor. Adjust it until they pass.

## Task 4: Tune the game after watching people play

Change the phase times in `SECONDS` and `SCOUT_SECONDS` near the top of `src/main.ts`, or `SMOKE_RADIUS` in `src/logic.ts`. If you change the smoke size, run the tests again, because it affects every map and level.

## For the write-up

Only describe what you really did in WebStorm. Say that Claude wrote the starter code and much of this version, and explain what you changed.
