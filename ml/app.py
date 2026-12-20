"""Layanan inferensi ML (FastAPI). Dipanggil oleh backend NestJS.

Endpoint:
  GET  /health
  GET  /meta      metadata model + metrik evaluasi
  POST /predict   {"features": {"PS1_mean": 160.2, ...}} -> anomali + tingkat kerusakan tiap komponen
"""
from __future__ import annotations

import json
import os
import warnings
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel
from sklearn.exceptions import InconsistentVersionWarning

from data import COMPONENTS, severity
from explain import compute_reference_stats, global_feature_importance, statistical_deviation

HERE = Path(__file__).resolve().parent
ART = Path(os.getenv("ML_ARTIFACTS", HERE / "artifacts"))
API_KEY = os.getenv("ML_API_KEY", "").strip()

app = FastAPI(title="ManualMechanic ML", version="1.0")
_m = None
_ref_stats: dict[str, dict[str, float]] | None = None


def model():
    global _m
    if _m is None:
        p = ART / "model.joblib"
        if not p.exists():
            raise HTTPException(503, "model belum dilatih: jalankan python train.py")
        try:
            with warnings.catch_warnings():
                warnings.simplefilter("error", InconsistentVersionWarning)
                loaded = joblib.load(p)
            sample = pd.DataFrame([[0.0] * len(loaded["features"])], columns=loaded["features"])
            loaded["iso"].score_samples(sample)
            loaded["ranges"].items()
            for rf in loaded["rfs"].values():
                rf.predict_proba(sample)
            _m = loaded
        except InconsistentVersionWarning as e:
            raise HTTPException(503, (
                f"versi scikit-learn tidak cocok: model {e.original_sklearn_version}, runtime {e.current_sklearn_version}; "
                "gunakan environment sesuai requirements.txt atau latih ulang di runtime ini dengan python train.py --demo"
            )) from e
        except Exception as e:
            raise HTTPException(503, f"model tidak dapat dimuat ({type(e).__name__}); latih ulang di mesin ini: python train.py --demo atau --download")
    return _m


def auth(x_api_key: str = Header(default="")):
    if API_KEY and x_api_key != API_KEY:
        raise HTTPException(401, "API key salah")


class Req(BaseModel):
    features: dict[str, float]


@app.get("/health")
def health():
    m = model()
    return {"ok": True, "source": m["source"]}


@app.get("/meta", dependencies=[Depends(auth)])
def meta():
    m = model()
    mt = json.loads((ART / "metrics.json").read_text(encoding="utf-8")) if (ART / "metrics.json").exists() else {}
    return {"source": m["source"], "trained_at": m["trained_at"], "features": m["features"], "metrics": mt}


def ref_stats(feature_names: list[str]) -> dict[str, dict[str, float]]:
    global _ref_stats
    if _ref_stats is None:
        _ref_stats = compute_reference_stats(ART / "profiles.json", feature_names)
    return _ref_stats


@app.get("/explain/global", dependencies=[Depends(auth)])
def explain_global():
    m = model()
    return {
        "source": m["source"],
        "trained_at": m["trained_at"],
        "feature_count": len(m["features"]),
        **global_feature_importance(m["rfs"], m["features"]),
    }


@app.post("/explain", dependencies=[Depends(auth)])
def explain(req: Req):
    pred = predict(req)
    m = model()
    return {
        **pred,
        "explanations": {
            "schema_version": "1.0",
            "statistical_deviation": statistical_deviation(req.features, m["features"], ref_stats(m["features"])),
            "global_feature_importance": global_feature_importance(m["rfs"], m["features"]),
            "local_shap_attribution": {
                "schema_version": "1.0",
                "method": "local_shap_attribution",
                "availability": "unavailable",
                "reason": "SHAP belum diinstal; menunggu persetujuan dependency (lihat docs/ai-architecture/PHASE_N_EXPLAINABLE_AI.md).",
                "contributions": [],
            },
            "isolation_forest_note": {
                "method": "anomaly_score_context",
                "availability": "available",
                "is_probability": False,
                "note": "Anomaly score Isolation Forest bukan probabilitas gangguan; gunakan statistical_deviation sebagai konteks pendukung.",
            },
        },
    }


@app.post("/predict", dependencies=[Depends(auth)])
def predict(req: Req):
    m = model()
    miss = [f for f in m["features"] if f not in req.features]
    if miss:
        raise HTTPException(422, f"fitur hilang: {miss[:5]}")
    x = pd.DataFrame([[req.features[f] for f in m["features"]]], columns=m["features"])
    if not np.isfinite(x.to_numpy()).all():
        raise HTTPException(422, "fitur memuat nilai tidak valid")
    score = float(m["iso"].score_samples(x)[0])
    # Hutan acak tidak bisa mengekstrapolasi: nilai jauh di luar data latih tidak boleh lolos sebagai normal.
    out_of_range = [f for f, (lo, hi) in m["ranges"].items()
                    if not lo - (hi - lo) <= req.features[f] <= hi + (hi - lo)]
    comps = {}
    for c, rf in m["rfs"].items():
        p = rf.predict_proba(x)[0]
        k = int(np.argmax(p))
        level = int(rf.classes_[k])
        comps[c] = {
            "level": level, "severity": round(severity(c, level), 3), "confidence": round(float(p[k]), 4),
            "probs": {str(int(cl)): round(float(v), 4) for cl, v in zip(rf.classes_, p)},
            "p_degraded": round(float(1 - p[list(rf.classes_).index(COMPONENTS[c]["levels"][0])]), 4),
        }
    return {"anomaly": {"score": round(score, 4), "threshold": round(m["threshold"], 4), "is_anomaly": bool(out_of_range) or score < m["threshold"]},
            "out_of_range": out_of_range, "components": comps, "source": m["source"]}
