# Taylor-Polynome app — implementation plan

`apps/taylor_demo.html` · Math I section of `teaching.html` (last card, after
the Fourier app) · preview `images/apps/taylor_demo.png` (1440×900).

> **Update 2026-12-11:** Ordner n extended 0–8 → **0–20**. Coefficients stay
> analytic (closed form per preset); FACT/SUP extended, `sup(k)` composes
> multi-digit superscripts (x²⁰), term colors cycle a 9-color palette
> (`termColor(k)`), fmtNum gained a small-value scientific branch (e.g.
> c₂₀ of eˣ = 4,15 × 10⁻¹⁸). Verified: all 5 preset c(k,a) vs. independent
> Cauchy-integral derivatives, k = 0…20, rel. err. ≤ 5×10⁻⁸.

## Goal

One interactive idea: **Tₙ(x) = Σₖ₌₀ⁿ f⁽ᵏ⁾(a)/k!·(x−a)ᵏ approximates f locally
around a point a you can move.** The user builds the polynomial term by term,
sees each term alone, and sees where the approximation holds (remainder
shading) and where it breaks.

## Conventions (shared with the other Math I/II apps)

- Single self-contained HTML file, German UI, `../css/math1.css` tokens.
- Light default, dark theme via `data-theme="dark"` + `math1-theme`
  localStorage key; JS reads `--c-*` tokens for SVG colours.
- Layout: `#left` 400 px sidebar (topbar, h1+formula, intro, cards, callout),
  `#right` two stacked plot cards (main plot + term-bar panel), same CSS
  patterns as `apps/fourier_demo.html`.
- a11y: `aria-live` announcer, `role="img"` + labels on plots, `aria-pressed`
  on preset buttons, `focus-visible` styles from math1.css.

## Presets

| id    | label     | f(x)      | default window     | a-range      | x-ticks  | cₖ = f⁽ᵏ⁾(a)/k!                |
|-------|-----------|-----------|--------------------|--------------|----------|--------------------------------|
| exp   | eˣ        | eˣ        | [−3, 3]            | [−3, 3]      | numeric  | eᵃ/k!                          |
| sin   | sin x     | sin       | [−2π, 2π]          | [−2π, 2π]    | π/2-grid | sin(a + kπ/2)/k!               |
| cos   | cos x     | cos       | [−2π, 2π]          | [−2π, 2π]    | π/2-grid | cos(a + kπ/2)/k!               |
| ln    | ln(1+x)   | ln(1+x)   | [−0.9, 4]          | [−0.95, 4]   | numeric  | k=0: ln(1+a); k≥1: (−1)ᵏ⁺¹/(k(1+a)ᵏ) |
| inv   | 1/(1+x)   | 1/(1+x)   | [−0.8, 3]          | [−0.9, 3]    | numeric  | (−1)ᵏ/(1+a)ᵏ⁺¹                 |

All derivatives **analytic** per preset (closed form, exact — no numeric
differentiation). `a` is clamped to its range (keeps ln/inv off their pole).

## State

```
cfg   = { fn: 'exp', n: 3, a: 0 }
view  = { x0, x1 }                      // x-only window; y auto-scales
termsOn = Set<k>                        // which term curves are visible
hoverK  = k | null                      // hovered term bar
drag    = { kind: 'a' | 'pan', … }
```

## Layout (1440×900)

- **Left sidebar**
  - h1 „Taylor-Polynome", formula line 1: `f(x) = Tₙ(x) + Rₙ(x)`, line 2 (def):
    `Tₙ(x) = Σ f⁽ᵏ⁾(a)/k! · (x−a)ᵏ`
  - Preset card (3-column `preset-grid`, 5 `mode-btn`s)
  - Parameter card: Ordner n (slider 0–8, default 3), Entwicklungspunkt a
    (slider, range set per preset)
  - Info card (`.r-row`s): f(a), f′(a), f″(a), max |Rₙ| im Fenster
  - Callout: interaction help (zoom/pan/reset, bar click, remainder shading)
- **Right**
  - Main plot card: label „Funktion und Taylor-Polynom" + `⟲` reset button;
    plot: f (dark, 2.2 px), Tₙ (red, 2 px), term curves (1.6 px, palette
    colour per k), remainder fill (red, 12 % opacity), vertical dashed line +
    dot at (a, f(a)) = draggable development point; legend below.
  - Term-bar card: one slot per k = 0…n, bar height cₖ (auto-scaled, zero
    line + dashed ±1 grid), zero-stub always visible, k labels below; click
    toggles the term curve; hover = tooltip with k, cₖ and the term formula
    + temporary curve in the main plot.

## Term colours (9, theme-independent)

`#4e79a7 #59a14f #e15759 #f28e2b #b07aa1 #76b7b2 #edc948 #ff9da7 #9c755f`
(bar k and its curve share a colour).

## Interactions

- Preset click: reset view to preset window, clamp a, clear `termsOn`.
- n slider: 0–8; hidden terms above n are dropped.
- a: slider or drag the dot on the curve (pointerdown within 16 px of the dot
  → `drag.kind='a'`; otherwise pointerdown starts a horizontal pan).
- Wheel: x-only zoom centred on the cursor (factor e^(0.0012·deltaY)), span
  clamped to [span₀/60, span₀·6]; drag: pan x. `⟲` resets the view.
- Y-range: auto from f over the visible x window (8 % padding), sampled with
  |y| > 1e6 filtered (pole protection); curves clipped via `<clipPath>`.
- Path builder skips non-finite points (gap handling for poles).

## Numerics

- `coeffs()`: analytic cₖ for k = 0…n; Horner for Tₙ(x); `termAt(k,x)`.
- max |Rₙ|: 400-point sample over the visible window.
- f⁽ᵏ⁾(a) for the info card = cₖ·k! (independent of n).
- Formatting: German comma (`fmtNum`, 3 decimals; ≥1000 → 2 significant
  exponent).

## Build steps (commits)

1. Skeleton + theme + core plot (f, Tₙ, remainder) + presets + n/a sliders +
   info card.
2. a-drag marker, wheel zoom / drag pan / reset, term-bar panel with
   click-to-toggle + hover tooltip.
3. Polish (a11y, dark mode, legend), screenshot, teaching.html card, push.

## Test checklist

- [ ] All 5 presets render; a clamped (ln/inv never cross the pole)
- [ ] Drag dot moves a (plot + slider + info update together)
- [ ] n=0…8: bars, curves, info all consistent; n=0 → constant line
- [ ] Bar click toggles curve; hover shows tooltip + term curve
- [ ] Zoom in on eˣ at a=0, n=3: remainder → 0 near a, grows with |x−a|
- [ ] inv preset: zoom toward x=−1, no crash, gap handled
- [ ] sin preset: π tick labels correct; a = π/2 → c₁ = 0, c₂ = −1/2…
- [ ] Dark mode + 1440×900 screenshot + `node --check`

## Backlog (v2)

- Restglied-Explorer mode: ε slider, Lagrange bound M·|x−a|ⁿ⁺¹/(n+1)! curve,
  guaranteed-accuracy interval highlighted.
- „Eine Ableitung nach der anderen" step-by-step animation.
- More presets (sinh/cosh, √x, erf).
