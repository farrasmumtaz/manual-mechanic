"""Controlled isolated A/B/C/D benchmark for Phase N.2 Explainable AI.

Compares on identical inputs and artifacts with warm-up and alternating order:
  A: Original predict (no XAI)
  B: Zero-dependency XAI without caching (recompute ref_stats + global importance per call)
  C: Cached statistical + global XAI (no SHAP)
  D: Cached XAI + local SHAP (TreeExplainer)
"""
from __future__ import annotations

import ctypes
import json
import math
import statistics
import sys
import time
from pathlib import Path

import pandas as pd

ML_DIR = Path(__file__).resolve().parents[1]
if str(ML_DIR) not in sys.path:
    sys.path.insert(0, str(ML_DIR))

import app as ml_app  # noqa: E402
from explain import (  # noqa: E402
    build_shap_explainers,
    compute_reference_stats,
    global_feature_importance,
    local_shap_attribution,
    statistical_deviation,
)


def _peak_rss_mb() -> float:
    if sys.platform == "win32":
        class PROCESS_MEMORY_COUNTERS(ctypes.Structure):
            _fields_ = [
                ("cb", ctypes.c_ulong),
                ("PageFaultCount", ctypes.c_ulong),
                ("PeakWorkingSetSize", ctypes.c_size_t),
                ("WorkingSetSize", ctypes.c_size_t),
                ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
                ("QuotaPagedPoolUsage", ctypes.c_size_t),
                ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
                ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
                ("PagefileUsage", ctypes.c_size_t),
                ("PeakPagefileUsage", ctypes.c_size_t),
            ]

        pmc = PROCESS_MEMORY_COUNTERS()
        pmc.cb = ctypes.sizeof(PROCESS_MEMORY_COUNTERS)
        handle = ctypes.windll.kernel32.GetCurrentProcess()
        if ctypes.windll.psapi.GetProcessMemoryInfo(handle, ctypes.byref(pmc), pmc.cb):
            return round(pmc.PeakWorkingSetSize / (1024 * 1024), 2)
    try:
        import resource

        usage = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
        return round(usage / (1024 * 1024 if sys.platform == "darwin" else 1024), 2)
    except Exception:
        return -1.0


def _stats(samples: list[float]) -> dict[str, float]:
    s = sorted(samples)
    p95_idx = min(len(s) - 1, math.ceil(0.95 * len(s)) - 1)
    return {
        "n": len(s),
        "mean_ms": round(statistics.mean(s), 3),
        "median_ms": round(statistics.median(s), 3),
        "p95_ms": round(s[p95_idx], 3),
        "std_ms": round(statistics.stdev(s), 3) if len(s) > 1 else 0.0,
    }


def main() -> None:
    m = ml_app.model()
    profiles_path = ml_app.ART / "profiles.json"

    t0 = time.perf_counter()
    ref_cached = compute_reference_stats(profiles_path, m["features"])
    gimp_cached = global_feature_importance(m["rfs"], m["features"])
    cold_c_ms = (time.perf_counter() - t0) * 1000

    t1 = time.perf_counter()
    explainers = build_shap_explainers(m["rfs"])
    cold_d_shap_ms = (time.perf_counter() - t1) * 1000

    feats = {f: ref_cached[f]["mean"] if f in ref_cached else 0.0 for f in m["features"]}
    req = ml_app.Req(features=feats)
    iso_note = {
        "method": "anomaly_score_context",
        "availability": "available",
        "is_probability": False,
        "note": "Anomaly score Isolation Forest bukan probabilitas gangguan; gunakan statistical_deviation sebagai konteks pendukung.",
    }

    def run_a():
        return ml_app.predict(req)

    def run_b():
        pred = ml_app.predict(req)
        ref_st = compute_reference_stats(profiles_path, m["features"])
        gimp = global_feature_importance(m["rfs"], m["features"])
        return {
            **pred,
            "explanations": {
                "schema_version": "1.0",
                "statistical_deviation": statistical_deviation(req.features, m["features"], ref_st),
                "global_feature_importance": gimp,
                "local_shap_attribution": {
                    "schema_version": "1.0",
                    "method": "local_shap_attribution",
                    "availability": "unavailable",
                    "contributions": [],
                },
                "isolation_forest_note": iso_note,
            },
        }

    def run_c():
        pred = ml_app.predict(req)
        return {
            **pred,
            "explanations": {
                "schema_version": "1.0",
                "statistical_deviation": statistical_deviation(req.features, m["features"], ref_cached),
                "global_feature_importance": gimp_cached,
                "local_shap_attribution": {
                    "schema_version": "1.0",
                    "method": "local_shap_attribution",
                    "availability": "unavailable",
                    "contributions": [],
                },
                "isolation_forest_note": iso_note,
            },
        }

    def run_d():
        pred = ml_app.predict(req)
        x_df = pd.DataFrame([[req.features[f] for f in m["features"]]], columns=m["features"])
        return {
            **pred,
            "explanations": {
                "schema_version": "1.0",
                "statistical_deviation": statistical_deviation(req.features, m["features"], ref_cached),
                "global_feature_importance": gimp_cached,
                "local_shap_attribution": local_shap_attribution(
                    explainers,
                    m["rfs"],
                    x_df,
                    m["features"],
                    pred["components"],
                    m["source"],
                    str(m.get("trained_at", "1.0")),
                ),
                "isolation_forest_note": iso_note,
            },
        }

    configs = [("A_predict_only", run_a), ("B_zero_dep_uncached", run_b), ("C_cached_stat_global", run_c), ("D_cached_with_shap", run_d)]

    # Verify prediction parity before timing
    outputs = {name: fn() for name, fn in configs}
    base = outputs["A_predict_only"]
    for name, out in outputs.items():
        assert out["anomaly"] == base["anomaly"], f"{name} anomaly mismatch"
        assert out["components"] == base["components"], f"{name} components mismatch"

    payload_bytes = {name: len(json.dumps(out).encode("utf-8")) for name, out in outputs.items()}

    # Warm-up (5 iterations each)
    for _ in range(5):
        for _, fn in configs:
            fn()

    # Timed alternating iterations (N=30)
    timings: dict[str, list[float]] = {name: [] for name, _ in configs}
    n_iters = 30
    for _ in range(n_iters):
        for name, fn in configs:
            ts = time.perf_counter()
            fn()
            timings[name].append((time.perf_counter() - ts) * 1000)

    report = {
        "python": sys.version.split()[0],
        "source": m["source"],
        "feature_count": len(m["features"]),
        "prediction_parity": "PASS (exact match across A, B, C, D)",
        "cold_init_c_stat_global_ms": round(cold_c_ms, 2),
        "cold_init_d_shap_ms": round(cold_d_shap_ms, 2),
        "cold_init_d_total_ms": round(cold_c_ms + cold_d_shap_ms, 2),
        "peak_rss_mb": _peak_rss_mb(),
        "configs": {
            name: {
                **_stats(timings[name]),
                "payload_bytes": payload_bytes[name],
            }
            for name, _ in configs
        },
    }
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
