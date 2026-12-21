import importlib.util
from pathlib import Path
import unittest

script = Path(__file__).resolve().parents[1] / 'scripts' / 'review-scientific-pilot.py'
spec = importlib.util.spec_from_file_location('layout_review', script)
review = importlib.util.module_from_spec(spec)
spec.loader.exec_module(review)


class LayoutReviewTests(unittest.TestCase):
    def test_retains_plain_narrative_without_claiming_asset_applicability(self):
        self.assertEqual(review.page_risks([{'text': 'Sensor faults can produce incorrect readings and require independent verification.'}]), [])

    def test_quarantines_ambiguous_tables_equations_and_numeric_rows(self):
        for text in ['Table 2. Cooling efficiency', 'P = F / A', 'sum ∑ squared error', '10 20 30 40']:
            with self.subTest(text=text):
                self.assertTrue(review.page_risks([{'text': text}]))


if __name__ == '__main__':
    unittest.main()
