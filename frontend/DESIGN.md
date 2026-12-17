# Shaadi Seating Solver — Design System (`DESIGN.md`)

## 1. Visual Direction
- **Theme**: Warm Winter Shaadi Editorial — high-craft daylight wedding planner aesthetic.
- **Surfaces**:
  - Canvas background: `#FAF7F2` (Warm Ivory)
  - Card / Panel surface: `#FFFFFF` with `1px solid #E7E0D6` border
  - Subtle elevated surface: `#F4EFE6` (Sandstone)
- **Typography**:
  - Display / Headings: `Playfair Display`, Georgia, serif
  - UI / Body / Numbers: `Inter`, system-ui, sans-serif (with `tabular-nums` for KPIs)
- **Semantic Palette**:
  - Primary Accent (Marigold / Gold): `#D97706` (hover `#B45309`)
  - Warm Zone Accent: `#EA580C` / `#FFF7ED`
  - Stage Zone Accent: `#B45309` / `#FEF3C7`
  - Entrance / Winter Draught Edge: `#0284C7` / `#F0F9FF`
  - Satisfied / Step Succeeded (Emerald): `#047857` / `#ECFDF5`
  - Hard Conflict / Keep-Apart Arc (Crimson): `#DC2626` / `#FEF2F2`
  - Text Primary: `#1C1917`, Text Muted: `#78716C`

## 2. Layout & Spatial Hierarchy
- **TopBar** (`64px` height): Brand mark + 4 KPI pills (`Seated`, `Hard Conflicts`, `Warmth Score`, `Wheelchair`) + `Workflow Trace` toggle + `+ Late RSVP` + `Auto-Seat Hall` primary CTA.
- **Main Workspace**: 2-column split (`~70%` `HallFloorPlan` spatial canvas, `~30%` `InspectorSidebar` min-width `340px`).
- **HallFloorPlan**:
  - Top banner: `MAIN STAGE` indicator & `WARM ZONE` badge; bottom edge: `WINTER DRAUGHT EDGE` indicator.
  - Zone filter tabs (`All Zones (Page)`, `WARM (16)`, `STAGE (18)`, `ENTRANCE (16)`) with pagination showing 8–10 circular tables per view.
  - Circular tables with 8 radial seat dots (filled by group color, elderly ring indicator, wheelchair badge, and dashed red SVG conflict arc between tables hosting keep-apart pairs).
