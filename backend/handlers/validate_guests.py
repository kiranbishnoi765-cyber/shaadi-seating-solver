"""Step 1 Lambda: Validate guest groups or Late RSVP input."""

from __future__ import annotations

import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from models import validate_group
from seed_data import generate_wedding_groups


def lambda_handler(event: dict, context: object = None) -> dict:
    start = time.perf_counter()
    mode = event.get("mode", "solve")

    if mode == "rsvp_repair":
        new_group = event.get("new_group")
        current_tables = event.get("current_tables")
        if not isinstance(new_group, dict) or not isinstance(current_tables, list):
            raise ValueError("rsvp_repair requires 'current_tables' list and 'new_group' object.")
        errors = validate_group(new_group)
        if errors:
            raise ValueError("; ".join(errors))
        detail = f"Validated Late RSVP: {new_group['name']} (+{new_group['size']})"
        payload = {
            "mode": "rsvp_repair",
            "current_tables": current_tables,
            "new_group": new_group,
        }
    else:
        total_guests = int(event.get("total_guests", 394))
        groups = event.get("groups") or generate_wedding_groups(total_guests=total_guests)
        all_errors: list[str] = []
        for grp in groups:
            all_errors.extend(validate_group(grp))
        if all_errors:
            raise ValueError("; ".join(all_errors[:5]))
        detail = f"Validated {len(groups)} family groups ({sum(g['size'] for g in groups)} guests)"
        payload = {
            "mode": "solve",
            "groups": groups,
        }

    elapsed_ms = max(1, round((time.perf_counter() - start) * 1000))
    payload["workflow_trace"] = [
        {
            "step": "validate_guests",
            "status": "SUCCEEDED",
            "duration_ms": elapsed_ms,
            "detail": detail,
        }
    ]
    return payload
