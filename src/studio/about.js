// The About and How to use dialogs.
import { h, btn, icon, dialog, seg, closeMenu } from './dom.js';
import { ABOUT, HOWTO } from './abouttext.js';
import { EDITION as E } from './edition.js';
import { finder, goTo } from './finder.js';
const part = p => Array.isArray(p) ? h('ul', p.map(x => h('li', x))) : h('p', p);
export function aboutDialog(app) {
  if (app.el.querySelector('.dlgw')) return; closeMenu(); const d = dialog('About Game Studio', h('div.about', ABOUT.map(([t, L]) => h('section', h('h3', t), L.map(part))), E.more && h('p', h('a', { href: E.more[1], target: '_blank', rel: 'noopener' }, E.more[0]))), { wide: 680, foot: [btn('How to use', () => { d.close(); howDialog(app); }, { icon: 'help' }), btn('Close', () => d.close(), { kind: 'main' })] }); setTimeout(() => d.el.querySelector('footer button:last-child')?.focus({ preventScroll: true }), 20);
}
export function howDialog(app, k = 'start') {
  if (app.el.querySelector('.dlgw')) return; closeMenu(); const box = h('div.how'), show = k => { const [, goal, L] = HOWTO[k]; box.replaceChildren(h('p.goal', goal), h('ol.steps.big', L.map(([t, go]) => h('li', h('div', h('span', t), go && btn('Show me', () => { d.close(); goTo(app, go); }, { icon: 'focus', size: 14 })))))); };
  const d = dialog('How to use Game Studio', [seg(k, Object.fromEntries(Object.entries(HOWTO).map(([k, v]) => [k, v[0]])), show, 'What you want to learn'), box], { wide: 660, foot: [btn('Find a setting', () => { d.close(); finder(app); }, { icon: 'search' }), app.store.project && btn('All keys', () => { d.close(); app.help(); }, { icon: 'grid' }), btn('Close', () => d.close(), { kind: 'main' })].filter(Boolean) }); show(k);
}
