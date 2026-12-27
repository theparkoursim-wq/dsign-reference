// Runs inside the page, in a world of its own: the page can't see it or change it.
(() => {
  if (globalThis.D || top !== self) return;
  const TRACKED = ['opacity', 'transform', 'translate', 'scale', 'rotate', 'clipPath', 'filter', 'backgroundColor', 'color', 'backgroundPosition', 'strokeDashoffset', 'position'];
  const MOST = 600;
  const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

  // ---- names -------------------------------------------------------------------------------
  const ids = new WeakMap();
  const elements = new Map();
  const id = (el) => {
    if (!ids.has(el)) {
      ids.set(el, elements.size + 1);
      elements.set(elements.size + 1, new WeakRef(el));
    }
    return ids.get(el);
  };
  const byId = (n) => elements.get(n)?.deref();
  const name = (el) => {
    const own = short(el);
    if (!/^(div|span|a|p|li|ul|img|svg|video|canvas|button|h\d|i|b|em|strong)$/.test(own)) return own;
    // A bare tag says nothing: it is told by what holds it.
    for (let up = el.parentElement, n = 0; up && up !== document.body && n < 6; up = up.parentElement, n++) {
      const s = short(up);
      if (/[.#]/.test(s) || /^(header|nav|main|footer|section|article|aside)$/.test(s)) return `${s} ${own}`;
    }
    return own;
  };
  const short = (el) => {
    const plain = (s) => /^[a-z][a-z_-]{1,28}$/i.test(s);
    const classes = [...el.classList].filter(plain).slice(0, 2);
    return el.localName.replace(/[^a-z0-9-]/gi, '') + (plain(el.id) ? `#${el.id}` : '') + classes.map((c) => `.${c}`).join('');
  };
  // A few words are enough to know which text it is. The texts themselves belong to their page.
  const snippet = (s) => {
    const all = s.replace(/[\s`|<>]+/g, ' ').trim();
    const words = all ? all.split(' ').length : 0;
    return { start: all.length > 32 ? `${all.slice(0, 32).trimEnd()}…` : all, words, letters: all.length };
  };

  // ---- colours -----------------------------------------------------------------------------
  const paint = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  const known = new Map();
  const colour = (c) => {
    if (!known.has(c)) {
      paint.clearRect(0, 0, 1, 1);
      paint.fillStyle = '#000';
      paint.fillStyle = c;
      paint.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data;
      const hex = `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
      known.set(c, a === 0 ? null : a === 255 ? hex : `${hex} at ${Math.round(a / 2.55)}%`);
    }
    return known.get(c);
  };

  /** `none` and a matrix that does nothing are the same place. */
  const value = (style, p) => (style[p] === 'matrix(1, 0, 0, 1, 0, 0)' ? 'none' : style[p]);

  // ---- motion ------------------------------------------------------------------------------
  let run = null;
  const declared = (list) => {
    for (const a of list) {
      const el = a.effect?.target;
      if (!run || !el || (run.root && !run.root.contains(el))) continue;
      const frames = a.effect.getKeyframes().map(({ offset, computedOffset, easing, composite, ...props }) => ({ at: round(computedOffset ?? offset ?? 0, 3), easing, props }));
      const what = a.animationName ?? a.transitionProperty ?? a.id ?? '';
      const key = `${id(el)} ${a.effect.pseudoElement ?? ''} ${what} ${JSON.stringify(frames.map((f) => Object.keys(f.props)))}`;
      if (run.declared.has(key)) continue;
      const t = a.effect.getTiming();
      const line = a.timeline?.constructor.name ?? 'DocumentTimeline';
      const css = (v) => (v == null ? undefined : typeof v === 'object' ? `${v.rangeName === 'none' ? '' : (v.rangeName ?? '')} ${v.offset ?? ''}`.trim() : String(v));
      run.declared.set(key, {
        id: id(el),
        name: name(el) + (a.effect.pseudoElement ?? ''),
        kind: { CSSTransition: 'transition', CSSAnimation: 'keyframes' }[a.constructor.name] ?? 'script (Web Animations)',
        what,
        duration: typeof t.duration === 'number' ? round(t.duration, 0) : String(t.duration),
        delay: round(t.delay, 0),
        times: t.iterations === Infinity ? 'infinite' : t.iterations,
        direction: t.direction,
        easing: t.easing,
        fill: t.fill,
        frames: frames.slice(0, 12),
        line: { ScrollTimeline: 'scroll', ViewTimeline: 'view' }[line] ?? 'time',
        range: line === 'DocumentTimeline' ? undefined : [css(a.rangeStart), css(a.rangeEnd)],
        began: round(performance.now() - run.began, 0),
        top: round(el.getBoundingClientRect().top / innerHeight, 3),
        y: Math.round(scrollY),
      });
    }
  };
  const look = (el) => {
    if (run.seen.has(el)) return;
    if (run.seen.size >= MOST) return void (run.left = true);
    const style = getComputedStyle(el);
    run.seen.set(el, { style, last: TRACKED.map((p) => value(style, p)), points: {} });
  };
  const scan = () => {
    const root = run.root ?? document.body;
    if (!root) return;
    declared(document.getAnimations());
    const h = innerHeight;
    // What left the screen a while ago makes room for what comes.
    for (const [el, e] of run.seen) {
      const r = el.getBoundingClientRect();
      if (!el.isConnected || r.bottom < -h || r.top > 2 * h) {
        if (Object.keys(e.points).length) run.done.push([el, e.points]);
        run.seen.delete(el);
      }
    }
    if (run.root) look(run.root);
    for (const el of root.getElementsByTagName('*')) {
      if (el.ownerSVGElement || ['SCRIPT', 'STYLE', 'BR', 'SOURCE', 'NOSCRIPT', 'TEMPLATE', 'OPTION'].includes(el.tagName)) continue;
      const r = el.getBoundingClientRect();
      if (r.bottom > -h * 0.3 && r.top < h * 1.3 && (r.width || r.height)) look(el);
    }
  };
  // The time of the frame, which is the one that animations use. The clock runs late on a busy page.
  // It is read when the frame is over: before that, the page may not have written its own yet, and
  // the value of one frame would be told with the time of another.
  const after = new MessageChannel();
  const tick = (now) => {
    if (!run) return;
    after.port2.postMessage([run.began, now]);
    requestAnimationFrame(tick);
  };
  after.port1.onmessage = ({ data: [began, now] }) => {
    if (run?.began !== began) return;
    const t = Math.max(0, now - began);
    if (t - run.scanned > 200) {
      run.scanned = t;
      scan();
    }
    const y = Math.round(scrollY);
    for (const [el, e] of run.seen) {
      for (let i = 0; i < TRACKED.length; i++) {
        const v = value(e.style, TRACKED[i]);
        if (v === e.last[i]) continue;
        const list = (e.points[TRACKED[i]] ??= []);
        // The moment before it moved is where the movement starts.
        if (!list.length || run.frame - list.at(-1)[0] > 40) list.push([run.frame, run.y, e.last[i], run.tops?.get(el)]);
        const top = round(el.getBoundingClientRect().top / innerHeight, 3);
        list.push([t, y, v, top]);
        e.last[i] = v;
      }
    }
    if (run.frame) run.slowest = Math.max(run.slowest, t - run.frame);
    run.frame = t;
    run.y = y;
  };
  const start = (rootId) => {
    run = { began: performance.now(), root: rootId ? byId(rootId) : null, seen: new Map(), done: [], declared: new Map(), scanned: -1e3, slowest: 0, frame: 0, y: Math.round(scrollY) };
    if (document.body) {
      run.scanned = 0;
      scan();
    }
    requestAnimationFrame(tick);
  };
  const stop = () => {
    if (!run) return null;
    declared(document.getAnimations());
    for (const [el, e] of run.seen) if (Object.keys(e.points).length) run.done.push([el, e.points]);
    const tracks = [];
    for (const [el, points] of run.done) {
      for (const [prop, list] of Object.entries(points)) {
        const step = Math.max(1, Math.ceil(list.length / 400));
        tracks.push({ id: id(el), name: name(el), prop, points: list.filter((_, i) => i % step === 0 || i === list.length - 1).map(([t, y, v, top]) => [round(t, 1), y, v, top]) });
      }
    }
    const out = { tracks, declared: [...run.declared.values()], left: Boolean(run.left), slowest: Math.round(run.slowest), lasted: round(performance.now() - run.began, 0) };
    run = null;
    return out;
  };
  for (const e of ['transitionrun', 'animationstart']) document.addEventListener(e, (x) => run && x.target.getAnimations && declared(x.target.getAnimations({ subtree: true })), true);

  // ---- composition -------------------------------------------------------------------------
  const shown = (el, cs, r) => cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0.5 && r.height > 0.5;
  const TEXT = /^(H[1-6]|P|BLOCKQUOTE|FIGCAPTION|LABEL|LEGEND|DT|TD|TH|PRE)$/;
  const CONTROL = 'button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button]';
  const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
  const type = (cs) => ({
    family: cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(),
    size: round(parseFloat(cs.fontSize), 2),
    weight: cs.fontWeight,
    line: cs.lineHeight === 'normal' ? 'normal' : round(parseFloat(cs.lineHeight) / parseFloat(cs.fontSize), 3),
    spacing: cs.letterSpacing === 'normal' ? 0 : round(parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize), 4),
    case: cs.textTransform === 'none' ? undefined : cs.textTransform,
    style: cs.fontStyle === 'normal' ? undefined : cs.fontStyle,
    colour: colour(cs.color),
  });
  const skin = (cs) => {
    const sides = ['Top', 'Right', 'Bottom', 'Left'];
    const same = (list) => (new Set(list).size === 1 ? list[0] : list.join(' '));
    const px = (v) => `${round(parseFloat(v) || 0)}`;
    const border = same(sides.map((s) => (parseFloat(cs[`border${s}Width`]) && cs[`border${s}Style`] !== 'none' ? `${px(cs[`border${s}Width`])}px ${cs[`border${s}Style`]} ${colour(cs[`border${s}Color`])}` : '0')));
    const out = {
      background: colour(cs.backgroundColor) ?? undefined,
      image: cs.backgroundImage === 'none' ? undefined : cs.backgroundImage.replace(/url\([^)]*\)/g, 'url(…)').slice(0, 220),
      radius: same([cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => v.split(' ')[0])),
      border: border === '0' ? undefined : border,
      shadow: cs.boxShadow === 'none' ? undefined : cs.boxShadow,
      blur: cs.backdropFilter && cs.backdropFilter !== 'none' ? cs.backdropFilter : undefined,
      padding: same(sides.map((s) => px(cs[`padding${s}`]))),
    };
    if (out.radius === '0px') delete out.radius;
    if (out.padding === '0') delete out.padding;
    return out;
  };
  const arrange = (el, cs) => {
    if (!/flex|grid/.test(cs.display)) return undefined;
    const gap = [cs.rowGap, cs.columnGap].map((g) => (g === 'normal' ? 0 : round(parseFloat(g))));
    const out = { display: cs.display, gap: gap[0] === gap[1] ? gap[0] : gap.join(' '), align: cs.alignItems, justify: cs.justifyContent };
    if (/grid/.test(cs.display)) out.columns = cs.gridTemplateColumns.split(' ').map((v) => (parseFloat(v) ? `${round(parseFloat(v))}` : v)).slice(0, 16).join(' ');
    else {
      out.direction = cs.flexDirection;
      if (cs.flexWrap !== 'nowrap') out.wrap = cs.flexWrap;
    }
    return out;
  };
  const box = (r) => [round(r.left + scrollX), round(r.top + scrollY), round(r.width), round(r.height)];

  function sections() {
    const usable = (el) => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return !['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'A', 'BUTTON', 'SPAN'].includes(el.tagName) && shown(el, cs, r) && r.height >= 24 && r.width >= innerWidth * 0.5;
    };
    const total = document.documentElement.scrollHeight;
    const open = (el, depth) => {
      const kids = [...el.children].filter(usable);
      if (!kids.length || depth > 14) return [el];
      if (kids.length === 1 && kids[0].getBoundingClientRect().height > el.getBoundingClientRect().height * 0.7) return open(kids[0], depth + 1);
      return kids.flatMap((k) => {
        const inner = [...k.children].filter(usable);
        const wrapper = k.tagName === 'MAIN' || (!/^(SECTION|HEADER|FOOTER|NAV|ARTICLE)$/.test(k.tagName) && k.getBoundingClientRect().height > Math.max(innerHeight * 1.8, total * 0.5));
        return wrapper && inner.length ? open(k, depth + 1) : [k];
      });
    };
    const list = open(document.body, 0);
    return list.length === 1 && list[0] === document.body ? [document.body] : list;
  }

  function layout() {
    const nodes = [];
    const styles = new Map();
    const colours = { text: {}, background: {}, border: {} };
    const count = { radius: {}, shadow: {}, space: {} };
    const add = (o, k, n = 1) => k && (o[k] = (o[k] ?? 0) + n);
    const heads = sections();
    const main = heads.map((el) => {
      const cs = getComputedStyle(el);
      const heading = el.querySelector('h1, h2, h3');
      return { id: id(el), name: name(el), box: box(el.getBoundingClientRect()), heading: heading ? { level: heading.localName, ...snippet(heading.textContent) } : undefined, ...skin(cs), arrange: arrange(el, cs), position: cs.position };
    });
    const visit = (el, section, inText) => {
      if (nodes.length >= 4000) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'contents') return void [...el.children].forEach((k) => visit(k, section, inText));
      const r = el.getBoundingClientRect();
      if (cs.display === 'none') return;
      const here = heads.includes(el) ? id(el) : section;
      const ok = shown(el, cs, r);
      let text = inText;
      if (ok) {
        const s = skin(cs);
        add(colours.background, s.background, r.width * r.height);
        if (s.border) for (const c of new Set(s.border.match(/#[0-9a-f]{6}( at \d+%)?/g) ?? [])) add(colours.border, c);
        add(count.radius, s.radius);
        add(count.shadow, s.shadow);
        for (const p of ['paddingTop', 'paddingLeft', 'marginTop', 'marginBottom', 'rowGap', 'columnGap']) {
          const v = round(parseFloat(cs[p]) || 0);
          if (v > 0 && v < 400) add(count.space, v);
        }
        const media = /^(img|video|canvas|svg|picture|iframe|model-viewer)$/.test(el.localName) && !el.parentElement?.closest('svg, picture');
        const control = el.matches(CONTROL);
        const words = !inText && (ownText(el) || (TEXT.test(el.tagName) && el.textContent.trim()));
        const surface = Boolean(s.background || s.image || s.border || s.shadow);
        const holds = /flex|grid/.test(cs.display) && el.children.length > 1;
        if (ownText(el)) {
          const t = type(cs);
          const key = JSON.stringify(t);
          const letters = [...el.childNodes].reduce((n, c) => n + (c.nodeType === 3 ? c.data.trim().length : 0), 0);
          const e = styles.get(key) ?? { ...t, letters: 0, used: {} };
          e.letters += letters;
          add(e.used, el.closest('h1,h2,h3,h4,button,a,p,li,label,input')?.localName ?? el.localName);
          styles.set(key, e);
          add(colours.text, t.colour, letters);
        }
        if (media || control || words || surface || holds) {
          const node = { id: id(el), section: here, name: name(el), kind: media ? 'media' : control ? 'control' : words ? 'text' : 'box', box: box(r), ...s, arrange: arrange(el, cs) };
          if (words || (control && el.textContent.trim())) {
            const range = document.createRange();
            range.selectNodeContents(el);
            const tops = [...range.getClientRects()].filter((x) => x.width > 1).map((x) => x.bottom).sort((a, b) => a - b);
            const size = parseFloat(cs.fontSize);
            node.text = { ...snippet(el.innerText ?? el.textContent), lines: tops.reduce((n, t, i) => n + (i === 0 || t - tops[i - 1] > size * 0.6 ? 1 : 0), 0), align: cs.textAlign };
            node.type = type(cs);
          }
          if (media) {
            node.media = { ratio: round(r.width / r.height, 3), fit: cs.objectFit, lazy: el.loading === 'lazy' || undefined, alt: el.localName === 'img' ? el.hasAttribute('alt') : undefined };
            if (el.localName === 'video') Object.assign(node.media, { autoplay: el.autoplay, loop: el.loop, muted: el.muted });
          }
          if (/sticky|fixed|absolute/.test(cs.position)) node.position = { kind: cs.position, top: cs.top, bottom: cs.bottom, z: cs.zIndex };
          if (parseFloat(cs.opacity) < 1) node.opacity = parseFloat(cs.opacity);
          nodes.push(node);
        }
        text ||= words;
        if (media) return;
      }
      for (const k of el.children) visit(k, here, text);
    };
    visit(document.body, 0, false);
    const root = getComputedStyle(document.documentElement);
    return {
      width: innerWidth,
      height: innerHeight,
      page: document.documentElement.scrollHeight,
      wide: document.documentElement.scrollWidth,
      canvas: colour(getComputedStyle(document.body).backgroundColor) ?? colour(root.backgroundColor) ?? '#ffffff',
      sections: main,
      nodes,
      types: [...styles.values()].sort((a, b) => b.letters - a.letters),
      colours,
      count,
    };
  }

  /** One of each kind of button, link, field and card, to put the mouse on. */
  function components() {
    const kinds = new Map();
    const put = (el, kind) => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (!shown(el, cs, r) || r.width < 8 || r.height < 8) return;
      const s = skin(cs);
      const t = type(cs);
      const plain = kind === 'link' && !s.background && !s.border && !s.shadow && !s.image;
      const label = plain ? 'text link' : kind === 'link' ? 'button (link)' : kind;
      const key = JSON.stringify([label, s, t.size, t.weight, t.colour]);
      const e = kinds.get(key) ?? { id: id(el), name: name(el), kind: label, box: box(r), ...s, type: t, arrange: arrange(el, cs), cursor: cs.cursor, text: snippet(el.innerText ?? ''), count: 0 };
      e.count++;
      kinds.set(key, e);
    };
    for (const el of document.querySelectorAll(CONTROL)) put(el, /^(input|select|textarea)$/.test(el.localName) ? 'field' : el.localName === 'a' ? 'link' : 'button');
    for (const el of document.body.querySelectorAll('li, article, div, figure, section')) {
      const like = el.parentElement && [...el.parentElement.children].filter((k) => k.localName === el.localName && k.className === el.className).length;
      if (like < 2 || el.children.length < 2) continue;
      const s = skin(getComputedStyle(el));
      if ((s.background || s.border || s.shadow || s.radius) && el.getBoundingClientRect().width < innerWidth * 0.95) put(el, 'card');
    }
    return [...kinds.values()].sort((a, b) => b.count - a.count).slice(0, 40);
  }
  const state = (n) => {
    const cs = getComputedStyle(byId(n));
    return {
      color: colour(cs.color) ?? 'transparent',
      background: colour(cs.backgroundColor) ?? 'transparent',
      border: skin(cs).border ?? 'none',
      outline: cs.outlineStyle === 'none' ? 'none' : cs.outlineStyle === 'auto' ? 'the ring of the browser' : `${cs.outlineWidth} ${cs.outlineStyle} ${colour(cs.outlineColor)}, offset ${cs.outlineOffset}`,
      'box-shadow': cs.boxShadow,
      transform: value(cs, 'transform'),
      scale: cs.scale,
      translate: cs.translate,
      opacity: cs.opacity,
      'text-decoration': cs.textDecorationLine,
      filter: cs.filter,
      radius: cs.borderTopLeftRadius,
    };
  };
  /** Brings it to the middle and says where the mouse has to go, or null if something covers it. */
  const reach = (n) => {
    const el = byId(n);
    if (!el?.isConnected) return null;
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    const r = el.getClientRects()[0];
    if (!r) return null;
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    const hit = document.elementFromPoint(x, y);
    return hit && (el.contains(hit) || hit.contains(el)) ? { x, y } : null;
  };

  // ---- style sheets ------------------------------------------------------------------------
  function sheets(texts) {
    const out = { media: {}, keyframes: {}, variables: {}, fonts: [], hover: 0, focus: 0, reduced: false, fluid: [], features: [] };
    const has = new Set();
    const walk = (rules) => {
      for (const r of rules) {
        const kind = r.constructor.name;
        if (kind === 'CSSMediaRule') {
          const q = r.conditionText;
          out.media[q] = (out.media[q] ?? 0) + r.cssRules.length;
          if (/prefers-reduced-motion/.test(q)) out.reduced = true;
        } else if (kind === 'CSSKeyframesRule') out.keyframes[r.name] = [...r.cssRules].slice(0, 12).map((k) => ({ at: k.keyText, css: k.style.cssText.slice(0, 260) }));
        else if (kind === 'CSSFontFaceRule') out.fonts.push({ family: r.style.getPropertyValue('font-family').replace(/["']/g, ''), weight: r.style.getPropertyValue('font-weight') || '400', style: r.style.getPropertyValue('font-style') || 'normal', display: r.style.getPropertyValue('font-display') || 'auto' });
        else if (kind === 'CSSContainerRule') has.add('container queries');
        else if (kind === 'CSSLayerBlockRule') has.add('cascade layers');
        else if (kind === 'CSSPropertyRule') has.add('@property');
        else if (kind === 'CSSViewTransitionRule') has.add('view transitions between pages');
        if (r.selectorText) {
          if (/:hover/.test(r.selectorText)) out.hover++;
          if (/:focus/.test(r.selectorText)) out.focus++;
          if (/:has\(/.test(r.selectorText)) has.add(':has()');
          for (const p of r.style ?? []) {
            const v = r.style.getPropertyValue(p);
            if (p.startsWith('--') && /(^|,)\s*(:root|html|body|:host)\s*(,|$)/.test(r.selectorText) && Object.keys(out.variables).length < 400) out.variables[p] = v.trim().slice(0, 160);
            if (/animation-timeline/.test(p) && v !== 'auto') has.add('scroll-driven animations');
            if (/clamp\(/.test(v) && out.fluid.length < 40) out.fluid.push({ on: r.selectorText.slice(0, 80), property: p, value: v.slice(0, 120) });
          }
        }
        if (r.cssRules && kind !== 'CSSKeyframesRule') walk(r.cssRules);
      }
    };
    for (const t of texts) {
      try {
        const s = new CSSStyleSheet();
        s.replaceSync(t);
        walk(s.cssRules);
      } catch {}
    }
    const seen = new Set();
    out.fonts = out.fonts.filter((f) => !seen.has(JSON.stringify(f)) && seen.add(JSON.stringify(f)));
    out.loaded = [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family.replace(/["']/g, '')} ${f.weight}${f.style === 'normal' ? '' : ` ${f.style}`}`))];
    out.features = [...has];
    return out;
  }

  // ---- search engines and answer engines ---------------------------------------------------
  function search(raw) {
    const meta = {};
    for (const m of document.querySelectorAll('meta[name], meta[property]')) {
      const k = (m.getAttribute('name') ?? m.getAttribute('property')).toLowerCase();
      if (/^(description|robots|viewport|theme-color|author|og:|twitter:|article:)/.test(k)) meta[k] = snippet(m.content);
    }
    const keys = (o, depth = 0) => (o && typeof o === 'object' && depth < 3 ? Object.keys(o).filter((k) => !k.startsWith('@')) : []);
    const data = [];
    for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const all = [JSON.parse(s.textContent)].flat().flatMap((o) => o['@graph'] ?? [o]);
        for (const o of all.slice(0, 20)) data.push({ type: [o['@type']].flat().join(', '), fields: keys(o).slice(0, 24) });
      } catch {
        data.push({ type: 'broken JSON', fields: [] });
      }
    }
    const words = (s) => (s.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []);
    const spaced = (root) => {
      const list = [];
      for (const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); w.nextNode(); ) list.push(w.currentNode.data);
      return list.join(' ');
    };
    // Read without running anything: what a reader without JavaScript gets.
    const still = new DOMParser().parseFromString(raw ?? '', 'text/html');
    still.querySelectorAll('script, style, noscript, template').forEach((e) => e.remove());
    const without = new Set(words(spaced(still.body)));
    const now = words(document.body.innerText);
    const imgs = [...document.images];
    const links = [...document.links];
    const heads = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter((h) => h.textContent.trim());
    return {
      title: snippet(document.title),
      lang: document.documentElement.lang || null,
      canonical: Boolean(document.querySelector('link[rel=canonical]')),
      alternates: [...document.querySelectorAll('link[rel=alternate][hreflang]')].map((l) => l.hreflang),
      meta,
      headings: heads.slice(0, 80).map((h) => ({ level: +h.localName[1], ...snippet(h.textContent) })),
      questions: heads.filter((h) => /\?\s*$/.test(h.textContent)).length,
      landmarks: Object.fromEntries(['header', 'nav', 'main', 'article', 'section', 'aside', 'footer', 'form', 'table', 'ul', 'ol', 'dl', 'details', 'time', 'figure'].map((t) => [t, document.querySelectorAll(t).length]).filter(([, n]) => n)),
      images: { all: imgs.length, noAlt: imgs.filter((i) => !i.hasAttribute('alt')).length, emptyAlt: imgs.filter((i) => i.getAttribute('alt') === '').length, lazy: imgs.filter((i) => i.loading === 'lazy').length, sized: imgs.filter((i) => i.hasAttribute('width') && i.hasAttribute('height')).length },
      links: { inside: links.filter((l) => l.host === location.host).length, outside: links.filter((l) => /^http/.test(l.protocol) && l.host !== location.host).length },
      data,
      words: now.length,
      withoutScript: raw && now.length ? round(now.filter((w) => without.has(w)).length / now.length, 3) : null,
    };
  }

  globalThis.D = { start, stop, value: (n, p) => (byId(n) ? value(getComputedStyle(byId(n)), p) : null), layout, components, state, reach, sheets, search, element: byId };
  start();
})();
