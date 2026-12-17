"""Shared data shapes, constants, and validation helpers for Shaadi Seating Solver."""

from __future__ import annotations

TOTAL_TABLES = 50
TABLE_CAPACITY = 8
TOTAL_CAPACITY = TOTAL_TABLES * TABLE_CAPACITY  # 400 seats

ZONES = ("WARM", "STAGE", "ENTRANCE")
ZONE_RANGES = {
    "WARM": range(1, 17),       # 16 tables (1-16) away from winter draught
    "STAGE": range(17, 35),     # 18 tables (17-34) near Main Stage
    "ENTRANCE": range(35, 51),  # 16 tables (35-50) near winter draught
}

# 14 wheelchair-accessible tables (>= 12 required), spread across all 3 zones
WHEELCHAIR_TABLE_IDS = frozenset({
    1, 2, 5, 6, 9, 13,      # 6 in WARM
    17, 18, 21, 25, 29,     # 5 in STAGE
    35, 39, 43,             # 3 in ENTRANCE
})


def make_group(
    group_id: str,
    name: str,
    size: int,
    elderly_count: int = 0,
    wheelchair_count: int = 0,
    keep_apart_from: list[str] | None = None,
) -> dict:
    """Create a GuestGroup dictionary matching the locked JSON contract."""
    return {
        "group_id": str(group_id),
        "name": str(name),
        "size": int(size),
        "elderly_count": int(elderly_count),
        "wheelchair_count": int(wheelchair_count),
        "keep_apart_from": list(keep_apart_from or []),
    }


def make_table(
    table_id: int,
    zone: str,
    wheelchair_accessible: bool = False,
    assigned_groups: list[dict] | None = None,
) -> dict:
    """Create a Table dictionary matching the locked JSON contract."""
    groups = list(assigned_groups or [])
    occupied = sum(int(g["size"]) for g in groups)
    return {
        "table_id": int(table_id),
        "name": f"Table {table_id}",
        "zone": zone,
        "capacity": TABLE_CAPACITY,
        "wheelchair_accessible": bool(wheelchair_accessible),
        "assigned_groups": groups,
        "occupied_seats": occupied,
    }


def zone_for_table(table_id: int) -> str:
    """Return the zone name for a 1-based table_id."""
    for zone, id_range in ZONE_RANGES.items():
        if table_id in id_range:
            return zone
    raise ValueError(f"Invalid table_id: {table_id}. Must be 1..{TOTAL_TABLES}.")


def create_empty_tables() -> list[dict]:
    """Initialize all 50 hall tables with zone and accessibility metadata."""
    tables = []
    for table_id in range(1, TOTAL_TABLES + 1):
        tables.append(
            make_table(
                table_id=table_id,
                zone=zone_for_table(table_id),
                wheelchair_accessible=(table_id in WHEELCHAIR_TABLE_IDS),
                assigned_groups=[],
            )
        )
    return tables


def validate_group(group: dict) -> list[str]:
    """Return a list of validation error strings for a GuestGroup dict."""
    errors: list[str] = []
    required = ("group_id", "name", "size", "elderly_count", "wheelchair_count", "keep_apart_from")
    for field in required:
        if field not in group:
            errors.append(f"Missing required field '{field}' in group.")
    if errors:
        return errors

    size = group["size"]
    if not isinstance(size, int) or size < 1 or size > TABLE_CAPACITY:
        errors.append(f"Group '{group['name']}' size must be 1..{TABLE_CAPACITY}, got {size}.")
    if group["elderly_count"] < 0 or group["elderly_count"] > size:
        errors.append(f"Group '{group['name']}' elderly_count out of range.")
    if group["wheelchair_count"] < 0 or group["wheelchair_count"] > size:
        errors.append(f"Group '{group['name']}' wheelchair_count out of range.")
    if not isinstance(group["keep_apart_from"], list):
        errors.append(f"Group '{group['name']}' keep_apart_from must be a list.")
    return errors
