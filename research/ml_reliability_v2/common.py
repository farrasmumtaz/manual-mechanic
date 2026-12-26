"""Bagian bersama diagnosis ML Reliability V2. Model hanya hidup di memori; tidak ada artefak produksi yang ditulis."""
import json
import sys
import warnings
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "ml"))

from data import COMPONENTS, SENSORS, load_uci  # noqa: E402
from evaluate_reliability import condition_groups, dataset_hash, splits  # noqa: E402,F401
from train import SEED, healthy_mask, new_forest  # noqa: E402,F401

warnings.filterwarnings("ignore", message=".*sklearn.utils.parallel.delayed.*")

OUT = ROOT / "docs" / "research" / "ml-reliability-v2"
EVALUATION = ROOT / "docs" / "ml-reliability" / "evaluation.json"
HEALTHY = {c: spec["levels"][0] for c, spec in COMPONENTS.items()}
THERMAL = [f"{s}_{k}" for s in ("TS1", "TS2", "TS3", "TS4", "CE", "CP") for k in ("mean", "std")]


def load(folder):
    """Dataset yang sidik jarinya sama dengan evaluasi sebelumnya; selain itu berhenti."""
    expected = json.loads(EVALUATION.read_text(encoding="utf-8"))["dataset_sha256"]
    if dataset_hash(folder) != expected:
        raise SystemExit("dataset berbeda dari yang dipakai docs/ml-reliability/evaluation.json")
    return load_uci(folder)


def condition_runs(Y):
    """Nomor blok siklus berurutan yang keempat labelnya tidak berubah."""
    g = pd.Series(condition_groups(Y))
    return (g != g.shift()).cumsum().to_numpy() - 1


def p_degraded(rf, X, component):
    return 1 - rf.predict_proba(X)[:, list(rf.classes_).index(HEALTHY[component])]


def eta2(x, labels):
    """Bagian variasi tiap kolom x yang dijelaskan oleh kelompok labels (0-1)."""
    x = np.asarray(x, dtype=float)
    x = x[:, None] if x.ndim == 1 else x
    total = ((x - x.mean(axis=0)) ** 2).sum(axis=0)
    between = sum((labels == v).sum() * (x[labels == v].mean(axis=0) - x.mean(axis=0)) ** 2 for v in np.unique(labels))
    return np.divide(between, total, out=np.zeros_like(total), where=total > 0)


def plain(v):
    if isinstance(v, dict):
        return {str(k): plain(x) for k, x in v.items()}
    if isinstance(v, (list, tuple, np.ndarray)):
        return [plain(x) for x in v]
    if isinstance(v, (np.bool_, bool)):
        return bool(v)
    if isinstance(v, (np.integer, int)):
        return int(v)
    return round(float(v), 4) if isinstance(v, (np.floating, float)) else v


def save(name, data):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / name).write_text(json.dumps(plain(data), indent=1, allow_nan=False, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")


def save_csv(name, frame):
    OUT.mkdir(parents=True, exist_ok=True)
    frame.round(4).to_csv(OUT / name, index=False, lineterminator="\n")


def heatmap(name, title, note, panels, cell=(70, 18), left=110):
    """Peta panas satu warna (0 terang, 1 gelap). panels = [(judul, label baris, label kolom, nilai 0-1, teks)]."""
    w, h = cell
    out, x0, height = [], left, 0
    for head, rows, cols, values, texts in panels:
        out.append(f'<text x="{x0}" y="58" font-weight="600" fill="#191919">{head}</text>')
        for j, col in enumerate(cols):
            for k, part in enumerate(str(col).split("|")):
                out.append(f'<text x="{x0 + j * w + w / 2}" y="{76 + 13 * k}" text-anchor="middle" font-size="11">{part}</text>')
        for i, row in enumerate(rows):
            y = 98 + i * h
            out.append(f'<text x="{x0 - 8}" y="{y + h - 5}" text-anchor="end" font-size="11">{row}</text>')
            for j in range(len(cols)):
                v = min(max(float(values[i][j]), 0), 1)
                r, g, b = (round(a + (z - a) * v) for a, z in ((240, 13), (245, 71), (252, 161)))
                out.append(f'<rect x="{x0 + j * w + 1}" y="{y + 1}" width="{w - 2}" height="{h - 2}" fill="rgb({r},{g},{b})"/>'
                           f'<text x="{x0 + j * w + w / 2}" y="{y + h - 5}" text-anchor="middle" font-size="11" fill="{"#fff" if v > .5 else "#191919"}">{texts[i][j]}</text>')
        x0 += len(cols) * w + left
        height = max(height, 98 + len(rows) * h)
    svg = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {x0 - left + 24} {height + 34}" role="img" aria-label="{title}" '
           'font-family="system-ui, sans-serif" font-size="12" fill="#555">',
           f'<rect width="{x0 - left + 24}" height="{height + 34}" fill="#fff"/>',
           f'<text x="16" y="26" font-size="16" font-weight="600" fill="#191919">{title}</text>', *out,
           f'<text x="16" y="{height + 22}" font-size="11">{note}</text>', "</svg>", ""]
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / name).write_text("\n".join(svg), encoding="utf-8", newline="\n")
