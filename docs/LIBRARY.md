# Your own library

Everything the **Library** panel shows comes from the `library/` folder. Put files in, run one command, reload the page:

```bash
npm run library
```

`npm start` and `npm run build` do this too. The command looks through the folders, writes `library/catalog.json` and tells you about files it cannot use.

> For one or two files you do not need this. In the studio choose **Add › My own file**. That file is kept in your browser and inside the project file.

## Folders

Each kind of file has a folder, and inside it every pack has a folder of its own:

```text
library/
  models/my-castle/tower.glb
                   tower.webp        a small picture of it (you may leave it out)
                   pack.json         name, licence and credit of the pack
  sounds/my-sounds/laugh.ogg
  sprites/my-heroes/knight.png       a sheet of frames
                    knight.json      where each frame is
  tiles/my-tiles/cave.png
                 tiles.json
  effects/my-effects/fire.png
                     fire.json
  pictures/my-skies/hills.webp
  interface/my-buttons/star.svg
```

Use only letters, numbers, `-` and `_` in the names of folders and files.

| Folder | Files | Notes |
| --- | --- | --- |
| `models` | `.glb` | Y is up, one unit is one metre, the front looks towards +Z. Draco and Meshopt are not supported. A `.webp`, `.jpg` or `.png` with the same name is the preview. Without one the studio draws it. |
| `sounds` | `.mp3` `.ogg` `.wav` `.m4a` | |
| `sprites` | `.png` and `.json` | See below |
| `tiles` | `.png` and one `tiles.json` for the pack | See below |
| `effects` | `.png` and `.json` | See below |
| `pictures` | `.png` `.webp` `.jpg` `.svg` | Backgrounds and single pictures |
| `interface` | `.svg` | Pictures for score panels |

## pack.json

```json
{
  "name": "My castle",
  "group": "Buildings",
  "licence": "CC BY 4.0",
  "credit": "Castle models by Jane Example, https://example.com",
  "names": { "tower": "Tall tower" }
}
```

When a game uses something from the pack, the licence and the credit go to the Credits screen of the game and into `CREDITS.txt` of the download. **Please fill them in**, and use only files that you are allowed to share.

## Sprites

A sheet of frames and a JSON file. Many sprite tools can write this format.

```json
{
  "frames": {
    "idle-0": { "frame": { "x": 0, "y": 0, "w": 20, "h": 24 } },
    "run-0": { "frame": { "x": 20, "y": 0, "w": 20, "h": 24 } },
    "run-1": { "frame": { "x": 40, "y": 0, "w": 20, "h": 24 } }
  },
  "animations": { "idle": ["idle-0"], "run": ["run-0", "run-1"] },
  "meta": {
    "image": "knight.png",
    "size": { "w": 60, "h": 24 },
    "studio": { "pixelArt": true, "pivot": { "x": 0.5, "y": 1 }, "fps": { "run": 12 }, "loop": { "idle": true } }
  }
}
```

The behaviours play these animations by themselves when they are there: `idle`, `walk`, `run`, `jump`, `fall`, `attack`, `hurt`, `die`. The `studio` part may be left out.

## Tiles

One `tiles.json` describes every sheet of the pack:

```json
{
  "tileSize": 16,
  "pixelArt": true,
  "sheets": {
    "cave": { "columns": 8, "tiles": { "stone": 0, "stone-top": 1, "ladder": 2, "spikes": 3 } }
  }
}
```

The number is the place in the sheet, counted from the top left, row by row. In the studio you can choose what each tile does: solid, solid from above, ladder, water, or only a picture. `library/tiles/starter/tiles.json` is a complete example with smart edges.

## Effects

A sheet of equal pictures that is played like a short film:

```json
{ "columns": 8, "rows": 4, "frames": 32, "fps": 30, "loop": false, "blending": "add" }
```

`"add"` makes it glow. Leave `blending` out for smoke and dust.

## The starter pack

`library/*/starter/` is made by `tools/starter.mjs`, from code only, and is free for any use (CC0). `npm run starter` makes it again. You can delete it, but the example games need it.
