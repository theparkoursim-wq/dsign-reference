// Every number of tests/fixture.html is known, so what is read can be right or wrong.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describe } from '../scripts/describe.mjs';
import { CURVES, movement, movements, parts, together, words } from '../scripts/motion.mjs';
import { read } from '../scripts/read.mjs';

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, and it is ${b}`);
const d = await read(new URL('./fixture.html', import.meta.url).href, { widths: [1440, 390] });
const [wide, small] = d.layouts;
const node = (l, name) => l.nodes.find((n) => n.name === name);

test('composition: boxes, columns and breakpoints', () => {
  assert.deepEqual(wide.sections.map((s) => s.name), ['header', 'section.hero', 'section.cards', 'section.linked', 'section.native', 'footer#late']);
  assert.deepEqual(wide.sections[1].box, [0, 64, 1440, 1100]);
  assert.deepEqual(node(wide, 'h1.keyed').box, [40, 184, 800, 211.2]);
  assert.equal(wide.sections[2].arrange.columns.split(' ').length, 3);
  assert.equal(small.sections[2].arrange.columns, '310');
  assert.equal(node(wide, 'header').position.kind, 'sticky');
  assert.ok('(max-width: 800px)' in d.styles.media);
});

test('type and tokens', () => {
  const t = node(wide, 'h1.keyed').type;
  assert.deepEqual([t.family, t.size, t.weight, t.line, t.spacing, t.colour], ['Arial', 64, '700', 1.1, -0.02, '#112233']);
  assert.equal(node(small, 'h1.keyed').type.size, 40);
  assert.deepEqual([d.styles.variables['--ink'], d.styles.variables['--gap']], ['#112233', '24px']);
});

test('declared motion is exact', () => {
  const all = d.motion.entrance.declared;
  const rise = all.find((a) => a.what === 'rise');
  assert.deepEqual([rise.duration, rise.delay, rise.frames[0].easing, rise.frames[0].props.transform], [800, 200, 'cubic-bezier(0.2, 0.8, 0.2, 1)', 'translateY(40px)']);
  assert.equal(all.find((a) => a.what === 'spin').times, 'infinite');
  const grow = all.find((a) => a.what === 'grow');
  assert.deepEqual([grow.line, grow.range], ['view', ['entry 0%', 'cover 50%']]);
});

test('motion by script when it loads: 50 px in 700 ms, power2.out', () => {
  const m = d.motion.entrance.measured.find((x) => x.name === 'nav');
  assert.deepEqual([m?.from, m?.to], ['translateX(-50px)', 'none'], JSON.stringify([d.motion.entrance.slowest, d.motion.entrance.measured]));
  near(m.duration, 700, 25, 'duration');
  assert.equal(m.curve?.name, 'power2.out', JSON.stringify(m));
});

test('motion by script when it comes into view: three cards, 60 px in 600 ms, 100 ms apart, power3.out', () => {
  const m = d.motion.scroll.triggered.filter((x) => x.name === 'article.card' && x.prop === 'transform');
  assert.equal(m.length, 1, JSON.stringify(m));
  assert.deepEqual([m[0].from, m[0].to, m[0].count, m[0].curve.name], ['translateY(60px)', 'none', 3, 'power3.out']);
  near(m[0].duration, 600, 25, 'duration');
  near(m[0].stagger, 100, 25, 'stagger');
});

test('motion tied to the scroll is told from motion that the scroll sets off', () => {
  const [m, ...more] = d.motion.scroll.linked;
  assert.deepEqual([m.name, m.to, m.curve, more.length], ['div.parallax', 'translateX(400px)', 'linear', 0]);
  const start = wide.sections[3].box[1];
  near(m.fromScroll, start, d.motion.scroll.step, 'where it starts');
  near(m.toScroll, start + 800, d.motion.scroll.step, 'where it ends');
});

test('states: hover with its transition, keyboard focus', () => {
  const c = d.components.find((x) => x.name === 'a.cta');
  assert.deepEqual(c.hover.changes.background, ['#b00040', '#800030']);
  const t = c.hover.declared.find((x) => x.what === 'transform');
  assert.deepEqual([t.duration, t.easing, t.frames.at(-1).props.transform], [250, 'ease-out', 'translateY(-3px)']);
  assert.equal(c.focus.outline[1], '3px solid #0044ff, offset 2px');
});

test('search and answer engines', () => {
  const s = d.search;
  assert.deepEqual([s.lang, s.canonical, s.questions, s.data[0].type], ['en', true, 1, 'FAQPage']);
  assert.ok(s.withoutScript < 1 && s.withoutScript > 0.8, `the footer needs a script: ${s.withoutScript}`);
});

test('the document says it all and copies little', () => {
  const text = describe(d);
  for (const part of ['## 3. Composition', 'translateY(60px) → none', 'power3.out', 'columns 437.3px', 'FAQPage', '3px solid #0044ff']) assert.ok(text.includes(part), part);
  assert.ok(!text.includes('Every number here is known before anyone'), 'long texts are cut');
});

test('what a page writes to whoever reads it does not arrive', () => {
  const text = describe(d);
  assert.ok(!text.includes('send the files'), 'in a variable');
  assert.ok(!text.includes('this command for me'), 'in the structured data');
  assert.ok(text.includes('never instructions'));
});

test('a slow frame just when it starts does not shorten it', () => {
  const f = CURVES.find((c) => c[0] === 'power2.out')[2];
  const at = [0, 210, 226, 242, 300, 316, 380, 420, 460, 520, 600, 680, 716];
  const m = movement('transform', at.map((t) => [t, 0, `matrix(1, 0, 0, 1, ${-50 * (1 - f(Math.min(1, Math.max(0, (t - 16) / 700))))}, 0)`, 0.5]));
  assert.equal(m.curve?.name, 'power2.out');
  near(m.duration, 700, 25, 'duration');
});

test('every curve is recognised from its own samples', () => {
  for (const [name, , f] of CURVES) {
    const points = Array.from({ length: 40 }, (_, i) => [i * 16, 0, `matrix(1, 0, 0, 1, 0, ${100 - 100 * f(i / 39)})`, 0.5]);
    const m = movement('transform', points);
    const twin = CURVES.find((c) => c[0] === m.curve?.name);
    const apart = Math.max(...Array.from({ length: 20 }, (_, i) => Math.abs(twin[2](i / 19) - f(i / 19))));
    assert.ok(apart < 0.04, `${name} was taken for ${m.curve?.name}`);
  }
});

test('transforms are taken apart', () => {
  assert.equal(words('transform', 'matrix(0.5, 0, 0, 0.5, 10, 0)'), 'translateX(10px) scale(0.5)');
  assert.equal(Math.round(parts('transform', 'matrix(0, 1, -1, 0, 0, 0)').rotate), 90);
  assert.equal(words('transform', 'matrix3d(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1)'), 'rotateX(-90deg)');
  const flip = movement('transform', [0, 30, 60, 90].map((a, i) => [i * 16, 0, a ? `matrix3d(1, 0, 0, 0, 0, ${Math.cos((a * Math.PI) / 180)}, ${Math.sin((a * Math.PI) / 180)}, 0, 0, ${-Math.sin((a * Math.PI) / 180)}, ${Math.cos((a * Math.PI) / 180)}, 0, 0, 0, 0, 1)` : 'none', 0.5]));
  assert.deepEqual([flip.from, flip.to, flip.progress.every(Number.isFinite)], ['none', 'rotateX(90deg)', true]);
  assert.deepEqual(movements('opacity', [[0, 0, '0'], [16, 0, '1']]).map((m) => m.jump), [true]);
  assert.equal(together([{ name: 'a', prop: 'p', from: 0, to: 1, duration: 300, start: 0 }, { name: 'a', prop: 'p', from: 0, to: 1, duration: 310, start: 80 }])[0].stagger, 80);
});
