# Shaadi Seating Solver — 4-Phase Roadmap (`ROADMAP.md`)

## Phase 1: Python Core & Automated Tests
**Scope**: `backend/models.py`, `backend/seed_data.py`, `backend/solver.py`, `backend/test_solver.py`
- Define locked dataclasses/dicts and hall constants (50 tables, 16 `WARM`, 18 `STAGE`, 16 `ENTRANCE`, ≥12 `wheelchair_accessible`).
- Implement deterministic winter wedding generator (`seed_data.py`):
  - Full-capacity 400-guest dataset (12 wheelchair guests, 38 elderly guests, 3 Keep-Apart pairs).
  - Late-RSVP-ready dataset (e.g. 394 guests with `WARM` tables filled and open seats in `ENTRANCE`/`STAGE` for +4 Gupta Family repair).
- Implement Priority Greedy + Local Swap solver and Minimal Late RSVP Repair (`solver.py`).
- **Verification Gate**:
  - `python -m unittest backend/test_solver.py` passes 100%.
  - 400-guest solve: `hard_conflicts == 0`, `warmth_score_pct >= 95`, `wheelchair_satisfied == "12/12"`.
  - Late RSVP (+4 guests, 1 elderly): succeeds with `hard_conflicts == 0` and `tables_changed <= 2` (`tables_untouched >= 48`).

---

## Phase 2: React Spatial UI & Mock API
**Scope**: `frontend/` (`DESIGN.md` compliant)
- Scaffold Vite + React + Tailwind CSS + Lucide Icons + Framer Motion.
- Implement `src/services/api.js` with `USE_MOCK_API = true` returning the exact locked JSON contract.
- Build components:
  - `TopBar.jsx`: KPI pills, `+ Late RSVP` button, `Auto-Seat Hall` button.
  - `HallFloorPlan.jsx`: Spatial canvas with Main Stage, Warm Zone, Draught edge, paginated 8–10 circular tables per zone tab with 8 seat dots, and dashed red conflict arc.
  - `InspectorSidebar.jsx`: `Rules & Conflicts` + `Table Details` tabs, Wheelchair/Elderly progress bars.
  - `LateRsvpModal.jsx`: New family form + visual "Before vs. After" mini circular table diff.
  - `WorkflowDrawer.jsx`: Step Functions execution trace (3 green steps + timing).
- **Verification Gate**:
  - `npm run dev` renders cleanly; all 50 tables accessible via zone tabs/pagination; Auto-Seat, Table Inspector, Late RSVP Before/After modal, and Workflow Drawer all function end-to-end with mock data.

---

## Phase 3: AWS Step Functions + Lambda + API Gateway
**Scope**: `backend/handlers/` (`validate_guests.py`, `solve_or_repair.py`, `score_plan.py`, `api_entry.py`), `backend/step_functions/state_machine.asl.json`, `backend/DEPLOY_AWS.md`
- Implement the 3 Step Functions task Lambdas + API Gateway entry Lambda calling `StartSyncExecution`.
- Enable CORS headers on all responses (including 4xx/5xx error paths).
- Document step-by-step AWS Console/CLI deployment in `backend/DEPLOY_AWS.md`.
- Flip `USE_MOCK_API = false` in `frontend/src/services/api.js` once live API Gateway URL is provided.
- **Verification Gate**:
  - Local handler unit/smoke tests pass against the exact locked JSON contract.
  - Live `POST /solve` and `POST /rsvp-repair` verified when AWS endpoint is provided.

---

## Phase 4: Amplify Deploy & Submission Polish
**Scope**: `amplify.yml`, `README.md`, build verification
- Run `npm run build` in `frontend/` and verify clean build with zero warnings/errors.
- Add `amplify.yml` for AWS Amplify frontend deployment.
- Write root `README.md` with AWS architecture diagram, live demo instructions, and explicit AI tools disclosure (Google Stitch, Antigravity).
- **Verification Gate**:
  - Clean `npm run build` and passing `backend/test_solver.py`.
