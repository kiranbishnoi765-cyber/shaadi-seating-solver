"""Step 3 Lambda: Score final seating plan and return locked API JSON contract."""

from __future__ import annotations

import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from solver import compute_metrics, extract_conflicts


def lambda_handler(event: dict, context: object = None) -> dict:
    start = time.perf_counter()
    mode = event.get("mode", "solve")
    tables = event["tables"]
    trace = list(event.get("workflow_trace", []))

    metrics = compute_metrics(tables)
    conflicts = extract_conflicts(tables)

    elapsed_ms = max(1, round((time.perf_counter() - start) * 1000))
    trace.append({
        "step": "score_plan",
        "status": "SUCCEEDED",
        "duration_ms": elapsed_ms,
        "detail": (
            f"{metrics['hard_conflicts']} hard conflicts · "
            f"{metrics['warmth_score_pct']}% Warm Zone elderly score"
        ),
    })

    if mode == "rsvp_repair":
        return {
            "tables": tables,
            "metrics": metrics,
            "diff": event["diff"],
            "workflow_trace": trace,
        }

    return {
        "tables": tables,
        "metrics": metrics,
        "conflicts": conflicts,
        "workflow_trace": trace,
    }
