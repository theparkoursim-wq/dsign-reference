// Turns samples of a style over time into a movement: from, to, how long, and which curve.
const cubic = (x1, y1, x2, y2) => (x) => {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const b = (t, p, q) => 3 * (1 - t) ** 2 * t * p + 3 * (1 - t) * t * t * q + t ** 3;
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (b(m, x1, x2) < x) lo = m;
    else hi = m;
  }
  return b((lo + hi) / 2, y1, y2);
};
const out = (f) => (x) => 1 - f(1 - x);
const both = (f) => (x) => (x < 0.5 ? f(2 * x) / 2 : 1 - f(2 - 2 * x) / 2);
const power = (n) => (x) => x ** n;
const sine = (x) => 1 - Math.cos((x * Math.PI) / 2);
const expo = (x) => (x <= 0 ? 0 : 2 ** (10 * x - 10));
const circ = (x) => 1 - Math.sqrt(Math.max(0, 1 - x * x));
const back = (x) => 2.70158 * x ** 3 - 1.70158 * x ** 2;
/** Name, the CSS to write, the curve. */
export const CURVES = [
  ['linear', 'linear', (x) => x],
  ['ease', 'ease', cubic(0.25, 0.1, 0.25, 1)],
  ['ease-in', 'ease-in', cubic(0.42, 0, 1, 1)],
  ['ease-out', 'ease-out', cubic(0, 0, 0.58, 1)],
  ['ease-in-out', 'ease-in-out', cubic(0.42, 0, 0.58, 1)],
  ['sine.out', 'cubic-bezier(0.61, 1, 0.88, 1)', out(sine)],
  ['sine.inOut', 'cubic-bezier(0.37, 0, 0.63, 1)', both(sine)],
  ['power1.out', 'cubic-bezier(0.5, 1, 0.89, 1)', out(power(2))],
  ['power1.in', 'cubic-bezier(0.11, 0, 0.5, 0)', power(2)],
  ['power1.inOut', 'cubic-bezier(0.45, 0, 0.55, 1)', both(power(2))],
  ['power2.out', 'cubic-bezier(0.33, 1, 0.68, 1)', out(power(3))],
  ['power2.in', 'cubic-bezier(0.32, 0, 0.67, 0)', power(3)],
  ['power2.inOut', 'cubic-bezier(0.65, 0, 0.35, 1)', both(power(3))],
  ['power3.out', 'cubic-bezier(0.25, 1, 0.5, 1)', out(power(4))],
  ['power3.inOut', 'cubic-bezier(0.76, 0, 0.24, 1)', both(power(4))],
  ['power4.out', 'cubic-bezier(0.22, 1, 0.36, 1)', out(power(5))],
  ['power4.inOut', 'cubic-bezier(0.83, 0, 0.17, 1)', both(power(5))],
  ['expo.out', 'cubic-bezier(0.16, 1, 0.3, 1)', out(expo)],
  ['expo.inOut', 'cubic-bezier(0.87, 0, 0.13, 1)', both(expo)],
  ['circ.out', 'cubic-bezier(0, 0.55, 0.45, 1)', out(circ)],
  ['back.out', 'cubic-bezier(0.34, 1.56, 0.64, 1)', out(back)],
];

const r = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

/** Any transform as the sixteen numbers of a matrix in space. */
function sixteen(v) {
  const m = (v.match(/-?[\d.]+(e-?\d+)?/g) ?? []).map(Number);
  if (v.startsWith('matrix3d')) return m.slice(1);
  const [a, b, c, d, x, y] = v === 'none' ? [1, 0, 0, 1, 0, 0] : m;
  return [a, b, 0, 0, c, d, 0, 0, 0, 0, 1, 0, x, y, 0, 1];
}
const inSpace = (v) => v.startsWith('matrix3d') && [2, 6, 8, 9].some((i) => Math.abs(sixteen(v)[i]) > 1e-4);

