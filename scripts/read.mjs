#!/usr/bin/env node
// node read.mjs <address> [--out folder] [--widths 1440,768,390] [--no-pictures]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { wait, withPage } from './browser.mjs';
import { describe } from './describe.mjs';
import { movement, movements, pieces, together } from './motion.mjs';

const SOURCE = readFileSync(fileURLToPath(new URL('./page.js', import.meta.url)), 'utf8');
const TALLEST = 24; // Screens. Pages without an end have to stop somewhere.

export async function read(address, { widths = [1440, 768, 390], pictures = null, say = () => {} } = {}) {
  const url = new URL(/^[a-z]+:\/\//i.test(address) ? address : `https://${address}`);
  if (!/^(https?|file):$/.test(url.protocol)) throw new Error('Only http, https and file addresses can be read.');
  return withPage(async ({ send, on }) => {
    let world;
    let main;
    const sheets = new Map();
    const asked = new Map();
    on('Runtime.executionContextCreated', ({ context: c }) => c.name === 'dsign' && c.auxData?.frameId === main && (world = c.id));
    on('CSS.styleSheetAdded', ({ header: h }) => sheets.set(h.styleSheetId, h));
    on('CSS.styleSheetRemoved', ({ styleSheetId }) => sheets.delete(styleSheetId));
    on('Network.responseReceived', ({ requestId, type, response, frameId }) => type === 'Document' && frameId === main && asked.set('page', { requestId, status: response.status, url: response.url, headers: response.headers }));
    const js = async (expression, promise = false) => {
      const { result, exceptionDetails: e } = await send('Runtime.evaluate', { expression, contextId: world, returnByValue: true, awaitPromise: promise });
      if (e) throw new Error(`In the page: ${e.exception?.description ?? e.text}`);
      return result.value;
    };
    const outside = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.value;
    const size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 });
    const tall = (w) => (w < 768 ? 844 : w < 1100 ? 1024 : 900);

    main = (await send('Page.getFrameTree')).frameTree.frame.id;
    for (const d of ['Page', 'Runtime', 'DOM', 'CSS', 'Network']) await send(`${d}.enable`);
    await size(widths[0], tall(widths[0]));
    // A computer with its animations off would ask the page to stay still, and there would be nothing to see.
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }, { name: 'prefers-color-scheme', value: 'light' }] });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: SOURCE, worldName: 'dsign' });

    // 1. The entrance. The sampler starts before the page does.
    say('Loading and watching the entrance');
    const loaded = new Promise((r) => on('Page.loadEventFired', r));
    const { errorText } = await send('Page.navigate', { url: url.href });
    if (errorText) throw new Error(asked.get('page')?.status >= 400 || /HTTP_RESPONSE_CODE/.test(errorText) ? 'The page answered with an error instead of a page (403, 404, 500…). If it turns programs away, this one does not go around that.' : `The page did not open: ${errorText}`);
    await Promise.race([loaded, wait(20_000)]);
    await wait(3500);
    const answer = asked.get('page');
    if (answer?.status >= 400) throw new Error(`The page answered ${answer.status}. It may not let programs in, and this one doesn't go around that.`);
    let raw = null;
    if (answer) {
      const body = await send('Network.getResponseBody', { requestId: answer.requestId }).catch(() => null);
      raw = body && (body.base64Encoded ? Buffer.from(body.body, 'base64').toString('utf8') : body.body);
    }
    if (/just a moment|attention required|are you a robot|access denied/i.test(await js('document.title'))) throw new Error('The site shows a check for people instead of its page. This does not go around it.');
    const entrance = sort(await js('D.stop()'));

    // 2. The scroll, down in small steps while the sampler runs.
    say('Scrolling and watching what moves');
    const screen = tall(widths[0]);
    const all = await js('document.documentElement.scrollHeight');
    const end = Math.max(0, Math.min(all, screen * TALLEST) - screen);
    const step = Math.max(40, Math.min(screen / 5, Math.ceil(end / 110)), end / 200);
    const go = (y) => js(`scrollTo({ top: ${Math.round(y)}, behavior: 'instant' })`);
    await js('D.start()');
    await wait(150);
    for (let y = 0; y < end; ) {
      y = Math.min(end, y + step);
      await go(y);
      await wait(85);
    }
    await wait(900);
    const scrolled = await js('D.stop()');
    const scroll = await judge(scrolled, { go, js, step, screen, entrance });

    // 3. The composition, at every width.
    const css = [];
    for (const id of [...sheets.keys()].slice(0, 120)) {
      const t = await send('CSS.getStyleSheetText', { styleSheetId: id }).catch(() => null);
      if (t) css.push(t.text);
    }
    const layouts = [];
    for (const w of widths) {
      say(`Measuring at ${w}`);
      await size(w, tall(w));
      await go(0);
      await wait(700);
      layouts.push(await js('D.layout()'));
      if (pictures) {
        const { cssContentSize: c } = await send('Page.getLayoutMetrics');
        const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80, captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: Math.min(c.height, 12_000), scale: 1 } });
        writeFileSync(join(pictures, `${w}.jpg`), Buffer.from(data, 'base64'));
      }
    }

    // 4. The states. The mouse really goes there; nothing is ever pressed.
    say('Putting the mouse on the buttons, links and cards');
    await size(widths[0], tall(widths[0]));
    await go(0);
    await wait(400);
    const parts = await js('D.components()');
    await send('DOM.getDocument', { depth: 0 });
    for (const c of parts.slice(0, 16)) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
      const at = await js(`D.reach(${c.id})`);
      if (!at) continue;
      await wait(250);
      const before = await js(`D.state(${c.id})`);
      await js(`D.start(${c.id})`);
      await wait(60);
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: Math.round(at.x), y: Math.round(at.y) });
      await wait(650);
      c.hover = sort(await js('D.stop()'));
      c.hover.changes = differ(before, await js(`D.state(${c.id})`));
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
      const { result } = await send('Runtime.evaluate', { expression: `D.element(${c.id})`, contextId: world });
      const { nodeId } = await send('DOM.requestNode', { objectId: result.objectId }).catch(() => ({}));
      if (!nodeId || c.kind === 'card') continue;
      await wait(300);
      const rest = await js(`D.state(${c.id})`);
      for (const [state, list] of [['focus', ['focus', 'focus-visible']], ['pressed', ['hover', 'active']]]) {
        await send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: list });
        await wait(330);
        c[state] = differ(rest, await js(`D.state(${c.id})`));
      }
      await send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
    }

    // 5. What search engines and answer engines find.
    say('Reading what search and answer engines get');
    const search = await js(`D.search(${JSON.stringify(raw)})`);
    if (/^http/.test(url.protocol)) Object.assign(search, await files(new URL(answer?.url ?? url.href)));
    const styles = await js(`D.sheets(${JSON.stringify(css)})`);
    const stack = await outside(`(${detect})()`);
    return { address: answer?.url ?? url.href, date: new Date().toLocaleDateString('sv'), widths, stack, styles, layouts, components: parts, motion: { entrance, scroll, cut: all > screen * TALLEST }, search };
  });
}

