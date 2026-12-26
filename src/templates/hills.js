// Pixel Hills: a short 2D level drawn with letters. Change the picture below and the level changes.
import { b, w, project, scene } from './kit.js';
import { tiles, spr, layers, hurt, foe } from './kit2d.js';
const MAP = [
  '                                                                        o o o          ',
  '                                              o o                                    F ',
  '                                    o        ------                    ------    ######',
  '              o o                  ---                       C                 ########',
  '             -----        o o o               s             ####      s        ########',
  '      o              s                    ########   ^^   ######   ########  ##########',
  ' P   ooo     B     #########    ----    ##########################~~~##################',
  '################~~~############      #############################~~~##################',
  '################~~~############      #############################~~~##################',
];
export const make = () => {
  const O = [], put = { P: (x, y) => spr('a:starter/bot', 'Robot', x, y, { tags: ['player'], behaviours: [b('hero', { jumps: 2 }), hurt(3)] }), o: (x, y) => spr('a:starter/coin', 'Coin', x, y + .1, { tags: ['coin'], behaviours: [b('pickup')] }), s: (x, y) => spr('a:starter/slime', 'Slime', x, y, { tags: ['enemy'], behaviours: [b('enemy', { move: 'patrol', speed: 2, walk: 3, attack: 'touch', damage: 1, sight: 0 }), foe(1, 5)] }), '^': (x, y) => spr('a:starter/spikes', 'Spikes', x, y, { behaviours: [b('hazard', { damage: 1 })] }), C: (x, y) => spr('a:starter/flag', 'Checkpoint', x, y, { behaviours: [b('checkpoint')] }), F: (x, y) => spr('a:starter/flag', 'Finish', x, y, { color: '#8dffb0', behaviours: [b('finish')] }) };
  const land = tiles('starter/platformer', MAP, { smart: { '#': 'ground', '-': 'one-way', '~': 'liquid' }, plain: { B: 'crate' }, name: 'Land', put: (c, x, y) => put[c] && O.push(put[c](x, y)) });
  return project({ name: 'Pixel hills', settings: { title: 'Pixel Hills', subtitle: 'A small walk with a robot', goal: 'Reach the green flag.', steps: ['Run with A and D or the arrow keys.', 'Space jumps. Press it again in the air to jump higher.', 'Land on a slime to squash it.'], theme: { accent: '#ff8a2b', panel: '#1f2b45', font: 'round', corners: 'round' }, lives: 5 }, hud: [w('hearts', 'tl', { source: '$health', max: '3' }), w('number', 'tr', { label: 'Coins', source: 'score' })], scenes: [scene({ name: 'First hills', music: 'happy', dim: '2d', view: 'side', layers: layers(), world: { back: { color: '#6fbdf2', color2: '#e4f5ff', layers: [] }, look: {}, gravity: 40 }, camera: { type: 'two', size: 11 }, objects: [land, ...O], goal: { win: { type: 'reach' }, lose: { fallY: -4 }, text: 'Reach the green flag' } })] });
};
