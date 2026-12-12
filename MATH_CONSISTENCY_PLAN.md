# Math I/II Konsistenz — Implementation plan

Two cases in one plan:

- **Case 1:** fixes from the read-only code review of the six Math I apps
  (reviewer: background agent, 2026-12-11; all findings verified by
  re-derivation / entity decoding / numeric re-check)
- **Case 2:** design migration of the four Math II apps to the current
  `math1.css` design system with first-class light/dark theming
  (already implemented + reviewed; remaining items listed)

Branch `main`. No changes to math/physics content, no translations, no
layout redesigns — visual-layer and correctness fixes only.

---

## Case 1 — Math I apps: review findings & fix plan

Files: `apps/euler_demo.html`, `apps/mandelbrot_demo.html`,
`apps/binomial_spektrum.html`, `apps/fourier_demo.html`,
`apps/taylor_demo.html`, `apps/taylor_pes_demo.html`, `teaching.html`.

Per-app verdict from the review: fourier = problem app (1 critical + 2
major + 3 minor); taylor_demo = 1 major (fixed) + 3 minor;
taylor_pes_demo = cleanest (1 dead-code minor); euler/mandelbrot/binomial
= functionally clean (2+1+2 minor). All 12 script blocks pass
`node --check`; all ids resolve; all math re-verified numerically.

### P0 — done before plan (applied, verified)

| # | file:line | finding | fix | verification |
|---|-----------|---------|-----|--------------|
| 1 | fourier_demo.html:884 | **Critical:** `dftFromDrawn()` computed aₙ/bₙ without the factor 2 — every hand-drawn curve showed **half** the true coefficients (a pure cosine gave a₁ = 0.5). Trapezoidal estimate over the 2 sampled periods is (1/T)·Δt·Σ = **2/(M−1)·Σ** with Δt = 2T/(M−1); the DC line was the only correct one. | `an[n-1] = 2*ac/(M-1)`, `bn[n-1] = 2*bc/(M-1)` | node re-derivation + numeric test: f = cos → a₁ = 1.000000 (was 0.500000), b₁ ≈ 0; f = sin → b₁ = 1.000000 |
| 4 | taylor_demo.html:100 | **Major:** exp preset button read **eᵐ** (`&#7504;` = U+1D50 superscript-m, wrong codepoint) instead of eˣ | `&#7504;` → `&#739;` (ˣ, U+02E3) | decoded codepoints; matches preset label `'eˣ'`, announce text, teaching card |

### P1 — Major (fix next, ~1 h total)

**F2. fourier_demo — Satisfaction mode desyncs N / plot / audio on start.**
`startSatisfaction()` (lines 469–500): `applyPreset('sawtooth')` renders
with the *old* N, only afterwards `cfg.N = 12` + slider, no re-render.
→ Fix: set `cfg.N` **before** `applyPreset` (or `renderAll()` after line
479). Verify: slider says 12, plot shows 12 harmonics, audio loop
(`n = 1..cfg.N`, line 586) synthesises 12.

**F3. fourier_demo — Satisfaction mode destroys the user's waveform on stop.**
`stopSatisfaction()` (lines 502–538) restores only `cfg.N` + slider;
`an`/`bn`/`activePreset` stay sawtooth and are never re-rendered — the
user's coefficients (overwritten at line 899, `drawn = null`) are lost.
→ Fix: snapshot `{an, bn, activePreset, N}` at start; restore all four +
`renderAll()` at stop. Verify: draw/edit a curve → Satisfaction on → off
→ original coefficients, preset button state, and plot restored.

**F5. a11y — interactive plots are pointer-only and hidden from AT.**
`role="img"` on interactive containers + no `tabindex`, no keyboard path:
- fourier_demo.html:217 `#fplot` (drag-to-draw), :227 `#cplot` (draggable bars)
- taylor_demo.html:155 `#mainplot` (pan/zoom), :166 `#termsplot` (click toggles)
- taylor_pes_demo.html:184 `#mainplot`, :196 `#termsplot`
→ Fix: drop `role="img"` from the interactive layers (keep it on static
layers), add `tabindex="0"`, keyboard: arrows = adjust aₙ/bₙ (cplot) /
pan + zoom (mainplot), Enter/Space = toggle term (termsplot); aria-live
announcements already exist in the taylor apps, extend to fourier.
Scope guard: keyboard support for *drawing* in fplot is not required in
v1 — the mode must at least be reachable, with a visible
„Zeichnen ist mausgesteuert" note if drawing stays pointer-only.

