# Taylor am Potential-Minimum app — implementation plan

`apps/taylor_pes_demo.html` · Math I section of `teaching.html` (last card,
after the Taylor-polynomials app) · preview `images/apps/taylor_pes_demo.png`
(1440×900).

> **Update 2026-12-11:** Ordner n extended 0–4 → **0–20**. Numeric central
> differences are numerically hopeless beyond the ~5th derivative
> (round-off ∝ f·ε/hⁿ), so derivatives are now **analytic closed form**
> per preset (`PRESETS.d(n, r)`): Morse V⁽ⁿ⁾ = Dₑ[−2(−α)ⁿe^(−αu) +
> (−2α)ⁿe^(−2αu)], LJ via power-law factorials. Verified against independent
> Cauchy-integral derivatives, n = 0…20, at the minimum and off-minimum,
> rel. err. ≤ 3×10⁻⁷ (the Cauchy reference's own round-off floor).
> `roleOf(k)`/`unitOf(k)` generalize the term labels; SUP gains ⁹.

## Goal

**At the minimum of a potential-energy curve the Taylor expansion becomes the
harmonic oscillator.** Expand a real molecular potential at (draggable)
position r₀: P₀ = E₀, the linear term vanishes at the minimum, P₂ is the
oscillator parabola with force constant k = V″, P₃/P₄ show anharmonicity.
The app converts the curvature into the vibrational wavenumber
ν̃ = √(k/μ)/(2πc) — for HCl this reproduces the experimental ≈ 2990 cm⁻¹, and
the isotope effect (DCl) is visible by dragging μ.

## Conventions

Same as `taylor_demo.html` / the other Math I apps (see
`TAYLOR_DEMO_PLAN.md`): single file, German UI, math1.css tokens, dark mode,
a11y, two stacked plot cards. Reuses the same structure: main plot with
V(r), Tₙ, toggleable term curves, remainder shading, draggable position
marker, x-only wheel zoom / drag pan / reset, term-bar panel.

## Presets (real molecular parameters, V in eV, r in Å)

| id    | label               | V(r)                              | rₑ          | μ (amu) | window   | measured ν̃  |
|-------|---------------------|-----------------------------------|-------------|---------|----------|--------------|
| morse | Morse (HCl)         | Dₑ(1 − e^(−α(r−rₑ)))², Dₑ = 4.60 eV, α = 1.87 Å⁻¹ | 1.275       | 0.9796  | [0.7, 2.0] | 2991 cm⁻¹ |
| lj    | Lennard-Jones (Ne–Ne) | 4ε[(σ/r)¹² − (σ/r)⁶], ε = 35.6 K·kB = 0.003068 eV, σ = 2.84 Å | 2^(1/6)·σ ≈ 3.185 | 10.0 | [2.2, 5.0] | ≈ 24 cm⁻¹ (soft) |

Unit conversion (JS constants):

```
1 eV/Å² = 16.0218 N/m
1 amu   = 1.660539e-27 kg
c       = 2.99792458e10 cm/s
ν̃[cm⁻¹] = √(k[N/m] / μ[kg]) / (2πc)
```

Morse parameters are chosen so the computed ν̃ lands within a few cm⁻¹ of the
measured value (displayed side by side). Expected values: HCl
k ≈ 2Dₑα² ≈ 32.2 eV/Å² ≈ 516 N/m → ν̃ ≈ 2990 cm⁻¹; Ne–Ne
k = 72ε/rₑ² ≈ 0.022 eV/Å² ≈ 0.35 N/m → ν̃ ≈ 24 cm⁻¹.

## State

```
cfg   = { fn: 'morse', n: 2, r0: re, mu: 0.9796 }
view  = { x0, x1 }
termsOn, hoverK, drag   (as in taylor_demo)
```

## Layout (1440×900)

- **Left sidebar**
  - h1 „Taylor am Potential-Minimum", formula line 1:
    `V(r) = Tₙ(r) + Rₙ(r)`, line 2 (def):
    `am Minimum: T₂ = E₀ + ½k(r−rₑ)²,  k = V″(rₑ)`
  - Preset card: 2 `mode-btn`s (Morse HCl, Lennard-Jones Ne–Ne)
  - Parameter card: Ordner n (0–4, default 2), Position r₀ (slider + drag),
    **button „Zum Minimum"** (r₀ := rₑ, analytic), Reduzierte Masse μ
    (slider 0.5–10 amu) + chips `H³⁵Cl 0.98 / D³⁵Cl 1.88 / Ne 10.0`
  - Info card „Am Minimum" (`.r-row`s):
    - E₀ = V(r₀)  (eV; LJ also in kJ/mol)
    - k = V″(r₀)  (N/m)
    - ν̃ = √(k/μ)/(2πc) (cm⁻¹)
    - Messwert (preset-specific text)
    - Bindungsenergie Dₑ (Morse only, row hidden for LJ)
    - Status: `✓ r₀ am Minimum` / `⚠ nicht am Minimum (c₁ ≠ 0)`
  - Callout: interaction help.
- **Right**
  - Main plot: V(r) dark, Tₙ red, term curves, remainder shading, dashed rₑ
    line with label, draggable dot at (r₀, V(r₀)), legend.
  - Term-bar panel: bars for k = 0…n with role names in the tooltip:
    k=0 „E₀ (Nullpunkt)", k=1 „linear (≈ 0 am Minimum)",
    k=2 „harmonisch (½k)", k=3/4 „anharmonisch". Caption:
    „Am Minimum: c₁ = 0 und c₂ = k/2 — der harmonische Oszillator."

## Derivatives (numeric, central differences)

f⁽⁰⁾…f⁽⁴⁾ at r₀, per-order step h = s·{1e-3, 3e-3, 1e-2, 2e-2} with
s = (x1−x0)/4:

```
f′  : (−f(x+2h) + 8f(x+h) − 8f(x−h) + f(x−2h)) / (12h)        [O(h⁴)]
f″  : (f(x+h) − 2f(x) + f(x−h)) / h²                           [O(h²)]
f‴  : (f(x+2h) − 2f(x+h) + 2f(x−h) − f(x−2h)) / (2h³)
f⁗  : (f(x+2h) − 4f(x+h) + 6f(x) − 4f(x−h) + f(x−2h)) / h⁴
```

Precision estimate: ≥ 1e-6 relative for all orders in this window — plenty
for 3–4 significant display digits. (Analytic values are the regression
test: morse k(rₑ) = 2Dₑα², lj k(rₑ) = 72ε/rₑ².)

## Interactions

- Preset switch: window → preset default, r₀ := rₑ, μ := preset μ, n kept,
  `termsOn` cleared.
- „Zum Minimum": r₀ = rₑ exactly; the „✓ am Minimum" state requires
  |r₀ − rₑ| < 0.01·rₑ, otherwise the warning row + c₁ bar is non-zero.
- μ chips set the slider (chip is active while |μ − chip| < 0.005);
  preset apply resets μ to the preset default.
- Everything else (drag, zoom, pan, bar toggles) as in taylor_demo.

## Build steps (commits)

1. Skeleton + core plot (V, Tₙ, remainder) + both presets + n/r₀ controls +
   „Zum Minimum" + rₑ marker.
2. Term panel with role labels, info card (E₀/k/ν̃/Messwert/Dₑ/status),
   μ slider + isotope chips.
3. Polish (a11y, dark mode), screenshot, teaching.html card, push.

## Test checklist

- [ ] Morse default: k ≈ 516 N/m, ν̃ ≈ 2990 cm⁻¹ (± few cm⁻¹)
- [ ] LJ default: k ≈ 0.35 N/m, ν̃ ≈ 24 cm⁻¹, E₀ = −ε
- [ ] „Zum Minimum" from an offset r₀: c₁ → 0, warning disappears
- [ ] μ chip DCl: ν̃ drops by ≈ √(0.98/1.88) ≈ 0.72 → ≈ 2160 cm⁻¹
- [ ] n=0: flat line at E₀; n=1 at minimum: identical to n=0 (c₁ = 0)
- [ ] n=4 on Morse: anharmonic deviation visible on the right (soft) side
- [ ] Numeric k matches analytic 2Dₑα² / 72ε/rₑ² within 0.1 %
- [ ] Dark mode + 1440×900 screenshot + `node --check`

## Backlog (v2)

- Quantum level overlay: harmonic levels E = ν̃(n + ½) vs. exact Morse
  levels — bridge to the NQE apps.
- Third preset: asymmetric generic well (reaction coordinate).
- Custom potential by drawing.
- Energy in kJ/mol as the primary unit for the LJ preset.
