# dsign-reference

**Give it the link of a page you like. It writes down how the whole front end is made: the composition, the type, the states and the animations, measured, so you can build yours with it.**

[![test](https://github.com/theparkoursim-wq/dsign-reference/actions/workflows/test.yml/badge.svg)](https://github.com/theparkoursim-wq/dsign-reference/actions/workflows/test.yml) [Español](#español)

![On the left, a yellow page for a night train line with the measured size of its title, text, button and stops drawn over it. On the right, what was read: type, columns, four staggered curves of 800 ms and a train that follows the scroll](docs/picture.png)

A skill for Claude Code, and a command that works on its own. The page above is [an example made for this](examples/line-seven.html), and [this is the whole description](examples/line-seven.REFERENCE.md) that came out of it.

## Install

```bash
git clone https://github.com/theparkoursim-wq/dsign-reference "$HOME/.claude/skills/dsign-reference"
```

Then, in Claude Code:

```
/dsign-reference https://example.com
```

Without Claude: `node scripts/read.mjs https://example.com`. It needs Node 22 and Chrome, Edge or Chromium. There are no packages to install and no keys, and what it reads stays on your computer.

## What you get

`REFERENCE.md`, a picture of the page at each width, and `reference.json` with every box.

| Part | What it says |
|---|---|
| **Composition** | Each section and each piece with x, y, width × height at 1440, 768 and 390. Columns, gaps, margins, what sticks |
| **Foundations** | Colours by how much they are used, type styles, spaces, corners, shadows, variables, breakpoints |
| **Components** | Buttons, links, fields and cards. The mouse really goes over them; keyboard focus and pressed too |
| **Motion** | On load, when something comes into view, tied to the scroll, without end |
| **SEO** | Title, description, outline of headings, sharing card, alt texts, landmarks |
| **GEO** | How much of the text is there without JavaScript, structured data, which AI readers `robots.txt` turns away, `llms.txt` |

### Animations that no style sheet declares

A browser can list the animations made with CSS. It can't list those that a library like GSAP makes by writing a value on every frame. So this one looks at the page on every frame, from before it loads until the end of the scroll, and works out **from where to where, how long, how far apart and with which curve**:

```
article.stop ×4   translateY(80px) → none   809 ms, one every 121 ms   power3.out
div.train         none → translateX(1000px)   scroll 720 to 1440 px   linear
```

The code of that page says 800 ms, 120 ms and 1000 px. To tell what *follows* the scroll from what the scroll only *sets off*, it goes back to the middle of the movement and waits.

Each value says whether it was **declared** (exact) or **measured**. [The tests](tests/read.test.mjs) read [a page where every number is known](tests/fixture.html) and fail if a measured duration is more than 25 ms away.

## What it doesn't do

- **It doesn't copy pages.** It keeps the first letters of each text and how long it was, not the text. It doesn't save logos, fonts or pictures apart from its own screenshots. Bring your own.
- It never presses anything, so menus, dialogs, tabs and cookie notices stay as they are.
- It can't see inside a canvas, WebGL or a video. It gives their box.
- If a site turns programs away, it says so and stops.
- Movements that are interrupted or depend on chance are marked as such, without a curve.

## Others that do something near

[designlang](https://github.com/Manavarya09/design-extract) and [dembrandt](https://github.com/dembrandt/dembrandt) are better if you want design tokens for Tailwind, Figma or shadcn. [ai-website-cloner-template](https://github.com/JCodesMore/ai-website-cloner-template) rebuilds a page as a Next.js project. This one writes a description to build something of yours.

## Español

**Dale el enlace de una página que te guste y te describe de forma técnica todo su front end**, para usarlo en tus proyectos: composición con medidas exactas en ordenador, tableta y móvil, tipografía, colores, botones con sus estados, SEO, GEO y animaciones.

También mide las animaciones hechas con código, como las de GSAP, que ninguna hoja de estilos declara: de dónde a dónde van, cuánto duran, cada cuánto sale la siguiente y con qué curva.

Se instala con el comando de arriba y se usa con `/dsign-reference <enlace>`. No necesita claves ni paquetes, y lo que lee se queda en tu computador. No copia textos, logos ni fuentes: eso lo pones tú.

## License

MIT
