import math
import unittest

from models import default_city_grid, sim_biomedical, sim_circadian, sim_finance, sim_heat
from quantum_core import SCENARIOS, solve_microgrid


class TestAllTracks(unittest.TestCase):
    def test_finance_monte_carlo(self):
        res = sim_finance(starting_cash=4200, monthly_income=4800, fixed_bills=3600, volatility=0.22)
        self.assertEqual(len(res["months"]), 13)
        self.assertTrue(0.0 <= res["survival_pct"] <= 100.0)
        self.assertLessEqual(res["p10_end"], res["median_end"])

    def test_biomedical_hrv_resonance(self):
        calm = sim_biomedical(breath_bpm=6.0, stress=0.15, base_hr=62.0)
        stressed = sim_biomedical(breath_bpm=15.0, stress=0.85, base_hr=92.0)
        self.assertGreater(calm["rmssd_ms"], stressed["rmssd_ms"])
        self.assertGreater(calm["coherence"], stressed["coherence"])
        self.assertEqual(len(calm["psd"]), 23)

    def test_heat_island_cooling(self):
        grid = default_city_grid()
        base = sim_heat(grid=grid, hour=14.5)
        for c in range(2, 28):
            grid[8][c] = 2  # plant a street tree canopy corridor
        cooled = sim_heat(grid=grid, hour=14.5)
        self.assertLess(cooled["mean_c"], base["mean_c"])
        self.assertGreater(cooled["drop_c"], 0.1)

    def test_circadian_caffeine_clearance(self):
        clean = sim_circadian(wake_hr=7.0, bed_hr=23.0, caffeine_events=[])
        late = sim_circadian(wake_hr=7.0, bed_hr=23.0, caffeine_events=[{"hour": 20.0, "mg": 200}])
        self.assertLess(late["sleep_quality"], clean["sleep_quality"])
        self.assertGreater(late["bedtime_caff_mg"], 100.0)

    def test_quantum_scenarios(self):
        for sc in SCENARIOS:
            res = solve_microgrid(sc["nodes"], sc["edges"], p=2, shots=256, seed=7)
            self.assertGreaterEqual(res["approx_ratio"], 0.75, sc["id"])
            self.assertTrue(math.isclose(sum(b["prob"] for b in res["spectrum"]), min(1.0, sum(b["prob"] for b in res["spectrum"])), rel_tol=1e-6))
            self.assertEqual(res["shot_grid"]["critical_saved_pct"], 100.0, sc["id"])


if __name__ == "__main__":
    unittest.main()
