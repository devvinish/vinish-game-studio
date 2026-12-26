# Licences in this repository

| What | Where | Licence |
| --- | --- | --- |
| The studio (the editor, the build tools and everything not named below) | all other files | [AGPL-3.0-or-later](LICENSE) |
| The game engine | `src/engine/` | [MIT](src/engine/LICENSE) |
| The example games and their helpers | `src/templates/` | [MIT](src/engine/LICENSE) |
| The starter pack: models, sounds, sprites and tiles | made by `tools/starter.mjs` into `library/*/starter/` | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |

## What this means for you

- **Games you make are yours.** A download contains your project, the engine (MIT) and the files you chose. You may share it, sell it and keep its source closed. Leave the MIT notice in place: the studio puts it into every download as `LICENSES.txt`.
- **If you change the studio and let other people use it**, on a website or as a download, you have to offer them the source code of your version. That is what the AGPL asks for.
- **Files that you add to the library keep their own licence.** Write it into the `pack.json` of the pack and the studio adds the credit to your games. See [docs/LIBRARY.md](docs/LIBRARY.md).

The libraries that the studio uses are listed in [THIRD-PARTY.md](THIRD-PARTY.md).