/** The numbers of a computed value, with names. */
export function parts(prop, v, solid = false) {
  if (prop === 'transform') {
    if (solid) return Object.fromEntries(sixteen(v).map((n, i) => [`m${i}`, n]));
    if (v === 'none') return { x: 0, y: 0, scale: 1, scaleY: 1, rotate: 0 };
    const m = v.match(/-?[\d.]+(e-?\d+)?/g).map(Number).slice(v.startsWith('matrix3d') ? 1 : 0);
    if (v.startsWith('matrix3d')) {
      if (Math.abs(m[2]) + Math.abs(m[6]) + Math.abs(m[8]) + Math.abs(m[9]) > 1e-4) return Object.fromEntries(m.map((n, i) => [`m${i}`, n]));
      return parts(prop, `matrix(${[m[0], m[1], m[4], m[5], m[12], m[13]].join(',')})`);
    }
    const [a, b, c, d, x, y] = m;
    const sx = Math.hypot(a, b) || 0;
    return { x, y, scale: sx, scaleY: sx ? (a * d - b * c) / sx : Math.hypot(c, d), rotate: (Math.atan2(b, a) * 180) / Math.PI };
  }
  if (v === 'none') return prop === 'scale' ? { n0: 1, n1: 1 } : prop === 'filter' || prop === 'clipPath' ? {} : { n0: 0, n1: 0 };
  const list = v.match(/-?[\d.]+(e-?\d+)?/g) ?? [];
  if (prop === 'scale' && list.length === 1) list.push(list[0]);
  if (prop === 'translate' && list.length === 1) list.push('0');
  if (/color/i.test(prop) && list.length === 3) list.push('1');
  return Object.fromEntries(list.map((n, i) => [`n${i}`, Number(n)]));
}

/** The two commonest turns in space, by their names. */
function turned(m) {
  const near = (list) => list.every(([i, n]) => Math.abs(m[i] - n) < 2e-3);
  const angle = (s, c) => r((Math.atan2(s, c) * 180) / Math.PI, 1);
  if (!near([[1, 0], [3, 0], [4, 0], [7, 0], [11, 0], [12, 0], [13, 0], [14, 0], [15, 1]])) return null;
  if (near([[0, 1], [2, 0], [8, 0], [5, m[10]], [6, -m[9]]])) return `rotateX(${angle(m[6], m[5])}deg)`;
  if (near([[5, 1], [6, 0], [9, 0], [0, m[10]], [8, -m[2]]])) return `rotateY(${angle(m[8], m[0])}deg)`;
  return null;
}

export function words(prop, v) {
  if (prop === 'opacity') return `${r(+v)}`;
  if (prop !== 'transform') return v;
  const p = parts(prop, v);
  const turn = 'm0' in p && turned(Object.values(p));
  if (turn) return turn;
  if ('m0' in p) return `matrix3d(${Object.values(p).map((n) => r(n, 3)).join(', ')})`;
  const list = [];
  if (Math.abs(p.x) > 0.05 || Math.abs(p.y) > 0.05) list.push(Math.abs(p.x) <= 0.05 ? `translateY(${r(p.y, 1)}px)` : Math.abs(p.y) <= 0.05 ? `translateX(${r(p.x, 1)}px)` : `translate(${r(p.x, 1)}px, ${r(p.y, 1)}px)`);
  if (Math.abs(p.rotate) > 0.05) list.push(`rotate(${r(p.rotate, 1)}deg)`);
  if (Math.abs(p.scale - 1) > 0.002 || Math.abs(p.scaleY - 1) > 0.002) list.push(Math.abs(p.scale - p.scaleY) < 0.002 ? `scale(${r(p.scale, 3)})` : `scale(${r(p.scale, 3)}, ${r(p.scaleY, 3)})`);
  return list.join(' ') || 'none';
}

/** Cuts a track where it rests: a long time at the same value. A long time between two values is only a slow frame. */
export function pieces(points, rest = 130) {
  const all = [];
  let now = [];
  for (const p of points) {
    if (now.length && p[0] - now.at(-1)[0] > rest && p[2] === now.at(-1)[2]) {
      all.push(now);
      now = [];
    }
    now.push(p);
  }
  if (now.length) all.push(now);
  return all.filter((l) => l.length > 1);
}

/** Libraries first put the element where the movement begins, in one frame. That jump isn't part of it. */
function settled(prop, points) {
  const read = points.map((p) => parts(prop, p[2]));
  const last = read.at(-1);
  const far = (p) => Math.max(0, ...Object.keys(last).map((k) => Math.abs((p[k] ?? 0) - last[k])));
  const most = Math.max(...read.map(far));
  let i = read.findIndex((p) => far(p) >= most * (1 - 1e-6));
  if (i > 3) return points;
  // It may wait there before it starts.
  while (i + 1 < read.length && points[i + 1][2] === points[i][2]) i++;
  return points.length - i < 4 ? points : points.slice(i);
}

