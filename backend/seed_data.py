"""Deterministic winter wedding guest generator for Shaadi Seating Solver."""

from __future__ import annotations

from models import make_group

_FAMILY_SURNAMES = [
    "Agarwal", "Malhotra", "Khanna", "Mehra", "Sethi", "Chopra", "Bansal",
    "Mittal", "Goel", "Singhal", "Jindal", "Tandon", "Ahuja", "Bhatnagar",
    "Chawla", "Dhawan", "Gill", "Hoda", "Iyer", "Joshi", "Kulkarni",
    "Luthra", "Mahajan", "Nanda", "Oberoi", "Puri", "Qureshi", "Rastogi",
    "Sahni", "Talwar", "Uppal", "Vohra", "Wadhwa", "Yadav", "Zaveri",
]

_GROUP_SUFFIXES = [
    "Family", "Household", "Cousins", "Elders", "Clan", "Parivar", "Friends",
]


def _build_name(index: int, suffix_idx: int) -> str:
    surname = _FAMILY_SURNAMES[index % len(_FAMILY_SURNAMES)]
    suffix = _GROUP_SUFFIXES[suffix_idx % len(_GROUP_SUFFIXES)]
    cycle = index // len(_FAMILY_SURNAMES)
    tag = f" #{cycle + 1}" if cycle > 0 else ""
    return f"{surname} {suffix}{tag}"


def generate_wedding_groups(total_guests: int = 400) -> list[dict]:
    """Generate a deterministic winter wedding guest list.

    Default (400 guests):
    - 12 wheelchair guests across 6 groups
    - 38 elderly guests across 19 groups
    - 3 symmetric Keep-Apart conflict pairs (6 groups)
    - Remaining guests in flexible groups of sizes 2..6 summing to total_guests
    """
    if total_guests not in (394, 400):
        raise ValueError("total_guests must be 400 (full hall) or 394 (late RSVP demo).")

    groups: list[dict] = []
    gid = 1

    # 1. Keep-Apart conflict pairs (6 groups * 4 = 24 guests)
    conflict_pairs = [
        ("Sharma Uncle Family", "Verma Uncle Family"),
        ("Bhatia Aunty Group", "Kapoor Cousin Crew"),
        ("Chacha Ji Household", "Tau Ji Household"),
    ]
    for left_name, right_name in conflict_pairs:
        left_id = f"G{gid:03d}"
        right_id = f"G{gid + 1:03d}"
        groups.append(make_group(left_id, left_name, size=4, keep_apart_from=[right_id]))
        groups.append(make_group(right_id, right_name, size=4, keep_apart_from=[left_id]))
        gid += 2

    # 2. Wheelchair + Elderly priority groups (6 groups * 4 = 24 guests; 12 wheelchair, 12 elderly)
    for i in range(6):
        groups.append(
            make_group(
                f"G{gid:03d}",
                f"Dadi-Nani {_FAMILY_SURNAMES[i]}",
                size=4,
                elderly_count=2,
                wheelchair_count=2,
            )
        )
        gid += 1

    # 3. Elderly-only priority groups (13 groups * 4 = 52 guests; 26 elderly -> total 38 elderly)
    for i in range(13):
        groups.append(
            make_group(
                f"G{gid:03d}",
                f"Buaji-Mausaji {_FAMILY_SURNAMES[(i + 6) % len(_FAMILY_SURNAMES)]}",
                size=4,
                elderly_count=2,
                wheelchair_count=0,
            )
        )
        gid += 1

    # Subtotal so far: 24 + 24 + 52 = 100 guests. Remaining for 400 = 300 guests.
    # Packable sizes: 25x4 (100) + 15x5 (75) + 15x3 (45) + 10x6 (60) + 10x2 (20) = 300.
    flex_sizes = [4] * 25 + [5] * 15 + [3] * 15 + [6] * 10 + [2] * 10
    if total_guests == 394:
        # Leave 6 open seats in STAGE/ENTRANCE (remove one size-4 and one size-2)
        flex_sizes.remove(4)
        flex_sizes.remove(2)

    for idx, size in enumerate(flex_sizes):
        groups.append(
            make_group(
                f"G{gid:03d}",
                _build_name(idx + 10, idx),
                size=size,
            )
        )
        gid += 1

    return groups


def make_late_rsvp_gupta() -> dict:
    """Return the canonical Late RSVP test group (+4 guests, 1 elderly, Warm Zone priority)."""
    return make_group(
        group_id="G999",
        name="Gupta Family (Late RSVP)",
        size=4,
        elderly_count=1,
        wheelchair_count=0,
        keep_apart_from=[],
    )
