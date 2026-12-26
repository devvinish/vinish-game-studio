# Contributing

Thank you for helping. Bug reports, fixes, new behaviours and better words are all welcome.

## Set up

```bash
npm install
npm start
```

Open <http://localhost:8800>. After a change run `npm run build` and reload the page.

## Before you open a pull request

1. Run `npm run build` and `npm test`.
2. Try your change in a 3D level and in a 2D level.
3. If you touched the engine, press **Play** and also try one download. The editor, the player and the downloads share the same engine.
4. If you added a setting, add it to `src/studio/finderlist.js` too, so people can find it with the search.

For something big, please open an issue first, so nobody works in vain.

## Style

- Plain JavaScript modules, no framework, no TypeScript.
- Words on the screen are simple English. Say what a thing does, not how it works inside.
- No new dependency without a good reason.
- No art, sounds, names or logos that you do not have the rights to.

## Licence of your work

Work on `src/engine/` and `src/templates/` is accepted under the MIT licence. Everything else is accepted under AGPL-3.0-or-later. See [LICENSES.md](LICENSES.md).
