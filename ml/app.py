"""Layanan inferensi ML (FastAPI). Dipanggil oleh backend NestJS.

Endpoint:
  GET  /health
  GET  /meta      metadata model + metrik evaluasi
  POST /explain   {"features": {...}, "components": ["pump"]} -> SHAP p_degraded tiap komponen yang diminta
  POST /predict   {"features": {"PS1_mean": 160.2, ...}} -> anomali + tingkat kerusakan tiap komponen
"""
from __future__ import annotations

import hashlib
import io
import json
import os
import threading
import warnings
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel
from sklearn.exceptions import InconsistentVersionWarning

from data import COMPONENTS, severity
from explain import (
    background_fingerprint,
    build_shap_explainers,
    compute_reference_stats,
    explainer_version,
    global_feature_importance,
    load_background,
    load_explanation_card,
    local_shap_attribution,
    statistical_deviation,
)
from xrl import explain_advisory

HERE = Path(__file__).resolve().parent
ART = Path(os.getenv("ML_ARTIFACTS", HERE / "artifacts"))
API_KEY = os.getenv("ML_API_KEY", "").strip()

app = FastAPI(title="ManualMechanic ML", version="1.0")
# Tanpa identitas ini prediksi tetap berjalan; hanya penjelasannya yang tidak bisa diberikan.
UNVERIFIED = {"model_fingerprint": None, "background_fingerprint": None, "explainer_version": None}
_m = None
_ref_stats: dict[str, dict[str, float]] | None = None
_global_imp: dict[str, object] | None = None
_explainers: dict[str, object] | None = None
_cached_model_id: int | None = None
_cache_lock = threading.Lock()
_xrl_policy: dict | None = None


class XrlAdvisoryReq(BaseModel):
    state: dict


def model():
    global _m
    if _m is None:
        p = ART / "model.joblib"
        if not p.exists():
            raise HTTPException(503, "model belum dilatih: jalankan python train.py")
        try:
            with warnings.catch_warnings():
                warnings.simplefilter("error", InconsistentVersionWarning)
                blob = p.read_bytes()
                loaded = joblib.load(io.BytesIO(blob))
            sample = pd.DataFrame([[0.0] * len(loaded["features"])], columns=loaded["features"])
            loaded["iso"].score_samples(sample)
            loaded["ranges"].items()
            for rf in loaded["rfs"].values():
                rf.predict_proba(sample)
            # Sidik jari dari byte yang benar-benar dimuat; nama dan tanggal model tidak cukup untuk membuktikan modelnya sama.
            background = load_background(ART / "profiles.json", loaded["features"])
            loaded["provenance"] = {
                "model_fingerprint": hashlib.sha256(blob).hexdigest(),
                "background_fingerprint": background_fingerprint(background, loaded["features"]) if background else None,
                "explainer_version": explainer_version(),
            }
            loaded["background"] = background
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


class ExplainReq(Req):
    components: list[str] | None = None


@app.get("/health")
def health():
    m = model()
    return {"ok": True, "source": m["source"]}


@app.get("/meta", dependencies=[Depends(auth)])
def meta():
    m = model()
    mt = json.loads((ART / "metrics.json").read_text(encoding="utf-8")) if (ART / "metrics.json").exists() else {}
    return {"source": m["source"], "trained_at": m["trained_at"], "features": m["features"], "metrics": mt}


def _ensure_explain_cache(m):
    global _ref_stats, _global_imp, _explainers, _cached_model_id
    mid = id(m)
    if _cached_model_id != mid:
        with _cache_lock:
            if _cached_model_id != mid:
                _ref_stats = compute_reference_stats(ART / "profiles.json", m["features"])
                _global_imp = global_feature_importance(m["rfs"], m["features"])
                _explainers = build_shap_explainers(m["rfs"], m.get("background"))
                _cached_model_id = mid
    return _ref_stats, _global_imp, _explainers


@app.get("/explain/global", dependencies=[Depends(auth)])
def explain_global():
    m = model()
    _, gimp, _ = _ensure_explain_cache(m)
    return {
        "source": m["source"],
        "trained_at": m["trained_at"],
        "feature_count": len(m["features"]),
        **gimp,
    }


@app.post("/explain", dependencies=[Depends(auth)])
def explain(req: ExplainReq):
    m = model()
    if unknown := [c for c in req.components or [] if c not in m["rfs"]]:
        raise HTTPException(422, f"komponen tidak dikenal: {unknown[:4]}")
    # Pengulangan tidak menambah jawaban, hanya mengulang hitungan yang berat.
    components = None if req.components is None else list(dict.fromkeys(req.components))
    pred = predict(req)
    ref_st, gimp, explainers = _ensure_explain_cache(m)
    provenance = m.get("provenance", UNVERIFIED)
    return {
        **pred,
        "explanations": {
            "schema_version": "1.0",
            "statistical_deviation": statistical_deviation(req.features, m["features"], ref_st),
            "global_feature_importance": gimp,
            "local_shap_attribution": {
                **local_shap_attribution(
                    explainers,
                    m["rfs"],
                    [req.features[f] for f in m["features"]],
                    m["features"],
                    {c: spec["levels"][0] for c, spec in COMPONENTS.items()},
                    m.get("background"),
                    components,
                ),
                **provenance,
                "card": load_explanation_card(ART / "explanation_card.json", provenance["model_fingerprint"], provenance["background_fingerprint"]),
            },
            "isolation_forest_note": {
                "method": "anomaly_score_context",
                "availability": "available",
                "is_probability": False,
                "note": "Anomaly score Isolation Forest bukan probabilitas gangguan; gunakan statistical_deviation sebagai konteks pendukung.",
            },
        },
    }


@app.post("/xrl/advisory", dependencies=[Depends(auth)])
def xrl_advisory(req: XrlAdvisoryReq):
    if os.getenv("XRL_ADVISORY_ENABLED", "").lower() != "true":
        raise HTTPException(404, "XRL advisory endpoint disabled")
    return explain_advisory(_xrl_policy, req.state)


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
    # Ikut di jawaban supaya identitas model melekat pada inferensi ini, bukan pada model yang aktif belakangan.
    return {"model_version": f'{m["source"]}@{m["trained_at"]}' if m.get("trained_at") else None,
            **m.get("provenance", UNVERIFIED),
            "anomaly": {"score": round(score, 4), "threshold": round(m["threshold"], 4), "is_anomaly": bool(out_of_range) or score < m["threshold"]},
            "out_of_range": out_of_range, "components": comps, "source": m["source"]}
