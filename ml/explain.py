"""Explainable AI helpers (zero extra dependencies: numpy + existing model/profiles artifacts).

Provides:
  - statistical_deviation: z-score relative to healthy UCI reference cycles
  - global_feature_importance: impurity-based feature_importances_ from Random Forest classifiers

Important:
  - Statistical deviation is contextual evidence, NOT direct model attribution or physical causation.
  - Global feature importance describes the model overall, NOT an individual prediction.
"""
from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

from data import SENSOR_INFO


def _parse_feature_meta(feature_name: str, sensor_info: dict[str, tuple[str, str]]) -> dict[str, str]:
    if "_" in feature_name:
        sensor_id, feature_type = feature_name.split("_", 1)
    else:
        sensor_id, feature_type = feature_name, "value"
    label, unit = sensor_info.get(sensor_id, (sensor_id, ""))
    return {
        "sensor_id": sensor_id,
        "sensor_label": label,
        "feature_type": feature_type,
        "unit": unit,
    }


def compute_reference_stats(profiles_path: Path, feature_names: list[str]) -> dict[str, dict[str, float]]:
    """Compute mean/std per feature from profiles['healthy'] in exact training feature order."""
    if not profiles_path.exists():
        return {}
    data = json.loads(profiles_path.read_text(encoding="utf-8"))
    healthy = data.get("healthy") or []
    prof_features = data.get("features") or []
    if not healthy or list(prof_features) != list(feature_names):
        return {}

    import numpy as np

    arr = np.asarray(healthy, dtype=float)
    if arr.ndim != 2 or arr.shape[1] != len(feature_names):
        return {}
    stats: dict[str, dict[str, float]] = {}
    for i, fname in enumerate(feature_names):
        col = arr[:, i]
        finite = col[np.isfinite(col)]
        if finite.size == 0:
            continue
        stats[fname] = {
            "mean": float(np.mean(finite)),
            "std": float(np.std(finite)),
            "count": float(finite.size),
        }
    return stats


def statistical_deviation(
    features: dict[str, float],
    feature_names: list[str],
    ref_stats: dict[str, dict[str, float]],
    top_k: int = 8,
    reference_population: str = "uci_healthy_cycles",
    sensor_info: dict[str, tuple[str, str]] = SENSOR_INFO,
) -> dict[str, Any]:
    if not ref_stats:
        return {
            "schema_version": "1.0",
            "method": "statistical_deviation",
            "availability": "unavailable",
            "reference_population": reference_population,
            "reason": "Statistik referensi siklus sehat tidak tersedia atau urutan fitur tidak cocok.",
            "items": [],
            "disclaimer": "Deviasi statistik bukan atribusi langsung model maupun bukti penyebab fisik gangguan.",
        }

    items: list[dict[str, Any]] = []
    for fname in feature_names:
        meta = _parse_feature_meta(fname, sensor_info)
        if fname not in features:
            items.append({
                "feature_name": fname,
                **meta,
                "observed_value": None,
                "reference_mean": None,
                "reference_std": None,
                "z_score": None,
                "availability_status": "missing_feature",
            })
            continue

        obs = features[fname]
        if not isinstance(obs, (int, float)) or not math.isfinite(float(obs)):
            items.append({
                "feature_name": fname,
                **meta,
                "observed_value": None,
                "reference_mean": None,
                "reference_std": None,
                "z_score": None,
                "availability_status": "invalid_input",
            })
            continue

        ref = ref_stats.get(fname)
        if not ref:
            items.append({
                "feature_name": fname,
                **meta,
                "observed_value": round(float(obs), 4),
                "reference_mean": None,
                "reference_std": None,
                "z_score": None,
                "availability_status": "missing_reference",
            })
            continue

        mean = ref["mean"]
        std = ref["std"]
        if not math.isfinite(std) or std <= 1e-12:
            items.append({
                "feature_name": fname,
                **meta,
                "observed_value": round(float(obs), 4),
                "reference_mean": round(mean, 4),
                "reference_std": round(std, 4),
                "z_score": None,
                "availability_status": "zero_variance",
            })
            continue

        z = (float(obs) - mean) / std
        items.append({
            "feature_name": fname,
            **meta,
            "observed_value": round(float(obs), 4),
            "reference_mean": round(mean, 4),
            "reference_std": round(std, 4),
            "z_score": round(z, 3),
            "availability_status": "available",
        })

    available = [i for i in items if i["availability_status"] == "available" and i["z_score"] is not None]
    available.sort(key=lambda x: abs(float(x["z_score"])), reverse=True)
    return {
        "schema_version": "1.0",
        "method": "statistical_deviation",
        "availability": "available" if available else "unavailable",
        "reference_population": reference_population,
        "items": available[: max(1, top_k)],
        "all_feature_count": len(feature_names),
        "unavailable_count": len(items) - len(available),
        "disclaimer": "Deviasi statistik (z-score) hanya menunjukkan seberapa jauh nilai sensor dari siklus sehat referensi; bukan atribusi langsung model maupun bukti penyebab fisik gangguan.",
    }


def global_feature_importance(
    rfs: dict[str, Any],
    feature_names: list[str],
    top_k: int = 8,
    sensor_info: dict[str, tuple[str, str]] = SENSOR_INFO,
) -> dict[str, Any]:
    classifiers: dict[str, Any] = {}
    for comp, rf in rfs.items():
        importances = getattr(rf, "feature_importances_", None)
        if importances is None or len(importances) != len(feature_names):
            classifiers[comp] = {
                "availability": "unavailable",
                "classes": [],
                "top_features": [],
            }
            continue
        ranked = sorted(
            [
                {
                    "feature_name": fname,
                    **_parse_feature_meta(fname, sensor_info),
                    "importance": round(float(val), 5),
                }
                for fname, val in zip(feature_names, importances)
            ],
            key=lambda x: x["importance"],
            reverse=True,
        )
        classifiers[comp] = {
            "availability": "available",
            "classes": [int(c) for c in getattr(rf, "classes_", [])],
            "top_features": ranked[: max(1, top_k)],
        }

    return {
        "schema_version": "1.0",
        "method": "global_feature_importance",
        "availability": "available" if any(v["availability"] == "available" for v in classifiers.values()) else "unavailable",
        "importance_basis": "random_forest_gini_impurity",
        "classifiers": classifiers,
        "disclaimer": "Global feature importance (impurity-based) mencerminkan rata-rata pengaruh fitur di seluruh data latih, bukan penjelasan prediksi individual, dan dapat bias pada fitur berkardinalitas tinggi.",
    }
