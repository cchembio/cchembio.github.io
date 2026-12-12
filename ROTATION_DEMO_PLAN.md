# Rotationskörper app — implementation plan

`apps/rotation_demo.html` · Math I section of `teaching.html` (card after the
`taylor_pes_demo` card) · preview `images/apps/rotation_demo.png` (1440×900).

## Goal

One interactive idea: **rotating the region under f on [a, b] around an axis
produces a solid of revolution, and its volume is one integral.** The user
types a function, chooses the interval and the rotation axis, and sees the
body in an orbitable 3-D view — cross-section disks / cylindrical shells
made visible, and the volume computed live while the integration
"unrolls" across the interval.

## Modes (mode-btns, aria-pressed)

- **x-Achse (Scheiben-Methode)** — default: V = π ∫ₐᵇ f(x)² dx.
  Cross-section at x₀: disk, radius |f(x₀)|.
- **y-Achse (Schalen-Methode)**: V = 2π ∫ₐᵇ x·f(x) dx.
  Cross-section at x₀: thin cylindrical shell, radius x₀, height f(x₀).
  Extra readout: Pappus check V = 2π·x̄·A with centroid x̄ = ∫x·f / ∫f.
- Convention f ≥ 0 on [a, b]; if f crosses 0, use radius |f| and show a
  warning row ("f wechselt das Vorzeichen — Radius = |f(x)|").

## Function input

- Text input + **Übernehmen** button. On parse error: German error line,
  keep the last good function. Live re-parse on Übernehmen only (no
  per-keystroke surprises).
- Presets (mode-btn grid, each also sets its interval):
  | preset | f(x) | [a, b] |
  |---|---|---|
  | sin x | sin(x) | 0 … π  (**default**) |
  | Parabel | x²/4 | 0 … 4 |
  | Wurzel | sqrt(x) | 0 … 4 |
  | Gauß | exp(−x²) | −2 … 2 |
  | Lorentz | 1/(1+x²) | 0 … 4 |
- Parser: small hand-written recursive-descent parser (NO `eval`/`Function`):
  numbers, `x`, constants `pi`, `e`; `+ − * / ^` (`^` right-assoc), unary
  minus, parentheses; functions `sin cos tan sqrt abs exp ln log`;
  implicit multiplication (`2x`, `3sin(x)`, `x(x+1)`, `(x+1)(x-1)`, `2pi`).
  Errors: German messages (z. B. „Unerwartetes Zeichen", „Klammer nicht
  geschlossen", „Unbekannte Funktion").

## Interval

- Sliders `a` and `b` over [−3, 6], step 0.01, enforced b ≥ a + 0.1
  (moving a up drags b along; moving b down drags a along).
- Readout "Intervall [a, b]" with German commas.

## 3-D view (canvas, self-contained renderer, no library)

Surface of revolution, unified parametrization — a ring per xᵢ, θ per
segment:
- x-mode world point: (x, r cosθ, r sinθ),  r = |f(x)|
- y-mode world point: (x cosθ, x sinθ, |f(x)|)   (radius x, height f)

Mesh: Nx = 48 rings × Nθ = 28 segments.

Caps (so the body is closed):
- x-mode: end disks at x = a and x = b (radius |f|), skipped if r ≈ 0.
- y-mode: bottom annulus at z = 0 spanning x ∈ [a, b] (disk if a ≤ 0.001);
  vertical end walls: inner cylinder at x = a if a > 0 and f(a) > 0,
  outer cylinder at x = b if f(b) > 0.

Rendering: painter's algorithm (sort quads by mean camera depth), flat
Lambert shading from a fixed light direction, body color from theme token;
silhouette edges optional (skip if noisy). Camera: orbit via drag
(azimuth + elevation, elevation clamped to ±85°), wheel zoom, ⟲ reset
button — same interaction feel as the taylor apps' main plot.

On the surface: the generating curve as a bold highlight polyline
(θ = 0 line of the mesh); the rotation axis as a dashed line with arrow
tip + label ("x" or "y").

Cross-section at x₀ (slider, or the sweep position):
- x-mode: translucent disk (polygon of 32 projected points) + radius line
  + label "r = f(x₀) = …".
- y-mode: translucent cylindrical shell (two rings + side quads, thin
  band x₀ … x₀+Δx) + label.

