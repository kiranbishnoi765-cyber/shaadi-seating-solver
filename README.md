# Shaadi Seating Solver

A constraint-based **50-table (400-seat) winter wedding seating planner** and **minimal-disruption Late RSVP repair engine**, built for **WeMakeDevs Winter Hacks**.

## Overview
North Indian winter weddings easily scale past 400 guests, where a single late family RSVP can break seating layouts—especially when elders need warm zones away from courtyard draughts, wheelchair users need accessible aisle access, and conflict pairs (`keep_apart`) must remain separated.

**Shaadi Seating Solver** solves initial seating and repairs late arrivals by filling open seats and minimizing moves across the hall, with visual inspection for warmth zones, occupancy, and before/after diffs.

## Key Features
- **Hard-Constraint Enforcement:** Handles table capacity, wheelchair accessibility flags, and `keep_apart` pairs (`|`-separated in CSV).
- **Winter Warmth Optimization:** Prioritizes warmer tables away from entrance/courtyard draughts for elderly guests, paired with a warmth heatmap and zone filters.
- **Minimal-Disruption Late RSVP Repair:** Seats late families with a **Before vs. After** comparison (`NEW` / `MOVE` indicators) and clear occupied-seat markers.
- **CSV Import & Live Controls:** Supports guest CSV ingestion (`name,side,size,elderly,wheelchair,vip,keep_apart,late`), manual entry, and seating recalculation.
- **Local AWS SAM Definition:** Includes `backend/template.yaml`, validated locally with AWS SAM CLI (`sam validate --lint`).

## Repository Structure
```text
shaadi-seating-solver/
├── backend/
│   ├── handlers/
│   ├── step_functions/
│   │   └── state_machine.asl.json
│   ├── main.py
│   ├── models.py
│   ├── seed_data.py
│   ├── solver.py
│   ├── template.yaml
│   └── test_solver.py
├── frontend/
│   ├── app/
│   ├── components/
│   ├── lib/
│   ├── public/
│   └── src/
└── README.md
