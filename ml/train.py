"""Latih model dari dataset UCI Hydraulic Systems.

Pemakaian:
  python train.py --download            # unduh dataset asli UCI (73 MB) lalu latih
  python train.py --data data/uci       # latih dari folder yang sudah ada
  python train.py --demo                # latih dari data sintetis berformat UCI (hanya untuk uji)

Keluaran di artifacts/: model.joblib, metrics.json, profiles.json (juga disalin ke ../backend/assets/).
Model:
  - Isolation Forest, dilatih hanya pada siklus yang keempat komponennya sehat -> deteksi anomali.
  - Random Forest per komponen (pendingin, katup, pompa, akumulator) -> tingkat kerusakan + probabilitas.
"""
from __future__ import annotations

import argparse
import json
import shutil
import time
from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score
from sklearn.model_selection import KFold, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from data import COMPONENTS, SENSOR_INFO, SENSOR_LIMITS, SENSORS, download_uci, load_uci, severity
import make_demo_data

HERE = Path(__file__).resolve().parent
ART = HERE / "artifacts"
SEED = 42
BANK_SIZE = 40
MIN_HEALTHY = 10
MIN_SINGLES = 8


def healthy_mask(Y):
    m = np.ones(len(Y), dtype=bool)
    for c, spec in COMPONENTS.items():
        m &= Y[c].to_numpy() == spec["levels"][0]
    return m


def dataset_source(folder):
    marker = Path(folder) / "dataset_source.json"
    if not marker.exists():
        return "unverified"
    source = json.loads(marker.read_text(encoding="utf-8"))["source"]
    if source not in ("uci_real", "demo_synthetic"):
        raise ValueError(f"sumber dataset tidak dikenal: {source}")
    return source


def new_forest():
    return RandomForestClassifier(n_estimators=250, class_weight="balanced", n_jobs=-1, random_state=SEED)


def degraded_count(Y):
    return sum((Y[c].to_numpy() != spec["levels"][0]).astype(int) for c, spec in COMPONENTS.items())


def _fit_healthy(X, healthy):
    """Penskalaan, Isolation Forest, dan ambang hanya dari posisi siklus sehat yang diberikan.
    Ambang = skor terendah siklus sehat yang dinilai detektor yang tidak dilatih dengannya (atau detektor akhir, bila lebih
    rendah), jadi alarm palsu pada siklus ini nol karena definisi dan bukan bukti keandalan."""
    def fit(idx):
        return make_pipeline(StandardScaler(), IsolationForest(n_estimators=300, random_state=SEED)).fit(X.iloc[idx])

    held_out = np.empty(len(healthy))
    for a, b in KFold(n_splits=min(len(healthy), 21)).split(healthy):
        held_out[b] = fit(healthy[a]).score_samples(X.iloc[healthy[b]])

    iso = fit(healthy)
    # Skor di bawah ambang = anomali. Margin kecil menyerap pembulatan bank siklus di profiles.json.
    threshold = float(min(held_out.min(), iso.score_samples(X.iloc[healthy]).min())) - 0.001

    return iso, threshold


def evaluate_alarm_groups(X, healthy, faulty=()):
    """Uji tiap kelompok sehat dengan detektor DAN ambang yang tidak pernah melihatnya.
    Kelompok hanya perkiraan sesi rekaman dari jeda urutan siklus; dataset tidak menyimpan identitas sesi."""
    groups = np.cumsum(np.r_[0, np.diff(healthy) > 30])
    rows = []
    for k in np.unique(groups):
        train, test = healthy[groups != k], healthy[groups == k]
        row = {"group": int(k), "n_train": len(train), "n_test": len(test)}
        rows.append(row)
        if len(train) < MIN_HEALTHY:
            row["skipped"] = f"siklus sehat untuk latihan kurang dari {MIN_HEALTHY}"
            continue
        detector, cutoff = _fit_healthy(X, train)
        alarms = detector.score_samples(X.iloc[test]) < cutoff
        row.update(threshold=round(cutoff, 4), false_alarms=int(alarms.sum()))
        if len(faulty):
            row["detection_rate_faulty"] = round(float((detector.score_samples(X.iloc[faulty]) < cutoff).mean()), 4)
    n = sum(r["n_test"] for r in rows if "false_alarms" in r)
    errors = sum(r.get("false_alarms", 0) for r in rows)
    return {"n_healthy_sessions": len(rows), "group_method": "cycle_gap_gt_30_proxy",
            "healthy_group_folds": rows, "n_healthy_evaluated": n,
            "false_alarm_rate_unseen_session": round(errors / n, 4) if n else None}


