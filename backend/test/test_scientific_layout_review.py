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

    def test_confirmed_publication_footer_false_positives(self):
        for line in [
            'Sensors 2021, 21, 433. https://doi.org/10.3390/s21020433 https://www.mdpi.com/journal/sensors',
            'Appl. Sci. 2020, 10, 5933; doi:10.3390/app10175933 www.mdpi.com/journal/applsci',
        ]:
            with self.subTest(line=line):
                self.assertEqual(review.page_risks([{'text': line}]), [])

    def test_confirmed_funding_identifier_false_positive(self):
        line = 'Funding: This research was funded by the DFG research grants LO748/11-1 and OB384/5-1.'
        self.assertEqual(review.page_risks([{'text': line}]), [])

    def test_metadata_normalization_keeps_measurements_and_layout_gates(self):
        for text in [
            '10 20 30 40 https://doi.org/10.3390/s21020433',
            'Funding: grants LO748/11-1 and values 10 20 30 40',
            'Table 2. Sensors 2021, 21, 433. https://doi.org/10.3390/s21020433',
            'P = F / A https://doi.org/10.3390/s21020433',
            'LO748/11-1 OB384/5-1',
        ]:
            with self.subTest(text=text):
                self.assertTrue(review.page_risks([{'text': text}]))

    def test_numeric_prose_still_requires_review(self):
        text = 'Rate (CAGR) of 4.71% for the period of 2020–2025. It had 3.23% growth for the year 2021.'
        self.assertIn('NUMERIC_ROW_LAYOUT_NOT_VERIFIED', review.page_risks([{'text': text}]))


if __name__ == '__main__':
    unittest.main()
