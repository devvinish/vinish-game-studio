// The games on the first page. Each file exports make(), which returns a whole project. Add yours here and in src/studio/home.js.
import * as empty from './empty.js'; import * as empty2d from './empty2d.js'; import * as steps from './steps.js'; import * as toyrace from './toyrace.js'; import * as hills from './hills.js'; import * as bricks from './bricks.js';
export const MAKERS = Object.fromEntries(Object.entries({ empty, empty2d, steps, toyrace, hills, bricks }).map(([k, m]) => [k, m.make]));
