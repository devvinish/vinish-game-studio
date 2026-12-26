# How it is built

```text
src/engine/      the game engine: plays a project. Used by the editor, by Play and by every download
src/studio/      the editor
src/templates/   the games on the first page, written as plain data
library/         models, sounds, pictures (see LIBRARY.md)
tools/           library.mjs, starter.mjs, page.mjs
build.mjs        bundles everything into dist/ with esbuild
serve.mjs        a small server for your own computer
```

## The project

A game is one JSON object. It has `settings`, `vars` (numbers and words), `hud` (score panels), `rules`, `scripts` and `scenes` (the levels). A level has `objects`, `world`, `camera`, `goal`, `rules` and more. A thing in a level looks like this:

```json
{
  "id": "o12", "type": "model", "name": "Coin", "asset": "m:starter/coin",
  "pos": [4, 1, 0], "rot": [0, 0, 0], "scale": [1, 1, 1],
  "behaviours": [{ "type": "pickup", "gives": "score", "amount": 10 }]
}
```

Files are named by short keys: `m:` model, `s:` sound, `a:` sprite, `t:` tiles, `p:` picture, `v:` effect, `u:` interface piece, and `i:` for files that the user brought in. `src/engine/files.js` turns a key into a path.

## One engine, three places

- **Editor view:** `src/studio/view.js` builds the level with the engine's own code, so it looks like the game.
- **Play:** the engine runs in a sandboxed frame. It cannot reach the network or the editor. Files are handed over by message (`src/studio/play.js`).
- **Download:** `src/studio/exporter.js` packs the engine, the project and only the files the game needs.

## Adding a behaviour

Behaviours live in `src/engine/` in `actors.js`, `car.js`, `things.js`, `two.js` and `extra.js`. Each is an object with a `label`, a `tip`, a `group`, `params` that become the settings in the editor, and a function that starts it. Copy a small one, such as `spin`, and change it. It shows up in the Add a behaviour menu and in the settings search by itself.

## Changing the file format

`tidy()` in `src/studio/exporter.js` brings older projects up to date when they are opened. Old projects must keep working.

## Putting the studio on a website

Copy `index.html`, `dist/`, `library/` and `covers/` to any web server. There is no server code. If your changed version is open to others, the AGPL asks you to offer its source code.
