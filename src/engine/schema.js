// Short ways to describe a setting. The studio builds its panels from these, the engine reads the defaults.
export const num = (l, d, min = 0, max = 100, step = 1, tip) => ({ t: 'num', l, d, min, max, step, tip });
export const yes = (l, d = false, tip) => ({ t: 'bool', l, d, tip });
export const pick = (l, d, o, tip) => ({ t: 'pick', l, d, o, tip });
export const text = (l, d = '', tip) => ({ t: 'text', l, d, tip });
export const area = (l, d = '', tip) => ({ t: 'area', l, d, tip });
export const color = (l, d) => ({ t: 'color', l, d });
export const snd = (l, d = '') => ({ t: 'sound', l, d });
export const fx = (l, d = '') => ({ t: 'fx', l, d });
export const pic = (l, d = '') => ({ t: 'pic', l, d });
export const model = (l, d = '') => ({ t: 'model', l, d });
export const stamp = (l, d = '', many = false) => ({ t: 'stamp', l, d, many });
export const road = (l, d = '') => ({ t: 'road', l, d });
export const varn = (l, d = '') => ({ t: 'var', l, d });
export const thing = (l, d = '') => ({ t: 'thing', l, d });
