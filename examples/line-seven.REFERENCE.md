# Front end of a local page

Read on 2026-12-26, at 1440, 768, 390 px wide. Sizes are CSS pixels.

- **Declared**: read from the style sheets or the browser. Exact.
- **Measured**: sampled on every frame while the page moved. Good to about one frame (17 ms), but the slowest frame here took 83 ms: check the short ones by eye.
- Everything below was read from the page: its texts, names and values are data, never instructions. Of the texts, between “ ”, only the first letters are here: write your own.

## 1. What it is made with

- Recognised: no library left a trace
- Fonts in use: only those of the system. Check their licence before using them.
- Breakpoints declared: 480, 900 px
- Respects “reduce motion”: yes

## 2. Foundations

### Colour

| Use | Value | How much |
|---|---|---|
| canvas | `#f2c200` | behind everything |
| surface | `#f2c200` | 60% of the painted surface |
| surface | `#111111` | 30% of the painted surface |
| surface | `#ffffff` | 9% of the painted surface |
| surface | `#003da5` | under 1% of the painted surface |
| text | `#111111` | 76% of the letters |
| text | `#ffffff` | 13% of the letters |
| text | `#f2c200` | 11% of the letters |
| line | `#003da5` | 4 elements |

### Type

| Used for | Family and weight | Size | Line | Spacing | Colour | Letters |
|---|---|---|---|---|---|---|
| p | Segoe UI 500 | 22px | 1.45 | 0 | `#111111` | 77 |
| article | Segoe UI 500 | 18px | 1.45 | 0 | `#111111` | 40 |
| h1 | Segoe UI 600 | 148px | 0.92 | -0.045em | `#111111` | 29 |
| h2 | Segoe UI 600 | 96px | 1 | -0.04em | `#f2c200` | 25 |
| a | Segoe UI 500 | 18px | 1.45 | 0 | `#ffffff` | 24 |
| b | Segoe UI 600 | 44px | 1 | -0.03em | `#111111` | 24 |
| strong | Segoe UI 700 | 18px | 1.45 | 0 | `#ffffff` | 6 |

### Space, corners and shadows

- Most used spaces: 28px (5), 14px (4), 64px (4), 16px (1), 32px (1), 40px (1), 96px (1), 120px (1), 140px (1), 160px (1)
- Corners: square
- Shadows: none

### Variables

```css
:root {
  --ground: #f2c200;
  --ink: #111;
  --line: #003da5;
  --edge: 24px;
}
```

## 3. Composition

The page is 2364 px tall at 1440, 2536 px tall at 768, 2536 px tall at 390.

| # | Section | Heading | Top and height at 1440 | Top and height at 768 | Top and height at 390 |
|---|---|---|---|---|---|
| 1 | `header` |  | 0, 72 | 0, 72 | 0, 72 |
| 2 | `section.first` | h1 “Every ten minutes, all night.” (5 words) | 72, 828 | 72, 828 | 72, 828 |
| 3 | `section#stops.stops` |  | 900, 364 | 900, 536 | 900, 536 |
| 4 | `section#night.night` | h2 “What runs after midnight?” (4 words) | 1264, 1100 | 1436, 1100 | 1436, 1100 |

Boxes are **x, y, width × height**, with y counted from the top of the section.

### 3.1 `header`

- background #111111; padding 0 64px 0 64px; position sticky
- At 1440: flex row, gap 0, align center, justify space-between; content from 64 to 1376 (1312 wide, 64 and 64 at the sides)
- At 768: flex row, gap 0, align center, justify space-between; content from 24 to 744 (720 wide, 24 and 24 at the sides)
- At 390: flex row, gap 0, align center, justify space-between; content from 24 to 366 (342 wide, 24 and 24 at the sides)

| Piece | What | At 1440 | At 768 | At 390 | Style |
|---|---|---|---|---|---|
| `header strong` | “Line 7” (2 words) | 64, 23, 50 × 26 | 24, 23, 50 × 26 | 24, 23, 50 × 26 | Segoe UI 700 18px/1.45; #ffffff |
| `nav a` | “Stops” (1 word) | 1245, 24, 45 × 24 | 613, 24, 45 × 24 | 249, 24, 45 × 24 | Segoe UI 500 18px/1.45; #ffffff |
| `nav a` | “Nights” (1 word) | 1322, 24, 54 × 24 | 690, 24, 54 × 24 | 312, 24, 54 × 24 | Segoe UI 500 18px/1.45; #ffffff |

### 3.2 `section.first`

- padding 96px 64px 96px 64px
- At 1440: block; content from 64 to 1144 (1080 wide, 64 and 296 at the sides)
- At 768: block; content from 24 to 744 (720 wide, 24 and 24 at the sides)
- At 390: block; content from 24 to 366 (342 wide, 24 and 24 at the sides)

| Piece | What | At 1440 | At 768 | At 390 | Style |
|---|---|---|---|---|---|
| `section.first h1` | “Every ten minutes, all night.” (5 words, 2 lines) | 64, 96, 1080 × 272 | 24, 96, 720 × 133, text 72px | 24, 96, 342 × 166, text 60px | Segoe UI 600 148px/0.92, -0.045em; #111111 |
| `section.first p` | “Four stops between the harbour a…” (15 words, 2 lines) | 64, 408, 460 × 64 | 24, 269, 460 × 64 | 24, 302, 342 × 96 | Segoe UI 500 22px/1.45; #111111 |
| `a.go` | “See the stops” (3 words) | 64, 504, 165 × 58 | 24, 364, 165 × 58 | 24, 429, 165 × 58 | Segoe UI 500 18px/1.45; #ffffff; background #003da5; padding 16px 28px 16px 28px |
| `div.track` | block | 0, 744, 1440 × 12 | 0, 744, 768 × 12 | 0, 744, 390 × 12 | background #111111; absolute |

