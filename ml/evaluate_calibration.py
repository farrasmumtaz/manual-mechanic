"""Evaluate probability calibration for ManualMechanic hydraulic fault classifiers.

Non-destructive audit script:
- Preserves the exact 34-feature contract in ml/data.py.
- Uses a leakage-free 60/20/20 stratified train / calibration / test split.
- Evaluates before vs after isotonic and sigmoid calibration using:
  - multi-class log loss
  - multi-class Brier score
  - macro-F1
  - reliability diagram bins (expected vs observed confidence)
- Does NOT overwrite production ml/artifacts/model.joblib.

Usage:
  python evaluate_calibration.py --data data/uci
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import RandomForestClassifier
from sklearn.frozen import FrozenEstimator
from sklearn.metrics import f1_score, log_loss
from sklearn.model_selection import train_test_split

from data import COMPONENTS, load_uci


def multiclass_brier(y_true: np.ndarray, proba: np.ndarray, classes: np.ndarray) -> float:
    one_hot = np.zeros_like(proba)
    class_to_idx = {c: i for i, c in enumerate(classes)}
    for row_idx, label in enumerate(y_true):
        one_hot[row_idx, class_to_idx[label]] = 1.0
    return float(np.mean(np.sum((proba - one_hot) ** 2, axis=1)))


def reliability_bins(y_true: np.ndarray, proba: np.ndarray, classes: np.ndarray, n_bins: int = 10) -> list[dict]:
    pred_idx = np.argmax(proba, axis=1)
    conf = proba[np.arange(len(y_true)), pred_idx]
    correct = (classes[pred_idx] == y_true).astype(float)
    edges = np.linspace(0.0, 1.0, n_bins + 1)
    bins = []
    for i in range(n_bins):
        lo, hi = edges[i], edges[i + 1]
        mask = (conf >= lo) & (conf <= hi if i == n_bins - 1 else conf < hi)
        count = int(np.sum(mask))
        bins.append({
            "bin": f"{lo:.1f}-{hi:.1f}",
            "count": count,
            "mean_confidence": round(float(np.mean(conf[mask])), 4) if count else None,
            "empirical_accuracy": round(float(np.mean(correct[mask])), 4) if count else None,
        })
    return bins


def evaluate(data_dir: Path, n_estimators: int = 250) -> dict:
    x, targets = load_uci(data_dir)
    strat = targets["cooler"].astype(str) + "_" + targets["pump"].astype(str)
    idx = np.arange(len(x))
    idx_train_cal, idx_test = train_test_split(idx, test_size=0.20, random_state=42, stratify=strat)
    idx_train, idx_cal = train_test_split(
        idx_train_cal, test_size=0.25, random_state=42, stratify=strat.iloc[idx_train_cal]
    )

    report: dict = {
        "n_total": int(len(x)),
        "n_train": int(len(idx_train)),
        "n_calibration": int(len(idx_cal)),
        "n_test": int(len(idx_test)),
        "feature_count": x.shape[1],
        "components": {},
    }

    for comp in COMPONENTS:
        y = targets[comp].to_numpy()
        rf = RandomForestClassifier(n_estimators=n_estimators, n_jobs=-1, class_weight="balanced", random_state=42)
        rf.fit(x.iloc[idx_train], y[idx_train])
        classes = rf.classes_

        raw_proba = rf.predict_proba(x.iloc[idx_test])
        raw_pred = classes[np.argmax(raw_proba, axis=1)]

        comp_out: dict = {
            "uncalibrated": {
                "macro_f1": round(float(f1_score(y[idx_test], raw_pred, average="macro")), 4),
                "log_loss": round(float(log_loss(y[idx_test], raw_proba, labels=classes)), 4),
                "brier_score": round(multiclass_brier(y[idx_test], raw_proba, classes), 4),
                "reliability_bins": reliability_bins(y[idx_test], raw_proba, classes),
            }
        }

        for method in ("sigmoid", "isotonic"):
            cal = CalibratedClassifierCV(FrozenEstimator(rf), method=method)
            cal.fit(x.iloc[idx_cal], y[idx_cal])
            cal_proba = cal.predict_proba(x.iloc[idx_test])
            cal_pred = classes[np.argmax(cal_proba, axis=1)]
            comp_out[method] = {
                "macro_f1": round(float(f1_score(y[idx_test], cal_pred, average="macro")), 4),
                "log_loss": round(float(log_loss(y[idx_test], cal_proba, labels=classes)), 4),
                "brier_score": round(multiclass_brier(y[idx_test], cal_proba, classes), 4),
                "reliability_bins": reliability_bins(y[idx_test], cal_proba, classes),
            }
        report["components"][comp] = comp_out

    return report


def main() -> None:
    parser = argparse.ArgumentParser(description="Audit probability calibration without modifying production artifacts.")
    parser.add_argument("--data", type=Path, required=True, help="Folder containing UCI hydraulic sensor .txt files")
    parser.add_argument("--out", type=Path, default=None, help="Optional JSON output path")
    args = parser.parse_args()

    result = evaluate(args.data)
    text = json.dumps(result, indent=2)
    if args.out:
        args.out.write_text(text, encoding="utf-8")
        print(f"Saved calibration report to {args.out}")
    else:
        print(text)


if __name__ == "__main__":
    main()
