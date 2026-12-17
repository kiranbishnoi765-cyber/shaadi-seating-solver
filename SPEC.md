# Shaadi Seating Solver — Technical Specification (`SPEC.md`)

## 1. Overview
**Shaadi Seating Solver** is a constraint-based wedding reception seating planner and minimal-disruption Late RSVP repair engine for a 50-table (400-seat) winter wedding hall, backed by an AWS Step Functions Express Workflow and a React spatial floor-plan UI.

---

## 2. Tech Stack & Constraints
- **Frontend (`frontend/`)**: React + Vite + Tailwind CSS + Lucide Icons + Framer Motion.
  - Visuals, palette, typography, and spacing strictly follow `frontend/DESIGN.md` (and `frontend/design-reference.png` if present).
  - Deployed on **AWS Amplify**.
- **Backend (`backend/`)**: Python 3.12 using **standard library only** (zero third-party pip dependencies) for effortless AWS Lambda packaging.
- **AWS Architecture**:
  - Amazon API Gateway (REST API, CORS enabled on all routes including 4xx/5xx responses)
  - Entry Lambda (`api_entry.py`) -> `StartSyncExecution` on AWS Step Functions **Express Workflow**
  - Express Workflow orchestrating 3 Lambda steps: `validate_guests` -> `solve_or_repair` -> `score_plan`

---

## 3. Fixed Repository Structure
```text
shaadi-seating-solver/
├── SPEC.md
├── ROADMAP.md
├── README.md                            # Phase 4
├── amplify.yml                          # Phase 4
├── frontend/
│   ├── DESIGN.md                        # Google Stitch design spec
│   └── src/
│       ├── services/api.js              # Single API layer with USE_MOCK_API toggle
│       ├── components/
│       │   ├── TopBar.jsx               # KPI pills + "+ Late RSVP" + "Auto-Seat Hall"
│       │   ├── HallFloorPlan.jsx        # Spatial canvas: Main Stage, Warm Zone, Draught edge, circular tables (8 seat dots), dashed red conflict arc
│       │   ├── InspectorSidebar.jsx     # Tabs: "Rules & Conflicts" + "Table Details" + Wheelchair/Elderly progress bars
│       │   ├── LateRsvpModal.jsx        # Form + visual "Before vs. After" mini circular table diff
│       │   └── WorkflowDrawer.jsx       # Live Step Functions execution trace (3 green steps + timing)
│       └── App.jsx
└── backend/
    ├── DEPLOY_AWS.md                    # Phase 3
    ├── models.py                        # Shared data shapes & constants
    ├── seed_data.py                     # Deterministic winter wedding generator
    ├── solver.py                        # Priority Greedy + Local Swap + Minimal Late RSVP Repair
    ├── test_solver.py                   # Automated unittest/pytest suite
    ├── handlers/
    │   ├── validate_guests.py           # Step 1 Lambda
    │   ├── solve_or_repair.py           # Step 2 Lambda
    │   ├── score_plan.py                # Step 3 Lambda
    │   └── api_entry.py                 # API Gateway handler calling Step Functions StartSyncExecution
    └── step_functions/
        └── state_machine.asl.json       # Express Workflow ASL definition
```
*Rule: Every source file must remain modular and under ~250 lines.*

---

## 4. Locked JSON Data Contract
Field names below are **locked** across all phases and must not be renamed.

### 4.1 Core Entities
- **Guest Group (`GuestGroup`)**:
  ```json
  {
    "group_id": "string",
    "name": "string",
    "size": 4,
    "elderly_count": 1,
    "wheelchair_count": 0,
    "keep_apart_from": ["group_id"]
  }
  ```
- **Table (`Table`)**:
  ```json
  {
    "table_id": 1,
    "name": "Table 1",
    "zone": "WARM | STAGE | ENTRANCE",
    "capacity": 8,
    "wheelchair_accessible": true,
    "assigned_groups": [GuestGroup],
    "occupied_seats": 8
  }
  ```
