"""Priority Greedy + Local Swap solver and Minimal Late RSVP Repair engine."""

from __future__ import annotations

import copy
from models import TABLE_CAPACITY, create_empty_tables


def _has_keep_apart_conflict(table: dict, group: dict) -> bool:
    gid = group["group_id"]
    apart_set = set(group.get("keep_apart_from", []))
    for existing in table["assigned_groups"]:
        eid = existing["group_id"]
        if eid in apart_set or gid in existing.get("keep_apart_from", []):
            return True
    return False


def can_place_group(table: dict, group: dict) -> bool:
    """Return True if placing group at table satisfies all 3 hard constraints."""
    if table["occupied_seats"] + group["size"] > table["capacity"]:
        return False
    if group["wheelchair_count"] > 0 and not table["wheelchair_accessible"]:
        return False
    if _has_keep_apart_conflict(table, group):
        return False
    return True


def _add_group(table: dict, group: dict) -> None:
    table["assigned_groups"].append(group)
    table["occupied_seats"] += group["size"]


def _remove_group(table: dict, group_id: str) -> dict | None:
    for idx, grp in enumerate(table["assigned_groups"]):
        if grp["group_id"] == group_id:
            removed = table["assigned_groups"].pop(idx)
            table["occupied_seats"] -= removed["size"]
            return removed
    return None


def _table_score(table: dict, group: dict) -> tuple[int, int, int]:
    """Lower tuple is better. Prioritizes zone match and clean bin-packing."""
    zone = table["zone"]
    zone_rank = (
        {"WARM": 0, "STAGE": 1, "ENTRANCE": 2}[zone]
        if group["elderly_count"] > 0
        else {"STAGE": 0, "ENTRANCE": 1, "WARM": 2}[zone]
    )
    rem = table["capacity"] - (table["occupied_seats"] + group["size"])
    return (zone_rank, 1 if rem == 1 else 0, rem)


def _relocate_one_group(
    tables: list[dict], new_group: dict, warm_only: bool = False, flexible_only: bool = True
) -> dict | None:
    """Move 1 group from a source table to open seats elsewhere to fit new_group."""
    src_pool = [t for t in tables if t["zone"] == "WARM"] if warm_only else tables
    for src in src_pool:
        if new_group["wheelchair_count"] > 0 and not src["wheelchair_accessible"]:
            continue
        candidates = [
            g for g in src["assigned_groups"]
            if not flexible_only or (g["elderly_count"] == 0 and g["wheelchair_count"] == 0)
        ]
        for grp in candidates:
            if src["occupied_seats"] - grp["size"] + new_group["size"] > TABLE_CAPACITY:
                continue
            dst_pool = [
                t for t in tables
                if t["table_id"] != src["table_id"] and can_place_group(t, grp)
            ]
            if not dst_pool:
                continue
            dst = min(dst_pool, key=lambda t: _table_score(t, grp))
            _remove_group(src, grp["group_id"])
            if can_place_group(src, new_group):
                _add_group(src, new_group)
                _add_group(dst, grp)
                return {
                    "moved_groups": [{
                        "group_name": grp["name"],
                        "from_table": src["table_id"],
                        "to_table": dst["table_id"],
                    }],
                    "changed_ids": {src["table_id"], dst["table_id"]},
                }
            _add_group(src, grp)
    return None


def _optimize_warmth_swaps(tables: list[dict]) -> None:
    """Swap elderly groups outside WARM with flexible groups inside WARM."""
    warm_tables = [t for t in tables if t["zone"] == "WARM"]
    other_tables = [t for t in tables if t["zone"] != "WARM"]

    for other in other_tables:
        elderly_grps = [g for g in other["assigned_groups"] if g["elderly_count"] > 0]
        for e_grp in elderly_grps:
            swapped = False
            for warm in warm_tables:
                flex_grps = [
                    g for g in warm["assigned_groups"]
                    if g["elderly_count"] == 0 and g["wheelchair_count"] == 0
                ]
                for f_grp in flex_grps:
                    if f_grp["size"] != e_grp["size"]:
                        continue
                    _remove_group(other, e_grp["group_id"])
                    _remove_group(warm, f_grp["group_id"])
                    if can_place_group(warm, e_grp) and can_place_group(other, f_grp):
                        _add_group(warm, e_grp)
                        _add_group(other, f_grp)
                        swapped = True
                        break
                    _add_group(other, e_grp)
                    _add_group(warm, f_grp)
                if swapped:
                    break