def fit_anomaly(X, Y):
    """Detektor akhir memakai semua siklus sehat; ukuran jujurnya adalah false_alarm_rate_unseen_session."""
    healthy = np.flatnonzero(healthy_mask(Y))
    if len(healthy) < MIN_HEALTHY:
        raise ValueError(f"hanya ada {len(healthy)} siklus sehat; detektor anomali butuh minimal {MIN_HEALTHY}")
    iso, threshold = _fit_healthy(X, healthy)
    faulty = iso.score_samples(X[~healthy_mask(Y)])
    return iso, threshold, {
        "trained_on_healthy_cycles": int(len(healthy)), "n_healthy_total": int(healthy_mask(Y).sum()),
        "threshold": round(threshold, 4),
        **evaluate_alarm_groups(X, healthy, np.flatnonzero(~healthy_mask(Y))),
        "detection_rate_faulty": round(float((faulty < threshold).mean()), 4), "n_faulty": int(len(faulty)),
    }


def build_profiles(X, Y, source, Xall=None, Yall=None):
    """Bank siklus nyata untuk simulator. Diutamakan siklus split uji yang HANYA komponen itu rusak; bila kurang dari
    MIN_SINGLES, diambil dari seluruh dataset. Bank ini untuk putar ulang demo, bukan untuk mengukur akurasi."""
    if Xall is None:
        Xall, Yall = X, Y
    r = lambda arr: [[round(float(v), 4) for v in row] for row in arr]
    healthy = X[healthy_mask(Y)].to_numpy()
    if len(healthy) < 10:   # split uji terlalu sedikit siklus sehat: ambil dari seluruh data
        healthy = Xall[healthy_mask(Yall)].to_numpy()
    banks = {}
    for c, spec in COMPONENTS.items():
        banks[c] = {}
        for lv in spec["levels"][1:]:
            for Xs, Ys in ((X, Y), (Xall, Yall)):
                idx = np.where((Ys[c].to_numpy() == lv) & (degraded_count(Ys) == 1))[0]
                if len(idx) >= MIN_SINGLES:
                    break
            else:   # dataset tanpa cukup gangguan tunggal: ambil siklus yang komponen lainnya paling sehat
                idx = np.where(Yall[c].to_numpy() == lv)[0]
                idx = idx[np.argsort(degraded_count(Yall)[idx], kind="stable")]
            if len(idx):
                banks[c][str(lv)] = r(Xs.iloc[idx[:BANK_SIZE]].to_numpy())
    return {
        "source": source, "features": list(X.columns), "healthy": r(healthy[:BANK_SIZE * 2]), "banks": banks,
        "sensors": {s: {"name": SENSOR_INFO[s][0], "unit": SENSOR_INFO[s][1],
                        "min": SENSOR_LIMITS[s][0], "max": SENSOR_LIMITS[s][1]} for s in SENSORS},
        "components": {c: {"name": v["name"], "levels": v["levels"], "meaning": {str(k): m for k, m in v["meaning"].items()}}
                       for c, v in COMPONENTS.items()},
    }


