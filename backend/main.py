from __future__ import annotations

from typing import Any
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from models import create_empty_tables
from solver import repair_late_rsvp, solve_seating

app = FastAPI(title="Shaadi Seating Solver API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class SolveRequest(BaseModel):
    event_id: str | None = None
    groups: list[dict[str, Any]] = Field(default_factory=list)
    tables: list[dict[str, Any]] | None = None


class RepairRsvpRequest(BaseModel):
    event_id: str | None = None
    current_tables: list[dict[str, Any]] = Field(default_factory=list)
    new_group: dict[str, Any]


def _normalize_group(raw: dict[str, Any]) -> dict[str, Any]:
    return {
        "group_id": str(raw.get("group_id") or raw.get("id")),
        "name": str(raw.get("name") or raw.get("family_name") or "Unnamed Family"),
        "size": int(raw.get("size") or raw.get("headcount") or 1),
        "elderly_count": int(raw.get("elderly_count") if raw.get("elderly_count") is not None else raw.get("elderly", 0)),
        "wheelchair_count": int(
            raw.get("wheelchair_count") if raw.get("wheelchair_count") is not None else raw.get("wheelchair", 0)
        ),
        "keep_apart_from": [str(x) for x in (raw.get("keep_apart_from") or raw.get("keepApartWith") or [])],
    }


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/solve")
def solve(req: SolveRequest) -> dict[str, Any]:
    normalized_groups = [_normalize_group(g) for g in req.groups]
    base_tables = req.tables if req.tables else create_empty_tables()
    result = solve_seating(groups=normalized_groups, tables=base_tables)
    # JSON serialization safety: convert sets inside diff if any
    return result


@app.post("/repair-rsvp")
def repair_rsvp(req: RepairRsvpRequest) -> dict[str, Any]:
    if not req.current_tables:
        raise HTTPException(status_code=400, detail="current_tables is required for Late RSVP repair.")
    normalized_group = _normalize_group(req.new_group)
    try:
        result = repair_late_rsvp(current_tables=req.current_tables, new_group=normalized_group)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    diff = result.get("diff", {})
    safe_diff = {
        k: (list(v) if isinstance(v, set) else v)
        for k, v in diff.items()
    }
    return {**result, "diff": safe_diff}