def compute_metrics(tables: list[dict], total_guests_override: int | None = None) -> dict:
    """Compute locked Metrics dictionary from current table assignments."""
    total_seated = sum(t["occupied_seats"] for t in tables)
    total_guests = total_guests_override if total_guests_override is not None else total_seated

    hard_conflicts = 0
    total_wheelchair = 0
    wheelchair_ok = 0
    total_elderly = 0
    elderly_warm = 0

    for table in tables:
        if table["occupied_seats"] > table["capacity"]:
            hard_conflicts += 1
        gids = [g["group_id"] for g in table["assigned_groups"]]
        for idx, grp in enumerate(table["assigned_groups"]):
            wc = grp["wheelchair_count"]
            ec = grp["elderly_count"]
            total_wheelchair += wc
            if wc > 0 and table["wheelchair_accessible"]:
                wheelchair_ok += wc
            elif wc > 0:
                hard_conflicts += 1

            total_elderly += ec
            if table["zone"] == "WARM":
                elderly_warm += ec

            apart = set(grp.get("keep_apart_from", []))
            for other_idx, other_id in enumerate(gids):
                if other_idx > idx and other_id in apart:
                    hard_conflicts += 1

    warmth_pct = round((elderly_warm / total_elderly) * 100) if total_elderly > 0 else 100
    return {
        "total_seated": total_seated,
        "total_guests": total_guests,
        "hard_conflicts": hard_conflicts,
        "warmth_score_pct": warmth_pct,
        "wheelchair_satisfied": f"{wheelchair_ok}/{total_wheelchair}",
        "elderly_warm_satisfied": f"{elderly_warm}/{total_elderly}",
    }


def extract_conflicts(tables: list[dict]) -> list[dict]:
    """Return status of all Keep-Apart conflict pairs across the hall."""
    group_table: dict[str, int] = {}
    group_names: dict[str, str] = {}
    pairs_seen: set[tuple[str, str]] = set()
    conflicts: list[dict] = []

    for table in tables:
        for grp in table["assigned_groups"]:
            group_table[grp["group_id"]] = table["table_id"]
            group_names[grp["group_id"]] = grp["name"]

    for table in tables:
        for grp in table["assigned_groups"]:
            gid = grp["group_id"]
            for target_id in grp.get("keep_apart_from", []):
                pair = tuple(sorted((gid, target_id)))
                if pair in pairs_seen or target_id not in group_table:
                    continue
                pairs_seen.add(pair)
                same_table = group_table[gid] == group_table[target_id]
                conflicts.append({
                    "group_a": group_names[gid],
                    "group_b": group_names[target_id],
                    "table_id": group_table[gid] if same_table else None,
                    "resolved": not same_table,
                    "reason": (
                        f"Conflict on Table {group_table[gid]}"
                        if same_table
                        else f"Separated (Table {group_table[gid]} vs Table {group_table[target_id]})"
                    ),
                })
    return conflicts


def solve_seating(groups: list[dict], tables: list[dict] | None = None) -> dict:
    """Solve full-hall seating using Priority Greedy + Local Swap."""
    working_tables = copy.deepcopy(tables) if tables is not None else create_empty_tables()
    ordered = sorted(
        copy.deepcopy(groups),
        key=lambda g: (
            -(1 if g["wheelchair_count"] > 0 else 0),
            -(1 if g["elderly_count"] > 0 else 0),
            -(1 if g.get("keep_apart_from") else 0),
            -g["size"],
        ),
    )

    unseated: list[dict] = []
    for grp in ordered:
        candidates = [t for t in working_tables if can_place_group(t, grp)]
        if candidates:
            best = min(candidates, key=lambda t: _table_score(t, grp))
            _add_group(best, grp)
        elif not _relocate_one_group(working_tables, grp, warm_only=False, flexible_only=False):
            unseated.append(grp)

    _optimize_warmth_swaps(working_tables)
    total_guests = sum(g["size"] for g in groups)
    return {
        "tables": working_tables,
        "metrics": compute_metrics(working_tables, total_guests_override=total_guests),
        "conflicts": extract_conflicts(working_tables),
        "unseated_count": len(unseated),
    }


def _try_direct_repair(tables: list[dict], new_group: dict) -> dict | None:
    """Try placing new_group into open seats without moving any existing group."""
    candidates = [t for t in tables if can_place_group(t, new_group)]
    if not candidates:
        return None
    if new_group["elderly_count"] > 0:
        warm_candidates = [t for t in candidates if t["zone"] == "WARM"]
        if not warm_candidates:
            return None
        target = min(warm_candidates, key=lambda t: _table_score(t, new_group))
    else:
        target = min(candidates, key=lambda t: _table_score(t, new_group))
    _add_group(target, new_group)
    return {"moved_groups": [], "changed_ids": {target["table_id"]}}


def repair_late_rsvp(current_tables: list[dict], new_group: dict) -> dict:
    """Seat a late RSVP family with minimal disruption (<= 2 tables changed)."""
    before_tables = copy.deepcopy(current_tables)
    after_tables = copy.deepcopy(current_tables)
    new_grp = copy.deepcopy(new_group)

    outcome = _try_direct_repair(after_tables, new_grp)
    if outcome is None and new_grp["elderly_count"] > 0:
        outcome = _relocate_one_group(after_tables, new_grp, warm_only=True, flexible_only=True)
    if outcome is None:
        outcome = _relocate_one_group(after_tables, new_grp, warm_only=False, flexible_only=True)
    if outcome is None:
        raise ValueError("Cannot seat Late RSVP without exceeding 400-seat hall capacity.")

    changed = len(outcome["changed_ids"])
    return {
        "tables": after_tables,
        "metrics": compute_metrics(after_tables),
        "conflicts": extract_conflicts(after_tables),
        "diff": {
            "tables_changed": changed,
            "tables_untouched": len(after_tables) - changed,
            "moved_groups": outcome["moved_groups"],
            "before_tables": before_tables,
            "after_tables": after_tables,
            "new_family": new_grp,
        },
    }
