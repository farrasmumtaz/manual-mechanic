"""Fitur accumulator V2.4, sesuai PRD V2.4. Koreksi dan pemilihan fitur E hanya belajar dari data latih fold itu."""
import numpy as np
import pandas as pd

from common import COMPONENTS, eta2, load
from valve_features import VALVE, find_events, load_raw, transient, valve_splits

LEVELS = COMPONENTS["accumulator"]["levels"]
CONFIGS = {"A": "34 mean/std", "B": "mean/std PS1-3, FS1", "C": "transien PS1-3, FS1", "D": "A + C", "E": "C dikoreksi suhu dan debit"}
START = ["kenaikan", "waktu_50", "waktu_90", "slope_maks", "slope_10_90", "luas_kekurangan", "penurunan_terdalam"]
KEEP_E = 20


def start_features(ps1, rate=100):
    """Kenaikan PS1 pada detik 0-3, relatif terhadap level detik 2,5-3."""
    w = ps1[:, :3 * rate]
    end, first = w[:, round(2.5 * rate):].mean(axis=1), w[:, 0]
    rise = end - first
    part = (w - first[:, None]) / np.where(np.abs(rise) < 1e-9, 1e-9, rise)[:, None]
    reach = lambda q: (part >= q).argmax(axis=1) / rate
    t10, t50, t90 = reach(.1), reach(.5), reach(.9)
    return np.column_stack([rise, t50, t90, np.diff(w, axis=1).max(axis=1) * rate, .8 * rise / np.maximum(t90 - t10, 1 / rate), (end[:, None] - w).sum(axis=1) / rate, first - w.min(axis=1)])


class Compensated:
    """Konfigurasi E. fit() hanya menerima data latih; transform() tidak pernah melihat label."""

    def fit(self, F, Z, y, cooler):
        inside = lambda v: v - pd.DataFrame(v).groupby(y).transform("mean").to_numpy()   # intersep terpisah per tingkat
        self.center, self.slope = Z.mean(axis=0), np.linalg.lstsq(inside(Z), inside(F), rcond=None)[0]
        G = self.correct(F, Z)
        usable = [c for c in np.unique(cooler) if len(np.unique(y[cooler == c])) > 1]
        self.consistency = np.min([eta2(G[cooler == c], y[cooler == c]) for c in usable], axis=0)
        self.keep = np.argsort(-self.consistency, kind="stable")[:KEEP_E]
        return self

    def correct(self, F, Z):
        return F - (Z - self.center) @ self.slope

    def transform(self, F, Z):
        return self.correct(F, Z)[:, self.keep]


def prepare(folder):
    """X, Y, sinyal mentah, pembagian, fitur C beserta namanya, dan kovariat [TS1, FS1]."""
    X, Y = load(folder)
    raw, plan = load_raw(folder, VALVE), valve_splits(Y)
    events = [find_events({s: x[a] for s, x in raw.items()}) for folds in plan.values() for a, _ in folds]
    assert all(e == events[0] for e in events)   # sama di semua fold, jadi fitur cukup dihitung sekali
    T, names = transient(raw, events[0], VALVE)
    C = np.hstack([T, start_features(raw["PS1"])])
    return X, Y, raw, plan, C, names + [f"PS1 @0.0s {n}" for n in START], X[["TS1_mean", "FS1_mean"]].to_numpy()


def matrices(code, X, C, Z, y, cooler, a, b):
    """Fitur latih dan uji untuk satu konfigurasi dan satu fold, serta koreksinya bila ada."""
    if code == "E":
        e = Compensated().fit(C[a], Z[a], y[a], cooler[a])
        return e.transform(C[a], Z[a]), e.transform(C[b], Z[b]), e
    F = {"A": lambda: X.to_numpy(), "B": lambda: X[[f"{s}_{k}" for s in VALVE for k in ("mean", "std")]].to_numpy(), "C": lambda: C, "D": lambda: np.hstack([X.to_numpy(), C])}[code]()
    return F[a], F[b], None