const differ = (a, b) => Object.fromEntries(Object.keys(b).filter((k) => a[k] !== b[k]).map((k) => [k, [a[k], b[k]]]));

/** What a style sheet or the browser declares is exact. Only the rest is measured. */
function split(seen) {
  const said = new Set();
  for (const d of seen.declared) for (const f of d.frames) for (const p of Object.keys(f.props)) said.add(`${d.id} ${p}`);
  return seen.tracks.filter((t) => t.prop !== 'position' && !said.has(`${t.id} ${t.prop}`));
}

function sort(seen) {
  if (!seen) return { declared: [], measured: [], loops: [] };
  const measured = [];
  const loops = [];
  for (const t of split(seen)) {
    const list = pieces(t.points);
    const last = t.points.at(-1)[0];
    // Still going when the watch ended, and for a good while: it has no end.
    if (last > seen.lasted - 120 && list.length && list.at(-1).length > 90 && list.at(-1).at(-1)[0] - list.at(-1)[0][0] > 2500) {
      loops.push({ id: t.id, name: t.name, ...movement(t.prop, list.at(-1)) });
      continue;
    }
    for (const m of movements(t.prop, t.points)) measured.push({ id: t.id, name: t.name, ...m });
  }
  return { declared: seen.declared, measured: together(measured), loops, left: seen.left, slowest: seen.slowest };
}