/** One movement in time. `null` if nothing really moved. */
export function movement(prop, points) {
  points = settled(prop, points);
  const solid = prop === 'transform' && points.some((p) => inSpace(p[2]));
  const read = points.map((p) => [p[0], parts(prop, p[2], solid)]);
  const [t0, first] = read[0];
  const [t1, last] = read.at(-1);
  const names = Object.keys(last).filter((k) => k in first);
  const unit = (k) => (prop === 'opacity' || /scale|^m\d$|^m1[015]$/.test(k) || prop === 'scale' ? 100 : 1);
  const spread = (k) => (Math.max(...read.map((p) => p[1][k] ?? 0)) - Math.min(...read.map((p) => p[1][k] ?? 0))) * unit(k);
  const lead = names.sort((a, b) => spread(b) - spread(a))[0];
  const base = { prop, from: words(prop, points[0][2]), to: words(prop, points.at(-1)[2]), start: Math.round(t0), duration: Math.round(t1 - t0), top: points[1]?.[3] ?? points[0][3], y: points[0][1] };
  if (!lead || spread(lead) < 0.5) return base.from === base.to ? null : { ...base, jump: true, duration: 0 };
  // A single step is a change of value, not a movement.
  if (read.length < 4) return { ...base, jump: true };
  const all = last[lead] - first[lead];
  if (Math.abs(all) * unit(lead) < 0.5) return { ...base, returns: true, reach: r(spread(lead) / unit(lead)), curve: null };
  const line = read.map(([t, p]) => [t - t0, (p[lead] - first[lead]) / all]);
  // The movement began somewhere between the last frame at rest and the first that moved, and may
  // have ended up to a frame away from the last one seen. Those two are found together with the curve.
  // On a busy computer that wait can be long, so it is searched in steps of at most 8 ms.
  const gap = line[1][0];
  const steps = Math.min(40, Math.max(4, Math.ceil(gap / 8)));
  const whole = line.at(-1)[0];
  let best = { error: Infinity };
  for (const [name, css, f] of CURVES) {
    for (let a = 0; a <= steps; a++) {
      const late = (gap * a) / steps;
      for (const more of [0, -8, 8, -16]) {
        const time = whole - late + more;
        const error = Math.sqrt(line.reduce((sum, [t, y]) => sum + (f(Math.min(1, Math.max(0, (t - late) / time))) - y) ** 2, 0) / line.length);
        if (error < best.error - 1e-6) best = { name, css, error, late, time };
      }
    }
  }
  const fits = best.error < 0.03;
  if (fits) Object.assign(base, { start: Math.round(t0 + best.late), duration: Math.round(best.time) });
  const at = (x) => {
    const i = Math.max(1, line.findIndex((p) => p[0] / whole >= x));
    const [a, b] = [line[i - 1], line[i]].map(([t, y]) => [t / whole, y]);
    return r(a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1));
  };
  // How far it goes, to know the same movement when the first frame of one was lost.
  base.travel = { lead, from: first[lead], all };
  return { ...base, curve: fits ? { name: best.name, css: best.css, error: r(best.error, 3) } : null, progress: [0.25, 0.5, 0.75].map(at) };
}

/** All the movements of a track. Being put in place before moving isn't one. */
export function movements(prop, points) {
  const all = pieces(points).map((p) => movement(prop, p)).filter(Boolean);
  return all.filter((m, i) => !(m.jump && all[i + 1] && !all[i + 1].jump && all[i + 1].from === m.to));
}

/** Same movement on several elements: one line, with the time between them. */
export function together(list) {
  const groups = [];
  for (const m of list) {
    const near = (a, b, d) => Math.abs(a - b) <= d;
    const g = groups.find((g) => g.name === m.name && g.prop === m.prop && (g.from === m.from || (g.travel && m.travel && g.travel.lead === m.travel.lead && near(g.travel.all, m.travel.all, Math.abs(g.travel.all) * 0.15))) && g.to === m.to && Boolean(g.jump) === Boolean(m.jump) && near(g.duration, m.duration, Math.max(50, g.duration * 0.12)));
    if (g) {
      g.count++;
      g.starts.push(m.start);
      if (Math.abs(m.travel?.all) > Math.abs(g.travel?.all)) Object.assign(g, { from: m.from, travel: m.travel });
    } else groups.push({ ...m, count: 1, starts: [m.start] });
  }
  for (const g of groups) {
    const s = g.starts.sort((a, b) => a - b);
    const gaps = s.slice(1).map((v, i) => v - s[i]).sort((a, b) => a - b);
    if (gaps.length) g.stagger = Math.round(gaps[Math.floor(gaps.length / 2)]);
    g.start = s[0];
    delete g.starts;
    delete g.travel;
  }
  return groups;
}
