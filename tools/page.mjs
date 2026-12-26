// Writes index.html: the studio, and under it the same About text for readers and search engines.
import fs from 'node:fs';
import { ABOUT, HOWTO } from '../src/studio/abouttext.js';
import { EDITION as E } from '../src/studio/edition.js';
const x = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const body = ABOUT.map(([t, L]) => `<h2>${x(t)}</h2>\n` + L.map(p => Array.isArray(p) ? '<ul>' + p.map(i => `<li>${x(i)}</li>`).join('') + '</ul>' : `<p>${x(p)}</p>`).join('\n')).join('\n');
const how = '<h2>How to build your game online</h2>\n<ol>' + HOWTO.start[2].map(([t]) => `<li>${x(t)}</li>`).join('') + '</ol>';
const ld = { '@context': 'https://schema.org', '@type': 'WebApplication', name: E.name, description: E.description, applicationCategory: 'DeveloperApplication', operatingSystem: 'Any, in a web browser', browserRequirements: 'Needs JavaScript and WebGL 2', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } };
export const section = `<section class="gs-about" aria-label="About ${E.name}">\n${body}\n${how}\n${E.more ? `<p><a href="${E.more[1]}">${x(E.more[0])}</a></p>\n` : ''}</section>`;
fs.writeFileSync('index.html', `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${x(E.title)}</title>
<meta name="description" content="${x(E.description)}"><meta property="og:title" content="${x(E.title)}"><meta property="og:description" content="${x(E.description)}"><meta property="og:type" content="website">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='1.5' y='1.5' width='29' height='29' rx='8' fill='%23ff9d2e'/%3E%3Cpath d='M9 21.5V10.500l7 4v-4l8 5.500-8 5.500v-4z' fill='%231a1206'/%3E%3C/svg%3E">
<style>html,body{margin:0;background:#15171b;color:#eef0f3}html:has([data-theme=light]) body{background:#e9ebef;color:#1a1e24}.gs-about{max-width:760px;margin:0 auto;padding:36px 24px 72px;font:16px/1.65 "Avenir Next","Segoe UI",system-ui,sans-serif}.gs-about h2{font-size:22px;line-height:1.3;margin:32px 0 8px}.gs-about p{margin:0 0 12px}.gs-about ul,.gs-about ol{margin:0 0 12px;padding-left:22px}.gs-about a{color:#5cb1ff}html:has([data-theme=light]) .gs-about a{color:#1c6fc7}</style>
<script type="application/ld+json">${JSON.stringify(ld)}</script></head>
<body><div data-game-studio style="min-height:calc(100dvh - 96px)"></div>
<noscript><p style="padding:24px">Game Studio needs JavaScript. Please turn it on to build your game.</p></noscript>
${section}
<script type="module" src="dist/studio.js"></script></body></html>
`);