def main():
    ap = argparse.ArgumentParser()
    g = ap.add_mutually_exclusive_group()
    g.add_argument("--download", action="store_true")
    g.add_argument("--data", type=str)
    g.add_argument("--demo", action="store_true")
    a = ap.parse_args()

    if a.demo:
        folder = HERE / "data" / "demo_uci_format"
        make_demo_data.make(folder)   # selalu bangkitkan ulang agar deterministik
        source = "demo_synthetic"
    elif a.download:
        folder = download_uci(HERE / "data" / "uci")
        source = dataset_source(folder)
    elif a.data:
        folder = Path(a.data)
        source = dataset_source(folder)
    else:
        ap.error("pilih --download, --data FOLDER, atau --demo")

    t0 = time.time()
    X, Y = load_uci(folder)
    print(f"Dataset: {len(X)} siklus, {X.shape[1]} fitur (sumber: {source})")

    strat = Y["cooler"].astype(str) + "_" + Y["pump"].astype(str)
    idx_tr, idx_te = train_test_split(np.arange(len(X)), test_size=0.25, random_state=SEED, stratify=strat)
    Xtr, Xte, Ytr, Yte = X.iloc[idx_tr], X.iloc[idx_te], Y.iloc[idx_tr], Y.iloc[idx_te]

    metrics = {"source": source, "n_cycles": int(len(X)), "n_train": int(len(Xtr)), "n_test": int(len(Xte)),
               "split": "acak stratifikasi 75/25, seed 42", "components": {}}
    rfs = {}
    cut = int(len(X) * 0.75)   # latih pada siklus awal, uji pada siklus akhir: ukuran generalisasi antar-sesi
    for c, spec in COMPONENTS.items():
        rf = new_forest().fit(Xtr, Ytr[c])
        pred = rf.predict(Xte)
        rfs[c] = rf
        metrics["components"][c] = {
            "accuracy": round(float(accuracy_score(Yte[c], pred)), 4),
            "macro_f1": round(float(f1_score(Yte[c], pred, average="macro")), 4),
            "sequential_accuracy": round(float(accuracy_score(
                Y[c].iloc[cut:], new_forest().fit(X.iloc[:cut], Y[c].iloc[:cut]).predict(X.iloc[cut:]))), 4),
            "classes": [int(v) for v in rf.classes_],
            "confusion_matrix": confusion_matrix(Yte[c], pred, labels=rf.classes_).tolist(),
        }
        print(f"  {c:12s} acc={metrics['components'][c]['accuracy']:.4f} macroF1={metrics['components'][c]['macro_f1']:.4f}"
              f" berurutan={metrics['components'][c]['sequential_accuracy']:.4f}")

    iso, threshold, metrics["anomaly"] = fit_anomaly(X, Y)
    print("  anomali:", metrics["anomaly"])

    # Evaluasi keputusan gabungan: apakah seluruh tingkat komponen benar pada satu siklus.
    allok = np.ones(len(Xte), dtype=bool)
    for c in COMPONENTS:
        allok &= rfs[c].predict(Xte) == Yte[c].to_numpy()
    metrics["all_components_exact_match"] = round(float(allok.mean()), 4)

    ART.mkdir(exist_ok=True)
    joblib.dump({"features": list(X.columns), "iso": iso, "threshold": threshold, "rfs": rfs, "source": source,
                 "ranges": {f: (float(X[f].min()), float(X[f].max())) for f in X.columns},
                 "trained_at": time.strftime("%Y-%m-%d %H:%M:%S")}, ART / "model.joblib", compress=3)
    (ART / "metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    prof = build_profiles(Xte, Yte, source, X, Y)
    (ART / "profiles.json").write_text(json.dumps(prof), encoding="utf-8")
    be = HERE.parent / "backend" / "assets"
    if be.exists():
        shutil.copy(ART / "profiles.json", be / "profiles.json")
        shutil.copy(ART / "metrics.json", be / "ml_metrics.json")
        print("Disalin ke", be)
    print(f"Selesai dalam {time.time() - t0:.1f} dtk. Artefak: {ART}")


if __name__ == "__main__":
    main()
