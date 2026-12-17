# DESIGN.md - Optimasi Portofolio 0/1 Knapsack (Tubes AKA)

## Design Read & Three Dials

Reading this as: Academic algorithm benchmark dashboard for computer science students and lecturers, in a crisp high-contrast analytical style, dial ENERGY 1 / RHYTHM 2 / MOTION 1.

- **ENERGY 1 (Calm):** Academic benchmark tool built for classroom projector legibility and analytical focus rather than marketing hype.
- **RHYTHM 2 (Balanced):** Structured workspace with deliberate layout breaks across tabs (two-column dataset/rules + interactive DP matrix in Tab 1; sidebar controls + KPI strip + full-width chart/table in Tab 2; unified comparison & single-case layouts in Tabs 3-4).
- **MOTION 1 (Hover & functional state transitions only):** No decorative entrance animations or loops; state feedback uses crisp hover/active/focus transitions that stop under `prefers-reduced-motion: reduce`.

## Identity & Purpose Decisions (R-01, R-06, R-21, R-29, R-31)

- **Core Palette (R-29):** Two structural neutrals/cores (Academic Navy `#102a43` header anchor and Slate Ink/Paper neutrals `#0f172a` / `#ffffff` / `#f5f6f8` in light mode; `#0c111a` / `#131b29` / `#f8fafc` in dark mode) plus **one deliberate primary UI accent**: Cobalt Blue (`#1d4ed8` light / `#2563eb` dark buttons, `#60a5fa` dark text/links).
- **Semantic Data-Encoding Palette (R-29, R-01):** Distinct, high-contrast colors are reserved strictly for the three compared algorithms and validation states in charts/tables so curves remain distinguishable on projectors: Iteratif DP (`#1d4ed8` / `#60a5fa`), Rekursif Memo (`#0f766e` / `#2dd4bf`), Rekursif Naif (`#b91c1c` / `#f87171`), Valid/Dipilih (`#166534` / `#4ade80`), Peringatan (`#92400e` / `#fbbf24`).
- **No Decorative Gradients (R-01):** `.app-header` uses solid Academic Navy (`#102a43` light / `#0b1624` dark) instead of a multi-stop gradient so white text maintains >11:1 contrast across the full header width. Progress fill uses solid `--primary` Cobalt Blue.
- **Theme Support (R-21, R-34):** Both light mode (default for bright classrooms) and dark mode (toggleable via button or `D` key) share the Cobalt Blue accent and meet WCAG AA >= 4.5:1 text contrast and >= 3:1 control border contrast.
- **Typography (R-06):** 100% offline system font stack (`system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif` for UI prose; `ui-monospace, "Cascadia Mono", Consolas, monospace` for formulas and tabular numbers) chosen for zero external font latency and crisp classroom legibility.
- **Icons & Directional Cues (R-04, R-08):** Zero decorative emoji anywhere in controls or status text. Step arrows (`<-` / `->` via accessible HTML entities `&larr;` / `&rarr;`) appear only on the Mini DP step-back/step-forward buttons where they directly denote matrix traversal direction.
- **Badges (R-09):** Badges appear only as functional algorithm series identifiers (`Iteratif`, `Rekursif`, `Naif O(2^n)`) and validation statuses (`IDENTIK`, `BEDA`, `LIMIT`, `DIPILIH`). No capsule eyebrow badge above `<h1>`.
- **Border Radius & Elevation (R-11, R-12):** Consistent 2-tier radius (`10px` cards, `6px` inputs/buttons/cells, `4px` compact badges) instead of uniform pill shapes. Flat surfaces (`box-shadow: none`) on cards by default; shadow reserved strictly for floating `.chart-tooltip` so overlay elevation stays unambiguous.
- **Identity Motif:** Numbered analytical tabs (`1`..`4`) paired with crisp `tabular-nums` alignment across KPI metrics, DP cells, and benchmark tables.