**Sweep (the money feature):** ▶ Abrollen button animates x from a to b:
the mesh is rebuilt only over [a, x_s] (body literally grows ring by
ring — in y-mode the shells stack up exactly like the Riemann sum), the
cross-section follows the front, and the volume readout integrates live:
V(x_s) = π ∫ₐ^{x_s} f²  /  2π ∫ₐ^{x_s} x·f.
Slider "Position x₀" scrubs the same thing manually; play/pause toggle;
`prefers-reduced-motion: reduce` → no auto-animation (scrub only).

## 2-D inset (SVG, theme-aware, bottom card)

The f curve, shaded region on [a, b], both axes, and at x₀: the current
disk (dashed circle centered (x₀, 0), radius f(x₀)) in x-mode, or the thin
shell rectangle + dashed "cylinder" ellipse of radius x₀ in y-mode.
This is the classic textbook figure, synced with the 3-D front.

## Readouts ("Werte" card)

- **V** (big) with the current formula text (Scheiben/Schalen).
- Fläche A = ∫ₐᵇ f dx · Oberfläche = 2π ∫ₐᵇ |f|√(1+f′²) dx ·
  x̄ (Schwerpunkt; Pappus line 2π·x̄·A in y-mode) · max |f|.
- Status row: "f ≥ 0 auf [a, b]" ✓ / sign warning ⚠.
- Numerics: Simpson, n = 200 (f′ central difference).
- **Check values** (must match in test):
  - sin(x) [0, π]:  V_x = π²/2 ≈ 4,9348 · V_y = 2π² ≈ 19,7392
  - x²/4 [0, 4]:    V_x = 12,8π ≈ 40,2124
  - Gauß exp(−x²) [−2, 2]: V_x = π·√(π/2)·erf(2√2) ≈ 3,9372
  - Wurzel √x [0, 4]: V_x = 8π ≈ 25,1327

## Design system

`css/math1.css` + app tokens in `<style>` under `:root` and
`:root[data-theme="dark"]`: `--c-solid`, `--c-solid-edge`, `--c-curve`,
`--c-disk`, `--c-axis`. Pre-paint theme script, topbar (back link +
theme button), `readPalette()`/`setTheme()` pattern exactly like
`taylor_demo.html` (localStorage key `math1-theme`). Light default.
German UI, German number formatting (comma, "× 10ⁿ"), a11y: aria-live
announcer (volume + errors), focus-visible, keyboard-operable controls.

Layout: left panel 400 px (topbar, h1 + formula line
"V = π ∫ₐᵇ f(x)² dx", cards: Funktion, Intervall & Achse, Werte, callout
with mouse instructions); right panel: 3-D canvas card (flex 1.5) with
legend, 2-D inset card (flex 1).

## Test checklist

- [ ] Default state: sin(x) [0,π], x-axis: 3-D dome/spindle renders,
      V = 4,9348 (dump-dom check)
- [ ] Presets all parse; x²/4 → V = 40,2124; switching to y-Achse →
      V = 19,7392 for sin
- [ ] Type-in: "2x" works (implicit mult), "x^2/4" works, "sin(xx)" →
      German error, old function kept
- [ ] a/b sliders: b dragged below a+0.1 clamps correctly, both views
      + volume update
- [ ] Sweep: play builds the body, volume counts up to the exact value,
      pause + scrub work
- [ ] Cross-section disk/shell follows x₀ in both views
- [ ] Orbit/zoom/reset don't desync the 2-D inset; resize handled
- [ ] Dark theme: canvas + SVG + all readouts re-render, no leftover
      hardcoded colors in JS
- [ ] f crossing 0 (e.g. sin on [−1, 4]): warning shown, no NaN
- [ ] `node --check` on extracted <script>; 1440×900 screenshot (light)
      committed to images/apps/rotation_demo.png; teaching.html card added

## Backlog (v2)

- Rotation around y = c (parallel axis) + hollow region between two curves.
- Surface area as the primary subject (Kegel/Mantel-Formel comparison).
- "Scheiben- vs. Schalen-Seitenbär": same body, both methods side by side
  with the Riemann sums animated in parallel.
- Pappus-Schwerpunkt point drawn in the 2-D inset.
