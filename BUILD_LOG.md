# Build log

## 22 Dec
- Built: the starter game, then faster drawing, phone and touch layouts, offline support, three more maps, best-spot hints, sounds and tips. Claude Code wrote this session's code
- JetBrains tool used, and what for: _none this session. Fill this in once you've worked on it in WebStorm_
- What went wrong, and how it was fixed:
  - The game froze for about 0.3 seconds when you pressed Play. Starting the browser's audio was the cause, so it now starts on the title screen
  - The title screen faintly showed the first map's sentries, giving free time to memorise them. They're now hidden
  - A few slow frames made the picture blurry for the rest of the visit. Sharpness now follows the typical frame, not the average
  - Text in the bottom bar was cut off on upright phones. It now has its own row
  - Games where nobody played put a 0 on the leaderboard. Those are no longer saved
- Added later: a pause button, a health bar, six characters to choose from, and a rules screen. Claude Code wrote these too
- Added overnight (Claude Code): keyboard controls, a per-round breakdown, a top score message, new scores lighting up on the second screen, and F for full screen
- Fixed overnight (Claude Code):
  - Switching app left the sentries on show when you came back. It now pauses
  - One damaged leaderboard entry would have frozen the game at the end of a match. Bad entries are now ignored
  - Returning players got the old version until they reloaded. They now get the newest one, or the saved copy if the network is off or slow
- Tested: Chromium and WebKit (Safari's engine), at five screen sizes, with processors slowed 6 and 20 times, offline, and with a sped-up soak test
- Not tested yet: real phones, a real two-monitor setup, or a real two-hour run

## 23 Dec
- Built (Claude Code): mirrored maps, a gentler first round, a score for each smoke, sentries that close their eye when blocked, and a daily challenge with sharing
- What went wrong, and how it was fixed: "Play again" wrapped onto two lines and was cut off on the smallest phone once a second button sat beside it. The buttons are now narrower there
- Tested: 74 automated tests, and full games on desktop, phone and Safari-engine screens
- Built later (Claude Code): 24 levels in four worlds with stars, walking sentries, vents and six characters to unlock. A script (`tools/make-levels.mjs`) invented the layouts, solved them and kept the balanced ones
- What went wrong, and how it was fixed: two generated levels had a smoke that did almost nothing, so they were replaced and the script now rejects those. The level list and star labels didn't fit the smallest phones, so they were made smaller
- Tested: 198 automated tests, all 24 levels played to three stars, eight screen sizes, offline, and 120 random games in a row

## (date) - my WebStorm session
- Built:
- JetBrains tool used, and what for:
- Prompt or feature that helped:
- What went wrong, and how I fixed it:
- Screenshot:
