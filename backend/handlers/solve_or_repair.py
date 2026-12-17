"""Step 2 Lambda: Run Priority Greedy + Local Swap solver or Minimal Late RSVP Repair."""

from __future__ import annotations

import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from solver import repair_late_rsvp, solve_seating


def lambda_handler(event: dict, context: object = None) -> dict:
    start = time.perf_counter()
    mode = event.get("mode", "solve")
    trace = list(event.get("workflow_trace", []))

    if mode == "rsvp_repair":
        result = repair_late_rsvp(event["current_tables"], event["new_group"])
        diff = result["diff"]
        detail = (
            f"Minimal repair updated {diff['tables_changed']} table(s), "
            f"{diff['tables_untouched']} untouched"
        )
        out = {
            "mode": "rsvp_repair",
            "tables": result["tables"],
            "diff": diff,
        }
    else:
        result = solve_seating(event["groups"])
        detail = (
            f"Priority Greedy + Local Swap seated "
            f"{result['metrics']['total_seated']} guests across 50 tables"
        )
        out = {
            "mode": "solve",
            "tables": result["tables"],
        }

    elapsed_ms = max(1, round((time.perf_counter() - start) * 1000))
    trace.append({
        "step": "solve_or_repair",
        "status": "SUCCEEDED",
        "duration_ms": elapsed_ms,
        "detail": detail,
    })
    out["workflow_trace"] = trace
    return out