/** Tells what follows the scroll from what the scroll only sets off: go back to the middle and wait. */
async function judge(seen, { go, js, step, screen, entrance }) {
  const looping = new Set(entrance.loops.map((l) => `${l.id} ${l.prop}`));
  const sticks = seen.tracks.filter((t) => t.prop === 'position').map((t) => ({ id: t.id, name: t.name, from: t.points[0][2], to: t.points.at(-1)[2], y: t.points.at(-1)[1] }));
  const tracks = split(seen).filter((t) => !looping.has(`${t.id} ${t.prop}`) && movement(t.prop, t.points));
  const range = (t) => [t.points[0][1], t.points.at(-1)[1]];
  const wide = tracks.filter((t) => range(t)[1] - range(t)[0] >= step * 3);
  const stops = [];
  for (const t of wide.sort((a, b) => range(a)[0] - range(b)[0])) {
    const [a, b] = range(t);
    const inside = stops.find((y) => y > a + (b - a) * 0.2 && y < a + (b - a) * 0.8);
    t.stop = inside ?? (stops.length < 14 ? (stops.push((a + b) / 2), stops.at(-1)) : null);
  }
  const linked = [];
  for (const y of stops) {
    await go(y);
    await wait(850);
    const list = wide.filter((t) => t.stop === y);
    const now = await js(`${JSON.stringify(list.map((t) => [t.id, t.prop]))}.map(([n, p]) => D.value(n, p))`);
    list.forEach((t, i) => {
      const same = (v) => v === now[i];
      if (now[i] !== null && !same(t.points[0][2]) && !same(t.points.at(-1)[2])) linked.push(t);
    });
  }
  const follow = linked.map((t) => {
    const m = movement(t.prop, t.points.map(([, y, v, top]) => [y, y, v, top]));
    const [a, b] = range(t);
    return { id: t.id, name: t.name, prop: t.prop, from: m.from, to: m.to, fromScroll: a, toScroll: b, returns: m.returns, curve: m.curve?.name ?? null, progress: m.progress, top: m.top };
  });
  const triggered = [];
  for (const t of tracks) {
    if (linked.includes(t)) continue;
    for (const m of movements(t.prop, t.points)) triggered.push({ id: t.id, name: t.name, ...m });
  }
  const byScroll = new Map();
  for (const f of follow) {
    const key = JSON.stringify([f.name, f.prop, f.from, f.to]);
    if (byScroll.has(key)) byScroll.get(key).count++;
    else byScroll.set(key, { ...f, count: 1 });
  }
  // What the entrance already told is not told again.
  const told = new Set(entrance.declared.map((d) => `${d.id} ${d.what}`));
  return { declared: seen.declared.filter((d) => !told.has(`${d.id} ${d.what}`)), triggered: together(triggered), linked: [...byScroll.values()], sticks, step: Math.round(step), screen, left: seen.left, slowest: seen.slowest };
}

const BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended', 'CCBot', 'Bytespider'];
async function files(page) {
  const get = async (path) => {
    try {
      const r = await fetch(new URL(path, page.origin), { signal: AbortSignal.timeout(6000) });
      const t = await r.text();
      return r.ok && !/^\s*</.test(t.slice(0, 60)) ? t : r.ok && path.endsWith('.xml') ? t : null;
    } catch {
      return null;
    }
  };
  const [robots, llms, map] = await Promise.all(['/robots.txt', '/llms.txt', '/sitemap.xml'].map(get));
  const closed = [];
  let who = [];
  let rules = false;
  for (const line of (robots ?? '').split('\n')) {
    const [k, v] = line.replace(/#.*/, '').split(/:(.*)/s).map((s) => s?.trim());
    if (/^user-agent$/i.test(k)) {
      if (rules) who = [];
      rules = false;
      who.push(v);
    } else if (/^(dis)?allow$/i.test(k)) {
      rules = true;
      if (/^dis/i.test(k) && v === '/') closed.push(...who);
    }
  }
  const all = closed.includes('*');
  return { robots: robots !== null, closedTo: BOTS.filter((b) => closed.some((c) => c?.toLowerCase() === b.toLowerCase())), closedToAll: all, llms: llms !== null, sitemap: map !== null || /^sitemap:/im.test(robots ?? '') };
}

/** Runs in the page's own world, the only place where its libraries can be seen. */
function detect() {
  const w = window;
  const q = (s) => Boolean(document.querySelector(s));
  const src = [...document.scripts].map((s) => s.src).join(' ') + [...document.querySelectorAll('link')].map((l) => l.href).join(' ');
  const all = {
    'Next.js': w.__NEXT_DATA__ || w.next || /\/_next\//.test(src),
    Nuxt: w.__NUXT__ || /\/_nuxt\//.test(src),
    Astro: q('astro-island') || /\/_astro\//.test(src),
    SvelteKit: /\/_app\/immutable\//.test(src),
    Remix: w.__remixContext,
    React: q('[data-reactroot]') || [...document.body.children].some((e) => Object.keys(e).some((k) => k.startsWith('__react'))),
    Vue: w.__VUE__ || q('[data-v-app]'),
    Webflow: w.Webflow || q('html[data-wf-page]'),
    Framer: q('[data-framer-name]'),
    WordPress: /wp-(content|includes)/.test(src),
    Shopify: w.Shopify,
    GSAP: w.gsap || w.TweenMax || /gsap/i.test(src),
    ScrollTrigger: w.ScrollTrigger || /scrolltrigger/i.test(src),
    Lenis: w.Lenis || w.lenis || q('html.lenis'),
    'Locomotive Scroll': q('[data-scroll-container]'),
    'three.js': w.THREE || w.__THREE__,
    Lottie: w.lottie || w.bodymovin || q('lottie-player, dotlottie-player'),
    Swiper: w.Swiper || q('.swiper-wrapper'),
    AOS: q('[data-aos]'),
    jQuery: w.jQuery,
    Tailwind: [...document.querySelectorAll('[class]')].slice(0, 400).filter((e) => /(^|\s)(md:|lg:|flex-1|px-\d|py-\d|gap-\d|text-(sm|lg|xl))/.test(e.getAttribute('class'))).length > 12,
  };
  return Object.keys(all).filter((k) => all[k]);
}

async function command() {
  const args = process.argv.slice(2);
  const option = (n) => (args.includes(n) ? args.splice(args.indexOf(n), 2)[1] : null);
  const widths = option('--widths')?.split(',').map(Number);
  let out = option('--out');
  const plain = args.includes('--no-pictures');
  const address = args.find((a) => !a.startsWith('--'));
  if (!address || widths?.some((w) => !(w >= 240 && w <= 3840))) {
    console.error('node read.mjs <address> [--out folder] [--widths 1440,768,390] [--no-pictures]');
    process.exit(2);
  }
  const target = /^[a-z]+:\/\//i.test(address) || !/\.html?$/i.test(address) || /^[\w-]+(\.[\w-]+)+\//.test(address) ? address : pathToFileURL(resolve(address)).href;
  const host = /^file:/.test(target) ? 'local' : new URL(/^[a-z]+:\/\//i.test(target) ? target : `https://${target}`).host.replace(/[^\w.-]/g, '_');
  out = resolve(out ?? join('dsign-reference', host));
  mkdirSync(out, { recursive: true });
  const data = await read(target, { widths, pictures: plain ? null : out, say: (s) => console.error(`${s}…`) });
  writeFileSync(join(out, 'reference.json'), JSON.stringify(data));
  const text = describe(data, { pictures: !plain });
  writeFileSync(join(out, 'REFERENCE.md'), text);
  console.log(`${join(out, 'REFERENCE.md')}\n${text.split('\n').length} lines. Everything measured is in reference.json, beside it.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  command().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