- **Metrics (`Metrics`)**:
  ```json
  {
    "total_seated": 400,
    "total_guests": 400,
    "hard_conflicts": 0,
    "warmth_score_pct": 97,
    "wheelchair_satisfied": "12/12",
    "elderly_warm_satisfied": "37/38"
  }
  ```
- **Repair Diff (`RepairDiff`)**:
  ```json
  {
    "tables_changed": 2,
    "tables_untouched": 48,
    "moved_groups": [
      { "group_name": "string", "from_table": 4, "to_table": 41 }
    ],
    "before_tables": [Table],
    "after_tables": [Table],
    "new_family": GuestGroup
  }
  ```
- **Conflict Item (`Conflict`)**:
  ```json
  {
    "group_a": "string",
    "group_b": "string",
    "table_id": 12,
    "resolved": true,
    "reason": "Keep-apart pair separated across tables"
  }
  ```
- **Workflow Trace Step (`WorkflowStep`)**:
  ```json
  {
    "step": "validate_guests | solve_or_repair | score_plan",
    "status": "SUCCEEDED | FAILED",
    "duration_ms": 14,
    "detail": "string"
  }
  ```

### 4.2 API Endpoints
1. **`POST /solve`**
   - **Request**: `{}` (optional `{ "groups": [GuestGroup] }` override; defaults to deterministic seed)
   - **Response (`200 OK`)**:
     ```json
     {
       "tables": [Table],
       "metrics": Metrics,
       "conflicts": [Conflict],
       "workflow_trace": [WorkflowStep]
     }
     ```
2. **`POST /rsvp-repair`**
   - **Request**:
     ```json
     {
       "current_tables": [Table],
       "new_group": GuestGroup
     }
     ```
   - **Response (`200 OK`)**:
     ```json
     {
       "tables": [Table],
       "metrics": Metrics,
       "diff": RepairDiff,
       "workflow_trace": [WorkflowStep]
     }
     ```

---

## 5. Hall Layout & Algorithm Rules (`backend/solver.py`)
- **Hall Configuration**: 50 tables × 8 seats = **400 total seats**.
  - `WARM` zone: **16 tables** (tables 1–16, away from winter draught).
  - `STAGE` zone: **18 tables** (tables 17–34, near Main Stage).
  - `ENTRANCE` zone: **16 tables** (tables 35–50, near winter draught).
  - Accessibility: **At least 12 tables** marked `wheelchair_accessible: true` (distributed with priority in `WARM` and `STAGE`).
- **Hard Constraints (MUST achieve 0 violations)**:
  1. `occupied_seats <= 8` on every table.
  2. Any group with `wheelchair_count > 0` MUST sit at a `wheelchair_accessible: true` table.
  3. Keep-Apart conflict pairs (`keep_apart_from`) MUST NEVER share a table.
- **Soft Constraints (Maximize score)**:
  1. Seat groups with `elderly_count > 0` in `WARM` tables first (target `warmth_score_pct >= 95`).
  2. Keep each `GuestGroup` intact at a single table (no splitting).
- **Minimal Late RSVP Repair**:
  - When a new family arrives (e.g. `Gupta Family`: +4 guests, 1 elderly, Warm Zone priority):
    - Do **not** reshuffle all 50 tables.
    - First attempt direct placement in open seats matching constraints (preferring `WARM` if `elderly_count > 0`).
    - If `WARM` tables are full, relocate the **minimum number** of flexible low-priority groups (`elderly_count == 0`, `wheelchair_count == 0`, no keep-apart conflicts at target) from a `WARM` table to open seats in `STAGE`/`ENTRANCE` so **≥ 48 of 50 tables stay completely untouched** (`tables_changed <= 2`, `tables_untouched >= 48`).
    - *Note on capacity*: For Late RSVP Repair tests and live demo, the hall starts with open buffer seats (e.g., 392–396 seated guests out of 400 seats, with `WARM` full and open seats in `ENTRANCE`/`STAGE`) so adding +4 guests remains within the 400-seat hall capacity.
