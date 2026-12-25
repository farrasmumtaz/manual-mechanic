"""Measure the SHAP explanations of the deployed model and write artifacts/explanation_card.json.

Usage:  python evaluate_explanations.py --data data/uci

Reads the saved model; nothing is trained. The card is tied to the fingerprints of the model and of the healthy
reference, so figures of one model can never be shown for another one (see load_explanation_card).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path

import joblib
import numpy as np
from sklearn.metrics import accuracy_score, confusion_matrix
from sklearn.model_selection import train_test_split

from data import COMPONENTS, SENSORS, load_uci
from explain import ADDITIVITY_TOLERANCE, background_fingerprint, build_shap_explainers, explain_degraded, explainer_version, load_background
from train import ART, SEED, healthy_mask

SAMPLES = 200


def by_sensor(contributions):
    return np.asarray(contributions).reshape(len(SENSORS), 2).sum(axis=1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    X, Y = load_uci(ap.parse_args().data)
    blob = (ART / "model.joblib").read_bytes()
    m = joblib.load(ART / "model.joblib")
    metrics = json.loads((ART / "metrics.json").read_text(encoding="utf-8"))
    background = load_background(ART / "profiles.json", m["features"])

    healthy = np.where(healthy_mask(Y))[0]
    # The reference must be these cycles, not merely as many of them.
    assert np.allclose(np.asarray(background), X.iloc[healthy].to_numpy(), atol=5.1e-5, rtol=0), "profiles.json is not the UCI healthy set"
    stable = Y["stable"].to_numpy()[healthy] == 0   # 0 = stable conditions in profile.txt

    # Same split as train.py.
    strat = Y["cooler"].astype(str) + "_" + Y["pump"].astype(str)
    train_idx, test_idx = train_test_split(np.arange(len(X)), test_size=0.25, random_state=SEED, stratify=strat)
    cut = int(len(X) * 0.75)

    all_21 = build_shap_explainers(m["rfs"], background)
    only_stable = build_shap_explainers(m["rfs"], [row for row, ok in zip(background, stable) if ok])
    rng = np.random.default_rng(SEED)
    components = {}
    for c, spec in COMPONENTS.items():
        rf, level = m["rfs"][c], spec["levels"][0]
        saved = metrics["components"][c]
        predicted, actual = rf.predict(X.iloc[test_idx]), Y[c].iloc[test_idx]
        # metrics.json has no fingerprint of its own: this model must reproduce it.
        assert confusion_matrix(actual, predicted, labels=rf.classes_).tolist() == saved["confusion_matrix"], f"metrics.json is not of this model: {c}"

        degraded = test_idx[Y[c].to_numpy()[test_idx] != level]
        errors, top1, top3, change, opposed = [], [], [], [], []
        for i in rng.choice(degraded, SAMPLES, replace=False):
            x = X.iloc[[i]]
            out = 1 - float(rf.predict_proba(x)[0][list(rf.classes_).index(level)])
            base, a = explain_degraded(all_21[c], rf, x, level, out)
            _, b = explain_degraded(only_stable[c], rf, x, level, out)
            errors.append(abs(base + math.fsum(a) - out))
            sa, sb = by_sensor(a), by_sensor(b)
            ra, rb = np.argsort(-abs(sa))[:3], np.argsort(-abs(sb))[:3]
            top1.append(ra[0] == rb[0]); top3.append(set(ra) == set(rb)); change.append(abs(sa - sb).max())
            opposed += [a[2 * k] * a[2 * k + 1] < 0 for k in ra]
        classes_late = int(Y[c].iloc[cut:].nunique())
        components[c] = {
            "random_split_accuracy": round(float(accuracy_score(actual, predicted)), 4),
            # One class only in the late part: a perfect score there says nothing.
            "chronological_accuracy": saved["sequential_accuracy"] if classes_late > 1 else None,
            "chronological_test_classes": classes_late,
            "max_additivity_error": float(f"{max(errors):.2g}"),
            "opposed_mean_std_share": round(float(np.mean(opposed)), 3),
            "baseline_sensitivity": {"same_top1": round(float(np.mean(top1)), 3), "same_top3": round(float(np.mean(top3)), 3),
                                     "max_sensor_change": round(float(max(change)), 4),
                                     "base_all": round(1.0 - float(np.ravel(all_21[c].expected_value)[list(rf.classes_).index(level)]), 4),
                                     "base_stable_only": round(1 - float(np.ravel(only_stable[c].expected_value)[list(rf.classes_).index(level)]), 4) + 0.0},
        }
        print(c, json.dumps(components[c]))

    card = {
        "model_fingerprint": hashlib.sha256(blob).hexdigest(),
        "background_fingerprint": background_fingerprint(background, m["features"]),
        "explainer_version": explainer_version(),
        "additivity_tolerance": ADDITIVITY_TOLERANCE,
        "samples_per_component": SAMPLES,
        "background": {
            "dataset": "UCI Condition Monitoring of Hydraulic Systems (CC BY 4.0)",
            "cycles": len(healthy), "unstable_cycles": int((~stable).sum()), "cycles_used_in_training": int(np.isin(healthy, train_idx).sum()),
            "separated_index_ranges": int(1 + (np.diff(healthy) > 30).sum()),
            "note": "separated_index_ranges counts gaps of more than 30 cycles between healthy cycles. It is a heuristic, not proof of independent recording sessions. These are laboratory cycles, not normal limits of any customer machine.",
        },
        "split": {"random": "stratified 75/25, seed 42; neighbouring cycles are alike, so this is optimistic",
                  "chronological": "separate forests fitted by train.py on the first 75% of cycles and tested on the last 25%; not the deployed forests"},
        "components": components,
    }
    (ART / "explanation_card.json").write_text(json.dumps(card, indent=2) + "\n", encoding="utf-8")
    print(card["background"])


if __name__ == "__main__":
    main()
