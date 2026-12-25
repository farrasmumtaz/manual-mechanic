"""Explainable AI helpers (numpy + existing model/profiles artifacts + optional shap TreeExplainer).

Provides:
  - statistical_deviation: z-score relative to healthy UCI reference cycles
  - global_feature_importance: impurity-based feature_importances_ from Random Forest classifiers
  - build_shap_explainers / local_shap_attribution: which features moved p_degraded of a component away from
    the average healthy UCI cycle (interventional TreeExplainer)

Important:
  - Statistical deviation is contextual evidence, NOT direct model attribution or physical causation.
  - Global feature importance describes the model overall, NOT an individual prediction.
  - SHAP attribution explains model output (probability space for RF), NOT physical causation.
"""
from __future__ import annotations

import hashlib
import importlib.metadata
import json
import math
from pathlib import Path
from typing import Any

from data import SENSOR_INFO

# What is explained: 1 - P(healthy level) of one component. Not the predicted level and not the diagnosis score.
TARGET = "p_degraded"
# Allowed |base + sum(all contributions) - p_degraded|: 0.1 point. Floating-point sums are never exactly equal;
# the largest difference measured on held-out cycles is in artifacts/explanation_card.json.
ADDITIVITY_TOLERANCE = 1e-3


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
    reference_population: str = "uci_healthy_simulator_profiles",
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
        "disclaimer": "Deviasi statistik (z-score) dihitung terhadap profiles.json['healthy'] (profil siklus sehat dataset UCI, bukan baseline pabrik nyata) dan bukan bukti kausalitas fisik.",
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


def load_background(profiles_path: Path, feature_names: list[str]) -> list[list[float]] | None:
    """Healthy UCI cycles used as the SHAP reference, or None when they do not fit this model."""
    try:
        data = json.loads(profiles_path.read_text(encoding="utf-8"))
        rows = [[float(v) for v in row] for row in data["healthy"]]
    except (OSError, ValueError, KeyError, TypeError):
        return None
    if list(data.get("features") or []) != list(feature_names) or not rows:
        return None
    if any(len(row) != len(feature_names) or not all(map(math.isfinite, row)) for row in rows):
        return None
    return rows


def background_fingerprint(rows: list[list[float]], feature_names: list[str]) -> str:
    """SHA-256 of the values themselves, so line endings or formatting of the file do not matter."""
    return hashlib.sha256(json.dumps([list(feature_names), rows], separators=(",", ":")).encode()).hexdigest()


def explainer_version() -> str | None:
    """Read from package metadata: importing shap takes seconds and /predict must not wait for it."""
    try:
        return f"shap-{importlib.metadata.version('shap')}/tree/interventional/{TARGET}/1"
    except importlib.metadata.PackageNotFoundError:
        return None


def build_shap_explainers(rfs: dict[str, Any], background: list[list[float]] | None) -> dict[str, Any]:
    """One TreeExplainer per component, measured against the healthy cycles. Empty when anything is missing."""
    if not background:
        return {}
    try:
        import numpy as np
        import shap  # type: ignore[import-not-found]
    except Exception:
        return {}
    data = np.asarray(background, dtype=float)
    explainers: dict[str, Any] = {}
    for comp, rf in rfs.items():
        try:
            explainers[comp] = shap.TreeExplainer(rf, data=data, feature_perturbation="interventional", model_output="raw")
        except Exception:
            continue
    return explainers


def explain_degraded(explainer: Any, rf: Any, x: Any, healthy_level: int, model_output: float) -> tuple[float, list[float]]:
    """(base value, one contribution per feature) for p_degraded = 1 - P(healthy level).

    Raises ValueError when base + every contribution is not the model output within ADDITIVITY_TOLERANCE.
    """
    import numpy as np

    k = [int(c) for c in rf.classes_].index(healthy_level)
    values = np.asarray(explainer.shap_values(x), dtype=float)
    expected = np.asarray(explainer.expected_value, dtype=float).ravel()
    if values.shape != (1, x.shape[1], len(rf.classes_)) or expected.size != len(rf.classes_):
        raise ValueError(f"unexpected SHAP shape {values.shape}")
    base, contributions = 1.0 - float(expected[k]), (-values[0, :, k]).tolist()
    if not abs(base + math.fsum(contributions) - model_output) <= ADDITIVITY_TOLERANCE:
        raise ValueError("SHAP contributions do not add up to the model output")
    return base, contributions


def local_shap_attribution(
    explainers: dict[str, Any],
    rfs: dict[str, Any],
    x_row: list[float],
    feature_names: list[str],
    healthy_levels: dict[str, int],
    background: list[list[float]] | None,
    components: list[str] | None = None,
    sensor_info: dict[str, tuple[str, str]] = SENSOR_INFO,
) -> dict[str, Any]:
    """Explain p_degraded of each requested component. A component that fails is unavailable; the others still answer."""
    import numpy as np
    import pandas as pd

    out: dict[str, Any] = {}
    x = pd.DataFrame([x_row], columns=feature_names)
    reference = np.asarray(background, dtype=float).mean(axis=0) if background else None
    for comp in components if components is not None else list(rfs):
        rf, explainer = rfs.get(comp), explainers.get(comp)
        if rf is None or explainer is None or reference is None:
            out[comp] = {"availability": "unavailable", "reason": "explainer_unavailable"}
            continue
        try:
            healthy = healthy_levels[comp]
            model_output = 1.0 - float(rf.predict_proba(x)[0][[int(c) for c in rf.classes_].index(healthy)])
            base, contributions = explain_degraded(explainer, rf, x, healthy, model_output)
            out[comp] = {
                "availability": "available",
                "target": TARGET,
                "base_value": round(base, 6),
                "model_output": round(model_output, 6),
                "additivity_error": round(abs(base + math.fsum(contributions) - model_output), 6),
                # Every feature, not only the largest, so the caller can check the whole sum itself.
                "contributions": [
                    {
                        "feature_name": name,
                        **_parse_feature_meta(name, sensor_info),
                        "observed_value": float(x_row[i]),
                        "reference_value": round(float(reference[i]), 6),
                        "contribution": round(contributions[i], 6),
                    }
                    for i, name in enumerate(feature_names)
                ],
            }
        except Exception as err:
            out[comp] = {"availability": "unavailable", "reason": f"shap_failed ({type(err).__name__})"}
    any_ok = any(v["availability"] == "available" for v in out.values())
    return {
        "schema_version": "2.0",
        "method": "local_shap_attribution",
        "availability": "available" if any_ok else "unavailable",
        "target": TARGET,
        "classifiers": out,
        "disclaimer": "Kontribusi SHAP menjelaskan keluaran model Random Forest; bukan bukti penyebab fisik.",
    }


def load_explanation_card(path: Path, model_fingerprint: str | None, bg_fingerprint: str | None) -> dict[str, Any] | None:
    """Evaluation figures measured by evaluate_explanations.py. They belong to one model and one reference only."""
    try:
        card = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    if not model_fingerprint or card.get("model_fingerprint") != model_fingerprint or card.get("background_fingerprint") != bg_fingerprint:
        return None
    return card
