// Ready-made things: a look plus behaviours that already work together. Everything in them can be changed afterwards.
// They use the starter pack and plain shapes. Point "asset" at your own library files to offer your own.
const m = (asset, o = {}) => ({ type: 'model', asset: 'm:starter/' + asset, ...o }), s = (shape, scale, o = {}) => ({ type: 'shape', shape, scale, color: '#c8ccd2', look: 'plain', ...o }), b = (type, o = {}) => ({ type, ...o }), paint = (from, color) => ({ mats: { ['Paint_' + from]: { color } } });
export const PRESETS = {
  Players: [
    ['Racing car', m('car', { tags: ['player'], behaviours: [b('car')] })],
    ['Robot on foot', m('robot', { tags: ['player'], behaviours: [b('character'), b('health')] })],
    ['Robot that shoots', m('robot', { tags: ['player'], behaviours: [b('character', { face: 'aim' }), b('health'), b('gun')] })],
    ['Robot that punches', m('robot', { tags: ['player'], behaviours: [b('character'), b('health'), b('melee')] })],
    ['Endless runner', m('robot', { tags: ['player'], behaviours: [b('runner')] })],
    ['Space ship', s('cone', [1.4, 2.6, .7], { color: '#4cb3ff', look: 'metal', tags: ['player'], behaviours: [b('ship'), b('health'), b('gun')] })],
  ],
  'Enemies and rivals': [
    ['Slime', m('slime', { tags: ['enemy'], behaviours: [b('enemy', { move: 'patrol', speed: 2, style: 'hop' }), b('health', { hp: 20, score: 10 })] })],
    ['Angry robot', m('robot', { tags: ['enemy'], ...paint('ff8a2b', '#d9304f'), behaviours: [b('enemy', { speed: 2.8 }), b('health', { hp: 60, score: 10 })] })],
    ['Shooting robot', m('robot', { tags: ['enemy'], ...paint('ff8a2b', '#7a3fe0'), behaviours: [b('enemy', { attack: 'shoot', range: 14, speed: 3 }), b('health', { hp: 80, score: 25 })] })],
    ['Rival car', m('car', { tags: ['rival'], ...paint('e8452c', '#2f6fe0'), behaviours: [b('racer')] })],
    ['Wave sender', { type: 'spawn', behaviours: [b('spawner')] }],
  ],
  'Things to collect': [
    ['Gold coin', m('coin', { phys: 'none', behaviours: [b('pickup'), b('spin', { y: 120 })] })],
    ['Crystal', s('gem', [.6, .8, .6], { color: '#b06bff', glow: .5, phys: 'none', behaviours: [b('pickup', { amount: 10, look: 'burst:magic' }), b('bob', { height: .2 })] })],
    ['Heart', s('heart', [.8, .8, .8], { color: '#ff4d6d', glow: .3, phys: 'none', behaviours: [b('pickup', { gives: 'health', amount: 25, look: 'burst:heal' }), b('bob', { height: .2 })] })],
    ['Boost cell', s('star', [.9, .9, .9], { color: '#26e0ff', glow: .8, phys: 'none', behaviours: [b('pickup', { gives: 'boost', amount: 30, again: 8 }), b('spin')] })],
  ],
  'Doors, pads and traps': [
    ['Sliding door', s('box', [3, 3, .4], { color: '#7f8fa6', look: 'metal', behaviours: [b('door')] })],
    ['Moving platform', s('round', [4, .5, 4], { color: '#e0a94f', look: 'planks', behaviours: [b('mover')] })],
    ['Falling platform', s('round', [3, .4, 3], { color: '#c97b4a', look: 'planks', behaviours: [b('falling')] })],
    ['Jump pad', s('cylinder', [1.8, .3, 1.8], { color: '#ff5d8f', glow: .4, behaviours: [b('jumpPad')] })],
    ['Speed strip', s('plane', [3.4, 1, 6], { color: '#26e0ff', glow: .9, look: 'chevron', phys: 'none', behaviours: [b('booster')] })],
    ['Spikes', m('spikes', { behaviours: [b('hazard')] })],
    ['Swinging ball', s('sphere', [1.4, 1.4, 1.4], { color: '#39404f', look: 'metal', phys: 'none', behaviours: [b('hazard'), b('mover', { z: 0, x: 5 })] })],
    ['Teleport pad', s('disc', [2, .2, 2], { color: '#6ee7ff', glow: .8, phys: 'none', behaviours: [b('teleport')] })],
    ['Exploding barrel', s('cylinder', [.9, 1.2, .9], { color: '#e0452c', look: 'metal', behaviours: [b('explode')] })],
    ['Breakable crate', m('crate', { behaviours: [b('breakable')] })],
  ],
  'Goals and helpers': [
    ['Checkpoint flag', m('flag', { phys: 'none', behaviours: [b('checkpoint')] })],
    ['Goal ring', s('ring', [3, 3, 3], { color: '#ffd23f', glow: .8, phys: 'none', behaviours: [b('finish')] })],
    ['Robot to talk to', m('robot', { ...paint('ff8a2b', '#2fae66'), behaviours: [b('talk', { lines: 'Robot: Hello! Can you find all the coins?' })] })],
    ['Floor switch', s('cylinder', [1.6, .15, 1.6], { color: '#ffd23f', phys: 'none', behaviours: [b('switch')] })],
  ],
};
export const PLAIN = [['Light', 'light', { type: 'light', light: 'point', color: '#ffd9a0', power: 30, range: 14, pos: [0, 3, 0] }], ['Spotlight', 'light', { type: 'light', light: 'spot', color: '#fff2dc', power: 60, range: 24, angle: 35, pos: [0, 6, 0] }], ['Words in the world', 'text', { type: 'text', text: 'Hello', color: '#ffffff', scale: [1, 1, 1] }], ['Zone (for rules)', 'zone', { type: 'zone', scale: [4, 3, 4] }], ['Sound in a place', 'sound', { type: 'sound', asset: '', near: true, vol: .6 }], ['Place marker', 'flag', { type: 'spawn' }]];
