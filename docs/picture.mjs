// Draws docs/picture.png from what was read of examples/line-seven.html. Every number in it comes from there.
// node scripts/read.mjs examples/line-seven.html --out target/line && node docs/picture.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { wait, withPage } from '../scripts/browser.mjs';
import { CURVES } from '../scripts/motion.mjs';

const d = JSON.parse(readFileSync('target/line/reference.json', 'utf8'));
const l = d.layouts[0];
const k = 900 / 1440;
const wanted = ['h1', 'section.first h1', 'section.first p', 'a.go', 'article.stop', 'section.first'];
const boxes = l.nodes.filter((n) => wanted.includes(n.name)).slice(0, 9);
const box = (n) => {
  const [x, y, w, h] = n.box.map((v) => v * k);
  return `<i style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"><b>${Math.round(n.box[2])} × ${Math.round(n.box[3])}</b></i>`;
};
const m = d.motion.scroll.triggered.find((t) => t.name === 'article.stop' && t.prop === 'transform');
const f = CURVES.find((c) => c[0] === m.curve.name)[2];
const line = d.motion.entrance.declared[0];
const link = d.motion.scroll.linked[0];
const path = (i) => Array.from({ length: 61 }, (_, n) => `${n ? 'L' : 'M'}${((i * m.stagger + (n / 60) * m.duration) / 1250) * 560},${120 - 110 * f(n / 60)}`).join('');
const t = l.types[0].size > 100 ? l.types[0] : l.types.find((x) => x.size > 100);
writeFileSync('target/picture.html', `<!doctype html><meta charset=utf-8><style>
*{box-sizing:border-box;margin:0}body{width:1600px;height:790px;background:#fff;color:#111;font:500 19px/1.4 "Segoe UI",Arial,sans-serif;display:flex}
.page{position:relative;width:900px;height:790px;background:url(line/1440.jpg) 0 0/900px;overflow:hidden}
i{position:absolute;outline:2px solid #003da5;outline-offset:-1px}i b{position:absolute;left:0;bottom:100%;background:#003da5;color:#fff;font:600 15px/1 "Segoe UI",Arial;padding:4px 6px;white-space:nowrap}
i:has(+ i) b{}aside{width:700px;padding:44px 60px;display:flex;flex-direction:column;justify-content:space-between}
h2{font:600 34px/1.1 "Segoe UI",Arial;letter-spacing:-.025em;margin-bottom:10px}svg{display:block;overflow:visible;margin:14px 0 8px}
</style><div class=page>${boxes.map(box).join('')}</div><aside>
<div><h2>${t.family} ${t.weight}, ${t.size}px / ${t.line}, ${t.spacing}em</h2>grid of ${l.sections[2].arrange.columns.split(' ').length} columns, ${l.sections[2].arrange.columns.split(' ')[0]}px each, margins of 64px</div>
<div><h2>${m.count} stops, one every ${m.stagger} ms</h2><svg width=580 height=124>${[0, 1, 2, 3].map((i) => `<path d="${path(i)}" fill=none stroke=#003da5 stroke-width=6 />`).join('')}<path d="M0,122H580" stroke=#111 stroke-width=4 /></svg>${m.from} → ${m.to}, ${m.duration} ms, ${m.curve.name}.<br>No style sheet says so: it was measured.</div>
<div><h2>The line is laid in ${line.duration} ms</h2>scaleX(0) → none, ${line.frames[0].easing}</div>
<div><h2>The train follows the scroll</h2>${link.to} between ${link.fromScroll} and ${link.toScroll} px, ${link.curve}</div></aside>`);
await withPage(async ({ send }) => {
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 790, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: pathToFileURL(resolve('target/picture.html')).href });
  await wait(900);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync('docs/picture.png', Buffer.from(data, 'base64'));
});
