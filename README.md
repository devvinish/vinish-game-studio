<div align="center">

<img src="docs/images/logo.svg" width="88" alt="">

# Game Studio

**Build your own 3D and 2D games in the browser. No code needed.**

[![CI](https://github.com/devvinish/vinish-game-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/devvinish/vinish-game-studio/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/devvinish/vinish-game-studio?color=ff9d2e)](https://github.com/devvinish/vinish-game-studio/releases)
[![Studio: AGPL-3.0](https://img.shields.io/badge/studio-AGPL--3.0-3b8fe8)](LICENSE)
[![Engine: MIT](https://img.shields.io/badge/engine-MIT-5fd394)](src/engine/LICENSE)

**[Open the studio on vinish.dev](https://vinish.dev/game-studio)** (free, no account)

[Quick start](#quick-start) · [What you can make](#what-you-can-make) · [Your own library](docs/LIBRARY.md) · [How it is built](docs/ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md)

<img src="docs/images/editor.webp" alt="The studio with a race track open: the list of things on the left, the level in the middle and the settings on the right">

</div>

Game Studio is a level editor, a game engine and a one-click exporter in one web page. Place things in a level, give them behaviours such as *drive*, *chase* or *open*, press **Play**, and download a finished game with its source code. Everything stays on your computer: no account, no server, no tracking.

You can use it right away at [vinish.dev/game-studio](https://vinish.dev/game-studio). That page runs the same studio with the free vinish.dev library of 3D models and sounds. This repository has the studio's code and a small starter library, and you add your own files to it.

## Quick start

You need [Node.js](https://nodejs.org) 20.11 or newer.

```bash
git clone https://github.com/devvinish/vinish-game-studio.git
cd vinish-game-studio
npm install
npm start
```

Open <http://localhost:8800>, pick a blank game or an example, and press **Play**.

## What you can make

| | |
| --- | --- |
| <img src="docs/images/toyrace.webp" alt="A race with toy cars"><br>**Toy Race.** Rivals, drifting, boost and laps | <img src="docs/images/steps.webp" alt="A robot runs over floating islands"><br>**Sky Steps.** A 3D platformer |
| <img src="docs/images/hills.webp" alt="A pixel robot between grass, water and a slime"><br>**Pixel Hills.** 2D with tiles and sprites | <img src="docs/images/bricks.webp" alt="Rows of coloured bricks and a bat"><br>**Brick Pop.** Made only from drawn shapes |

These four examples are included, and each one can be changed in every part. Shooters, puzzles, tower defence and adventures seen from above can be made with the same behaviours.

## Features

**Levels**
- 3D and 2D, mixed in one game, as many levels as you like
- Shape and paint the ground, draw roads, plant trees, add water, weather, fog and time of day
- Pick a thing and it follows the mouse until you click where it should stand
- Tile maps with smart brushes, layers and moving backgrounds
- Nine kinds of camera for 3D, four for 2D

**Making things happen**
- More than 60 behaviours: heroes, cars, enemies, guns, doors, pickups, platforms, towers, waves and more
- Rules without code: *when* something happens, *if* something is true, *do* something
- JavaScript for everything else, with a list of commands next to the editor

**A complete game**
- Score panels, start menu, level choice, settings and end screens with one shared look
- Keyboard, mouse, gamepad and touch controls
- Real physics, sound, music made by code, best results and saved games

**Easy to use**
- Search any setting: it tells you what it does and takes you there
- A progress bar on everything that is still loading
- Dark and light colours, undo for everything, projects save by themselves

<img src="docs/images/find.webp" alt="The settings search with the word enemy typed in">

**Downloads**

| Choose | You get |
| --- | --- |
| Game for the web | A zip for your website or a game portal |
| One file | A single HTML page that opens with a double click |
| Full source code | The project, the readable engine and all files |

Downloaded games work offline and load nothing from other servers.

## Models and sounds

A small **starter pack** is included: 11 models, 5 sprites, 2 tile sets and 19 sounds, all made by code and free for any use (CC0). There is no large library in this repository. Bring your own:

- **One file:** in the studio choose **Add › My own file** (GLB, PNG, JPG, WebP, MP3, OGG, WAV).
- **A whole pack:** put it into `library/` and run `npm run library`. [docs/LIBRARY.md](docs/LIBRARY.md) shows the folders and formats.

## Commands

| Command | What it does |
| --- | --- |
| `npm start` | Builds everything and starts the studio on port 8800 (`PORT=9000 npm start` for another) |
| `npm run build` | Builds into `dist/` |
| `npm run library` | Reads the `library/` folder again |
| `npm run serve` | Starts the server without building |
| `npm test` | Checks the build, the library and the example games |

## Browsers

Made for a computer with a mouse and a keyboard, in a current browser with WebGL 2. It is tested in Chrome. Firefox and Safari should work, but have not been tested yet: reports are welcome. The games you make also have touch controls for phones.

## Licence

- **The studio:** [AGPL-3.0-or-later](LICENSE)
- **The engine and the example games:** [MIT](src/engine/LICENSE)
- **The starter pack:** CC0

Games that you make are yours. Share them, sell them, keep their code closed: the MIT engine allows it. [LICENSES.md](LICENSES.md) explains it in plain words, and [THIRD-PARTY.md](THIRD-PARTY.md) lists the libraries, first of all [three.js](https://threejs.org) and [Rapier](https://rapier.rs).

## Contributing

Bugs, ideas and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) tells you how to start.