### P2 — Minor (fix in the same pass, ~2 h)

| # | file:line | fix |
|---|-----------|-----|
| F6 | fourier_demo.html:1127–1146 | clamp cplot tooltip: `bgX = Math.max(L, Math.min(bgX, R - textWidth))` (taylor apps already clamp, :549) |
| F7 | fourier_demo.html:429,1299,1341 | `freq-val` + cplot tooltip: route through one German-comma helper (app's own `fmtNum` pattern) |
| F8 | taylor_demo.html:481 | `termText` factor `(x − 1,25)`: `cfg.a.toFixed(2).replace('.', ',')` |
| F9 | taylor_demo.html:326 | `fmtTick` \|v\| ≥ 1000: „1×10ⁿ" (reuse the `fmtNum` superscript digits) instead of ASCII `1e+3` |
| F10 | taylor_demo.html:330–344 | `piTicks()`: generate m from the current view span (or fall back to `niceTicks`) — today some zoom ranges get **zero** x-ticks |
| F11 | mandelbrot_demo.html:126,128 | static `iter-val` „300" → „200"; add `value` to `iter-sl` matching `iterToSlider(200)` |
| F12 | binomial_spektrum.html:641–654 | `setMode` into a preset mode with no same-n preset: keep user's n (clamp to available range) or announce the snap |
| F13 | euler_demo.html:250,257,264 | clamp horizontal gridline extents to `aX + (mid - aX - 2)` so ±0.5/±1 lines don't cross the Re/Im divider |
| F14 | euler_demo.html:270 | Im label: `y = Math.max(F, aY - ext)` (clips at top edge on tall/narrow) |
| F15 | taylor_demo.html:159, taylor_pes_demo.html:188 | legend swatch `#4e79a7` → token `--c-term` (declare in `css/math1.css` or per-app :root, both themes) |
| F16 | fourier_demo.html:87–88 | `#satisfaction-btn`/`#more-btn`: tokens + pairing ≥ 4.5 : 1 (currently gold-on-crimson ≈ 3.6 : 1) |
| F17 | taylor_pes_demo.html:689 | delete dead loop (line 697 reassigns `termsOn = new Set()` immediately after) |
| F18 | euler 495–501, mandelbrot 537/547/790/794 | cross-app decimal unification: German comma for all user-visible readouts (dots allowed inside SVG path data only) |

### P1/P2 status (implemented 2026-12-12, CDP-verified)

- **F2:** done — `startSatisfaction()` locks `cfg.N = 12` (slider +
  `aria-valuenow`) **before** `applyPreset('sawtooth')`, so slider, plot
  and audio loop all agree at start. Verified: N=12, b₁ = 0,6366, 12 bars.
- **F3:** **dropped by decision** (user: do not restore the user's
  waveform after stop). `savedN` removed entirely; `stopSatisfaction()`
  resets the button aria state and calls `renderAll()` so the UI is
  consistent with the now-active sawtooth state.
- **F6–F18:** all done, with per-app verification values in the test
  battery (`fix_test.js`: 26/27 pass — the one ✗ is a wrong test
  premise: the π-wide view intentionally shows π·k labels, the ×10ⁿ
  path applies to non-π presets).
- **F5:** out of scope by decision (see Decisions).

### P3 — Nits (take while in the file, no dedicated pass)

**All seven done 2026-12-12** (one commit): `lang="de"` on the three
German course sections of `teaching.html` (the NQE section keeps the
page-level `en`); card wording aligned to the app (slider is the DC
component: „Gleichanteil a₀/2 (Mittelwert)"); `#satisfaction-btn`
`aria-label` („Sägezahn mit der Melodie von Satisfaction (Benny
Benassi) abspielen"); freq-slider label `omega_0` → `ω₀`; mandelbrot
worker blob URL revoked on `beforeunload`; euler phi slider
`max="6.28319"`; duplicate `.lg` rules in binomial merged. CDP smoke
test: all five touched pages load clean, no console errors.


- `teaching.html:2` `lang="en"` on a page whose course sections are German →
  `lang="de"` on the two German `course-section` divs (keep page-level en
  for the English nav) — or simply set the course sections' `lang`.
- `teaching.html:125` card says „Mittelwert **a₀**" but the app defines
  a₀ = 2·Mittelwert (series uses a₀/2) → align wording (e.g. „Mittelwert
  a₀/2").
- fourier_demo.html:203–204 „SATISFACTION"/„MORE!" → German labels
  („Satisfaction!" is fine as a song reference *only if* kept — decision:
  keep the button text, add German `aria-label`s); `#satisfaction-btn`
  missing `aria-label`.
- fourier_demo.html:174 `aria-label="Grundfrequenz omega_0 …"` → „ω₀".
- mandelbrot_demo.html:361 revoke worker blob URL on unload.
- euler_demo.html:86 phi slider `max="6.2832"` → `6.28319`.
- binomial_spektrum.html:57–58 merge duplicate `.lg` rules.
- **Not fixed** (documented, harmless): mandelbrot worker smooth-escape
  offset +1 (constant colour-phase shift); cycle detection only fires on
  power-of-two periods (performance, not correctness).

### Case 1 verification

- `node --check` on every touched script.
- fourier: draw a pure cosine/sine in fplot, read a₁/b₁ bars = 1,00;
  Satisfaction round-trip test (F2/F3); `--dump-dom` for readouts.
- taylor: `--dump-dom` at zoomed views (F10), screenshot tooltip (F6).
- 1440×900 screenshots of the four touched apps, light + dark.
- No new hardcoded colors (only tokens).

---

## Case 2 — Math II apps: design migration (as-built + remaining)

Files: `apps/matrix_demo.html`, `apps/eigen_demo.html`,
`apps/inner_product_demo.html`, `apps/kinetics_demo.html` + 4 preview
PNGs. Requirement: full light/dark theming per the `math1.css` design
system (light default, shared `math1-theme` localStorage key, pre-paint
script, topbar, `readPalette()`/`setTheme()`, full re-render on switch).

### As-built (implemented by migration agent, 2026-12-11)

| app | change | plot tokens (light / dark) |
|-----|--------|---------------------------|
| matrix_demo | full rewrite (619 ln) | `--c-col1/col2/pos/neg/zero/tgridx/tgridy` (blue/orange/green/red/gold families; dark = previous hues) |
| eigen_demo | full rewrite (841 ln) | `--c-v/av/pos/neg/gold` |
| inner_product_demo | targeted edits; **4.57 MB inlined Plotly byte-identical** (divergence verified to start exactly at the app palette block) | `--c-f/g/gold/pos/neg/plotbg/zero/axline` + theme-specific rgba edge tokens |
| kinetics_demo | full rewrite (1371 ln); mechanism builder, RK45, validation, German messages preserved verbatim | `--c-sp1…sp5` + `--c-pos/neg/gold`; `SPECIES_COLORS` rebuilt from tokens in `readPalette()` |

All four: pre-paint script, `math1.css` link, topbar (back-link +
`☾ Dunkel`/`☀ Hell`), `setTheme()` → palette reload → full redraw
(`render()` / `update()` re-Plotly / `renderAll()+drawPlot()`).

### P0 — critical runtime bug found in the kinetics rewrite (fixed + verified 2026-12-12)

**kinetics_demo: `Simulieren` froze the tab — infinite loop in `integrate()`.**
The rewrite changed the error-norm call from the original
`errNorm(res.err, y, res.yNew, atol, rtol)` (5 args, correct in HEAD) to
`errNorm(res.err, res.yNew, atol, rtol)` (4 args — the current state `y`
was dropped). With the shift, the `rtol` parameter was `undefined`, so
`sc = atol + rtol·max(|y|,|yNew|)` was NaN, `norm` was NaN for **every**
step, every step was rejected, and — because `NaN > 0` is false — the
step-size factor became `0.9·5 = 4.5`: `h` grew to the `tEnd − t` clamp,
`steps` never incremented (only accepted steps count), `t` never advanced,
and `MAX_STEPS` (which also counts accepted steps only) never triggered.
→ **Every click of „Simulieren“ hung the tab forever** (renderer at 100 %
CPU; this also explains the hung screenshot attempts during this session).
Fix: restore the `y` argument. Verified: old call site → NaN norm;
fixed call site → finite; decay preset vs `A = e^(−0.5t)`: max err
6.9×10⁻⁸; consec preset vs `A = e^(−0.5t)`, `B = (5/3)(e^(−0.2t) −
e^(−0.5t))`, `C = 1−A−B`: max err 7.3×10⁻⁸; all 5 presets terminate in
0–6 ms, finite, mass conserved.
Note: the structural feature-preservation diff cannot catch this — it was
found by **numeric** verification (watchdog on `dpStep` call count).

### Independent review (done)

- **Feature-preservation diff** (old vs new, per app): element ids,
  function names, event types, `getElementById` targets — **nothing
  lost**; only gains are `theme-btn` + `readPalette`/`rgba`/`setTheme`.
  (Structural check only — the kinetics bug above shows the rewrite also
  needed a numeric audit, which is now done for the one app with an
  iterative solver.)
- `node --check` on all extracted scripts (app code; plotly blob skipped).
- No `#hex` left in any app's JS (CSS token declarations excepted).
- Every `--c-*` read in JS is declared for **both** light and dark
  (app `:root` blocks or `math1.css`).
- Screenshots 1440×900: light for all 4 + dark (forced) for matrix —
  all on-design; dark mode reproduces the previous dark palette;
  inner_product's two Plotly charts render with the light token palette.

### Remaining

| item | detail | status |
|------|--------|--------|
| R1 | Regenerate `images/apps/{matrix,eigen,inner_product,kinetics}_demo.png` in the new default (light) theme — committed previews show the old dark-only design (no topbar). kinetics preview must show the **simulated** A→B→C (preset `consec`) state, like the old preview. | done (kinetics via CDP — the app's rAF spin hangs `--virtual-time-budget`) |
| R2 | `teaching.html` Math II cards: text unchanged (descriptions stay accurate); only the preview images change. | no edit needed |
| R3 | Commit + push. | done (6 commits through `94075c9`) |

### Suggested commit layout (both cases together)

1. `fourier_demo: fix drawn-curve DFT factor 2; satisfaction save/restore; tooltip/format` (P0#1 + F2/F3/F6/F7/F16)
2. `taylor apps + teaching: eˣ glyph, comma formatting, tick fixes, legend token, dead code` (P0#4 + F8–F10, F15, F17, nits)
3. `euler/mandelbrot/binomial: review fixes` (F11–F14, F18, nits)
4. `math II apps: migrate to math1.css design system with light/dark theming` (4 apps + 4 previews)
5. `rotation_demo: solids of revolution app (3-D, Scheiben/Schalen, Abrollen-sweep)` (app + preview + teaching card + ROTATION_DEMO_PLAN.md)

**Actual (per 2026-12-11 decision „commit what is done"):** 6 commits —
1 `fourier_demo: fix drawn-curve DFT` (P0#1 only); 2 `taylor_demo: eˣ
glyph` (P0#4 only); 3 `math II apps: migrate to math1.css design system`
(matrix, eigen, inner_product + their previews, kinetics app); 4
`kinetics_demo: fix errNorm arg shift — Simulieren froze the tab` (the P0
above + the new light kinetics preview); 5 `rotation_demo: solids of
revolution app` (app + preview + teaching card + ROTATION_DEMO_PLAN.md);
6 `docs: review plan` (MATH_CONSISTENCY_PLAN.md). F2/F3/F6/F7/F16 and
F8–F10/F15/F17 are **not** in these commits (follow-up); the original
commit 3 (euler/mandelbrot/binomial) is deferred entirely with the P1–P3
work. Math I card order on the teaching page (user request): euler,
mandelbrot, binomial, **rotation, taylor, taylor_pes, fourier**.

### Workstream note — rotation_demo (built in parallel, verified)

`apps/rotation_demo.html` (1199 ln, no libraries) implemented per
`ROTATION_DEMO_PLAN.md`; built + reviewed 2026-12-11. Independent
verification: `node --check` OK; no hex/eval in JS; pre-paint + topbar +
tokens (light **and** dark) all present; all readout values re-derived
independently — V: sin 4.9348 (π²/2), sin-y 19.7392 (2π²), par 40.2124
(12.8π), √x 25.1327 (8π), **Gauß 3.9372** (= π√(π/2)·erf(2√2); the plan's
earlier "3,9380" was a rounding slip — fixed in ROTATION_DEMO_PLAN.md),
lorentz 2.4522; surface-area readouts match the documented method
(Simpson n=200 + central-diff f′) to ≤0.05 % (worst case √x at the
derivative singularity, expected).

Each commit: `node --check` clean, screenshots in the commit message
evidence list where applicable.

---

## Case 3 — mobile compatibility (tested + fixed 2026-12-12)

**Test matrix:** CDP device emulation, 4 devices (iPhone 14 390×844@3x,
iPhone SE 375×667@2x, landscape 844×390, iPad 768×1024) × 11 apps
(euler, mandelbrot, binomial, rotation, taylor, taylor_pes, fourier,
matrix, eigen, inner_product, kinetics). Per run: console errors /
uncaught exceptions, horizontal overflow
(`scrollWidth > innerWidth`), `#left`/`#right` widths, full-page
screenshot at phone portrait.

**Finding:** five apps (binomial, rotation, taylor, taylor_pes, fourier)
already had the `@media (max-width: 820px)` stacking query and were
clean. The other **six** (euler, mandelbrot, matrix, eigen,
inner_product, kinetics) had none — on phones only the full-width
control sidebar was visible; the plot area was squeezed to ~0 px.

**Fixes (all in the apps' own `<style>` blocks, same pattern as the five
existing apps):**

1. Standard stacking block: `body { flex-direction: column; height:
   auto; overflow: auto; }`, `#left` full-width with bottom border,
   `#right` fixed height (620 px matrix/eigen/euler, 640 px
   mandelbrot/inner_product/kinetics).
2. `#right { flex: none; … }` in that block — `math1.css` gives `#right`
   `flex: 1` (basis 0), which overrides an explicit `height` in the
   auto-height column flex and collapsed the plot to 150 px (euler,
   matrix, eigen), 0 px (kinetics), or distorted the mandelbrot grid.
   The five pre-existing stacked apps self-size from their content and
   were left untouched.
3. **mandelbrot, mobile only:** `#cscale { grid-column: 1 / -1;
   grid-row: 3; }` — the ramp + swatch + legend need the full width, and
   the explicit `grid-row` keeps it out of a 4th auto row (an
   auto-placed spacer div occupies row 3 / col 1). Plus `drawScale()`:
   the ramp width is now measured
   (`bw = max(90, w − legendW − 74)`) instead of a hardcoded 250 px
   reservation, so the legend fits at any canvas width (desktop and
   mobile alike).

**Result:** 44/44 runs clean (no overflow, no JS errors, all plots at
full stacked width); plot-area heights verified per app (euler/matrix/
eigen 620 px, mandelbrot view 500 px, inner_product 2 × 320 px,
kinetics 640 px). Desktop functional battery re-run: 26/27 (same
known wrong-premise ✗). Full-page 390×844 screenshots checked for all
six fixed apps (German commas visible in all readouts).

---

## Decisions (2026-12-11, user)

1. **Scope:** commit what is done (Case 2 migration + previews, rotation
   app, P0 fixes, teaching cards, both plans). **P1–P3 remain a
   follow-up** — not implemented.
2. **SATISFACTION/MORE! labels:** stay English.
3. **F5 keyboard support:** explicitly out of scope (user: „don't care
   about keyboard support") — the a11y item stays documented in this
   plan, no code change.
4. **Previews:** light theme (matches the light teaching page and the
   new app default).
5. **German decimals:** user extended the rule (2026-12-12) — **all**
   German apps (Math I *and* Math II) use the comma for user-visible
   decimals: readouts, slider labels, axis ticks, error messages,
   exp-mantissas. Dots stay allowed inside SVG path data only.
6. **F3:** no waveform restore after Satisfaction stop (see P1/P2
   status).

## Follow-up commits (2026-12-12 session)

7. `math I (fourier, taylor, taylor_pes, binomial): P2 cosmetic fixes + German commas` (F6, F7, F8–F10, F12, F15, F16, F17, F18 + F2 start-sync)
8. `euler/mandelbrot: review fixes (F11, F13–F14, F18) + mobile stacking` (incl. cscale measured ramp width)
9. `math II apps: German commas + mobile stacking` (matrix, eigen, inner_product, kinetics)
10. `docs: P1/P2 done, mobile compatibility section` (this file)
11. `P3 nits: all seven` (teaching, fourier ×2, mandelbrot, euler,
    binomial + this file)

## Follow-up work (remaining)

- **F5** keyboard access — out of scope by decision; stays documented.
- **mandelbrot** worker smooth-escape offset +1 and power-of-two-only
  cycle detection — documented, deliberately not fixed.
- Anything else: re-run the CDP batteries (desktop `fix_test.js`, mobile
  `mobile_test.js` pattern in the session tmp) after touching an app.