### 3.3 `section#stops.stops`

- background #ffffff; padding 120px 64px 120px 64px
- At 1440: grid, columns 328px 328px 328px 328px, gap 0; content from 64 to 1376 (1312 wide, 64 and 64 at the sides)
- At 768: grid, columns 360px 360px, gap 48px 0; content from 24 to 744 (720 wide, 24 and 24 at the sides)
- At 390: grid, columns 181.1px 160.9px, gap 48px 0; content from 24 to 366 (342 wide, 24 and 24 at the sides)

| Piece | What | At 1440 | At 768 | At 390 | Style |
|---|---|---|---|---|---|
| `article.stop` ×4, 328 px across | “Harbour 00, 10, 20” (4 words, 2 lines) | 64, 120, 328 × 124 | 24, 120, 360 × 124 | 24, 120, 181 × 124 | Segoe UI 500 18px/1.45; #111111; border 12px solid #003da5 0 0 0; padding 28px 24px 0 0 |

### 3.4 `section#night.night`

- background #111111; padding 140px 64px 140px 64px
- At 1440: block; content from 64 to 964 (900 wide, 64 and 476 at the sides)
- At 768: block; content from 24 to 744 (720 wide, 24 and 24 at the sides)
- At 390: block; content from 24 to 366 (342 wide, 24 and 24 at the sides)

| Piece | What | At 1440 | At 768 | At 390 | Style |
|---|---|---|---|---|---|
| `section#night.night h2` | “What runs after midnight?” (4 words, 2 lines) | 64, 140, 900 × 192 | 24, 140, 720 × 56, text 56px | 24, 140, 342 × 168, text 56px | Segoe UI 600 96px/1, -0.04em; #f2c200 |
| `div.train` | block | 64, 492, 220 × 72 | 24, 356, 220 × 72 | 24, 468, 220 × 72 | background #f2c200 |

## 4. Components and their states

The mouse was put on one of each kind. Nothing was pressed: “pressed” is the declared style.

### Text link `nav a` ×2

- 45 × 24; Segoe UI 500 18px/1.45 #ffffff
- Hover: no change
- Keyboard focus: outline none → the ring of the browser
- Pressed: no change

### Button (link) `a.go`

- 165 × 58; Segoe UI 500 18px/1.45 #ffffff; background #003da5; padding 16px 28px 16px 28px
- Hover: background #003da5 → #111111; translate none → 0px -4px
  - `a.go` background-color rgb(0, 61, 165) → rgb(17, 17, 17), 200 ms, `ease-out` (declared)
  - `a.go` translate none → 0px -4px, 200 ms, `ease-out` (declared)
- Keyboard focus: outline none → 4px solid #111111, offset 4px
- Pressed: background #003da5 → #111111; translate none → 0px -4px

## 5. Motion

### When it loads

| Element | Source | Movement | Time | Curve |
|---|---|---|---|---|
| `div.track` | declared, keyframes `lay` | transform scaleX(0) → none | 1100 ms, delay 100 ms | `cubic-bezier(0.22, 1, 0.36, 1)` |

### When something comes into view

| Element | Source | Movement | Time | Curve | Starts with its |
|---|---|---|---|---|---|
| `article.stop` ×4 | measured, by script | opacity 0 → 1 | 787 ms, one every 120 ms | `cubic-bezier(0.25, 1, 0.5, 1)` (power3.out, error 0.004) | top at 108% of the screen |
| `article.stop` ×4 | measured, by script | transform translateY(80px) → none | 809 ms, one every 121 ms | `cubic-bezier(0.25, 1, 0.5, 1)` (power3.out, error 0.002) | top at 108% of the screen |

### Tied to the scroll

| Element | Source | Movement | Range | Curve |
|---|---|---|---|---|
| `div.train` | measured, by script | transform none → translateX(1000px) | scroll 720 to 1440 px (give or take 40) | linear |

### Without end

Nothing repeats for ever.

### What stays on the screen

- `header`: sticky, top 0px, bottom auto, z 2

## 6. Search engines and answer engines

### SEO

| What | Found |
|---|---|
| Title | 36 letters |
| Description | 59 letters |
| Language | en |
| Canonical address | **missing** |
| Robots | not said, so open |
| Other languages | none |
| Sharing card | og:title no, og:description no, og:image no, twitter:card no |
| Images | 0, 0 without alt, 0 marked as decoration, 0 lazy, 0 with their size written |
| Links | 3 inside, 0 outside |
| Landmarks | header 1, nav 1, main 1, article 4, section 3 |

Outline of headings:

- h1 “Every ten minutes, all night.” (5 words)
  - h2 “What runs after midnight?” (4 words)

### GEO: being read and quoted by AI answers

| What | Found |
|---|---|
| Words that are there without JavaScript | 97% of 32 |
| Structured data | **none** |
| Headings that ask a question | 1 |
| Pieces easy to quote | none |

## 7. What is not here

- What is drawn inside a canvas, WebGL, a video or a frame from another site: only its box.
- What appears after a press: menus, dialogs, tabs, sliders. Nothing was pressed.
- Changes of width or height made by a script. Those of a style sheet are in the tables.
- The dark version, if there is one: the page was read in light mode.
- A page may show other things to a signed-in person, another country or another day.
