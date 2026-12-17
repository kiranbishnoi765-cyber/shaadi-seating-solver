# Shaadi Seating Solver

A constraint-based **50-table (400-seat) winter wedding seating planner** and **minimal-disruption Late RSVP repair engine**, built for **WeMakeDevs Winter Hacks**.

## Architecture

```text
React + Vite + Tailwind (AWS Amplify)
        │  HTTPS (POST /solve, POST /rsvp-repair)
        ▼
Amazon API Gateway (REST API · Full CORS)
        │
        ▼
Entry Lambda (handlers/api_entry.py)
        │  StartSyncExecution
        ▼
AWS Step Functions Express Workflow
  ├── 1. validate_guests  (handlers/validate_guests.py)
  ├── 2. solve_or_repair  (handlers/solve_or_repair.py)
  └── 3. score_plan       (handlers/score_plan.py)
```

## Key Features
- **Zero Hard-Constraint Violations**: Enforces 8-seat table capacity, `14` wheelchair-accessible tables (`>= 12`), and Keep-Apart conflict pair separation.
- **Winter Warmth Optimization**: Prioritizes `16` Warm Zone tables (away from the entrance draught) for elderly guests (`>= 95%` warmth score).
- **Minimal Late RSVP Repair**: Seats late-arriving families (e.g., `+4 Gupta Family, 1 elderly`) by relocating at most 1–2 flexible groups while keeping `>= 48 of 50` tables completely untouched, visualized with a **Before vs. After** circular table diff.
- **Step Functions Trace**: Live execution drawer showing all 3 Express Workflow steps and millisecond timings.

## Local Development
### Backend (Python 3.12 stdlib only)
```bash
python -m unittest backend/test_solver.py -v
```

### Frontend (React + Vite + Tailwind)
```bash
cd frontend
npm install
npm run dev
```

## AWS Deployment
See [backend/DEPLOY_AWS.md](backend/DEPLOY_AWS.md) for Lambda, Step Functions Express Workflow, API Gateway CORS, and Amplify setup.

## AI Tools Disclosure
- **Google Stitch**: Design system & UI layout direction (`frontend/DESIGN.md`).
- **Antigravity**: Architecture specification, Python constraint solver, Step Functions handlers, and React spatial UI implementation.
