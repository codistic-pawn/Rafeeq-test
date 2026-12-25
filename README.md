# CROWNFALL — The Last Province

A compact, turn-based kingdom strategy game built for the browser.

## Play

Open the GitHub Pages site once Pages deployment is enabled for this repository.

## How to play

- Select one of your units, then choose a highlighted tile to move.
- Move beside neutral landmarks and claim them, or use the Claim command from an adjacent tile.
- Villages generate coin, iron deposits generate iron, and shrines grant renown.
- Select a tile in your domain to build farms, mines, markets, or watchtowers.
- Select your keep to recruit militia, rangers, and knights.
- Units can attack adjacent rival troops. Hills help defenders.
- End your turn to collect income and let the rival council act.

## Victory

Capture the Ashen Keep at (7, 7), or claim five non-capital landmarks. If the rival captures your Sunward Keep at (1, 1), the campaign is lost.

## Project structure

- `index.html` — game shell and interface
- `styles.css` — responsive visual design
- `js/game.js` — map generation, turn system, economy, combat, rival AI, and rendering
- `.github/workflows/pages.yml` — GitHub Pages deployment

No backend or external game service is required.