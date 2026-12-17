"""Automated test suite for Shaadi Seating Solver core engine."""

import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(__file__))

from models import TOTAL_TABLES, create_empty_tables, make_group
from seed_data import generate_wedding_groups, make_late_rsvp_gupta
from solver import can_place_group, repair_late_rsvp, solve_seating


class TestShaadiSeatingSolver(unittest.TestCase):
    def test_seed_data_counts(self) -> None:
        groups = generate_wedding_groups(400)
        self.assertEqual(sum(g["size"] for g in groups), 400)
        self.assertEqual(sum(g["wheelchair_count"] for g in groups), 12)
        self.assertEqual(sum(g["elderly_count"] for g in groups), 38)
        conflict_groups = [g for g in groups if g["keep_apart_from"]]
        self.assertEqual(len(conflict_groups), 6)  # 3 symmetric pairs

    def test_400_guest_solve_acceptance(self) -> None:
        groups = generate_wedding_groups(400)
        result = solve_seating(groups)
        tables = result["tables"]
        metrics = result["metrics"]

        self.assertEqual(len(tables), TOTAL_TABLES)
        self.assertGreaterEqual(sum(1 for t in tables if t["wheelchair_accessible"]), 12)
        self.assertEqual(result["unseated_count"], 0)
        self.assertEqual(metrics["total_seated"], 400)
        self.assertEqual(metrics["total_guests"], 400)
        self.assertEqual(metrics["hard_conflicts"], 0)
        self.assertEqual(metrics["wheelchair_satisfied"], "12/12")
        self.assertGreaterEqual(metrics["warmth_score_pct"], 95)

        for table in tables:
            self.assertLessEqual(table["occupied_seats"], 8)
            self.assertEqual(
                table["occupied_seats"],
                sum(g["size"] for g in table["assigned_groups"]),
            )

        self.assertEqual(len(result["conflicts"]), 3)
        self.assertTrue(all(c["resolved"] for c in result["conflicts"]))

    def test_late_rsvp_minimal_repair(self) -> None:
        base_groups = generate_wedding_groups(394)
        solved = solve_seating(base_groups)
        self.assertEqual(solved["metrics"]["total_seated"], 394)
        self.assertEqual(solved["metrics"]["hard_conflicts"], 0)

        gupta = make_late_rsvp_gupta()
        repaired = repair_late_rsvp(solved["tables"], gupta)
        diff = repaired["diff"]

        self.assertEqual(repaired["metrics"]["total_seated"], 398)
        self.assertEqual(repaired["metrics"]["hard_conflicts"], 0)
        self.assertLessEqual(diff["tables_changed"], 2)
        self.assertGreaterEqual(diff["tables_untouched"], 48)
        self.assertEqual(diff["new_family"]["group_id"], gupta["group_id"])

        gupta_tables = [
            t for t in repaired["tables"]
            if any(g["group_id"] == gupta["group_id"] for g in t["assigned_groups"])
        ]
        self.assertEqual(len(gupta_tables), 1)
        self.assertEqual(gupta_tables[0]["zone"], "WARM")

    def test_hard_constraint_guards(self) -> None:
        tables = create_empty_tables()
        inaccessible_table = next(t for t in tables if not t["wheelchair_accessible"])
        wc_group = make_group("WC1", "Wheelchair Guest", size=2, wheelchair_count=1)
        self.assertFalse(can_place_group(inaccessible_table, wc_group))

        t1 = tables[0]
        g_a = make_group("A", "Sharma Uncle", size=4, keep_apart_from=["B"])
        g_b = make_group("B", "Verma Uncle", size=4, keep_apart_from=["A"])
        t1["assigned_groups"].append(g_a)
        t1["occupied_seats"] = 4
        self.assertFalse(can_place_group(t1, g_b))

        g_big = make_group("BIG", "Large Crew", size=5)
        self.assertFalse(can_place_group(t1, g_big))

    def test_lambda_pipeline_solve_and_repair(self) -> None:
        from handlers import score_plan, solve_or_repair, validate_guests

        step1 = validate_guests.lambda_handler({"mode": "solve", "total_guests": 394})
        step2 = solve_or_repair.lambda_handler(step1)
        step3 = score_plan.lambda_handler(step2)

        self.assertEqual(step3["metrics"]["total_seated"], 394)
        self.assertEqual(step3["metrics"]["hard_conflicts"], 0)
        self.assertEqual(len(step3["workflow_trace"]), 3)

        r_step1 = validate_guests.lambda_handler({
            "mode": "rsvp_repair",
            "current_tables": step3["tables"],
            "new_group": make_late_rsvp_gupta(),
        })
        r_step2 = solve_or_repair.lambda_handler(r_step1)
        r_step3 = score_plan.lambda_handler(r_step2)

        self.assertEqual(r_step3["metrics"]["total_seated"], 398)
        self.assertLessEqual(r_step3["diff"]["tables_changed"], 2)
        self.assertEqual(len(r_step3["workflow_trace"]), 3)


if __name__ == "__main__":
    unittest.main(verbosity=2)
