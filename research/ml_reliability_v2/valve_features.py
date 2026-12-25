"""Fitur valve V2.3. Saat perubahan beban dicari dari siklus latih saja, tanpa label."""
import hashlib
from pathlib import Path

import numpy as np
import pandas as pd

from common import SENSORS, splits

FAST = ["PS1", "PS2", "PS3", "PS4", "PS5", "PS6", "EPS1", "FS1", "FS2"]   # 100 Hz, kecuali FS 10 Hz
VALVE = ["PS1", "PS2", "PS3", "FS1"]   # sirkuit kerja: tekanan dan debitnya berubah saat katup membuka
BEFORE, AFTER = 0.5, 3.0               # detik di sekitar awal kejadian
STATS = ["perubahan_level", "puncak", "lembah", "rentang", "slope_maks", "slope_min", "luas", "waktu_respons_50", "settling_time", "std_berjalan_maks"]


def load_raw(folder, sensors):
    """{sensor: siklus x sampel}"""
    return {s: pd.read_csv(Path(folder) / f"{s}.txt", sep="\t", header=None, engine="c").to_numpy(dtype=float) for s in sensors}


def per_second(raw):
    return np.hstack([raw[s].reshape(len(raw[s]), 60, -1).mean(axis=2) for s in SENSORS])


def valve_splits(Y):
    old, pos, cooler = splits(Y), np.arange(len(Y)), Y["cooler"].to_numpy()
    return {"GROUP": old["group_by_condition"], "LOCO": [(pos[cooler != v], pos[cooler == v]) for v in (100, 20, 3)], "CHRONO": old["chronological_75_25"]}


def fold_hash(folds):
    return hashlib.sha256(b"".join(i.astype("int64").tobytes() for pair in folds for i in pair)).hexdigest()[:16]


def activity(raw_train):
    """Besar perubahan sinyal per 0,1 detik, rata-rata semua siklus latih dan sensor (tiap sensor dibagi simpangan bakunya)."""
    total = np.zeros(599)
    for x in raw_train.values():
        tenth = x.reshape(len(x), 600, -1).mean(axis=2)
        total += np.abs(np.diff(tenth, axis=1)).mean(axis=0) / (tenth.std() or 1)
    return total / len(raw_train)


def find_events(raw_train, share=.1, apart=5.0):
    """Awal tiap perubahan beban (detik). raw_train hanya boleh berisi siklus latih; fungsi ini tidak menerima label.
    Puncak aktivitas di atas share x puncak terbesar, berjarak minimal `apart` detik, lalu mundur ke awal kenaikannya."""
    a = activity(raw_train)
    a = np.maximum(a - np.median(a), 0)   # derau latar bukan perubahan beban
    a[:10] = 0   # detik pertama tidak punya level sebelum kejadian
    limit, events = share * a.max(), []
    while (peak := int(a.argmax())) and a[peak] >= limit:
        start = peak
        while start and a[start - 1] >= .1 * a[peak]:
            start -= 1
        events.append(start / 10)
        a[max(0, peak - int(apart * 10)):peak + int(apart * 10)] = 0
    return sorted(e for e in events if e >= BEFORE and e + AFTER <= 60)


def transient(raw, events, sensors):
    """Fitur tiap (sensor, kejadian), semuanya relatif terhadap level sebelum kejadian."""
    columns, names = [], []
    for s in sensors:
        rate = raw[s].shape[1] // 60
        for e in events:
            w = raw[s][:, round((e - BEFORE) * rate):round((e + AFTER) * rate)]
            lead, tail = round(BEFORE * rate), max(round(.5 * rate), 1)
            pre = w[:, :max(lead - round(.1 * rate), 1)].mean(axis=1, keepdims=True)
            d = w - pre
            post, slope = d[:, -tail:].mean(axis=1), np.diff(d, axis=1) * rate
            top, low = d.max(axis=1), d.min(axis=1)
            size = np.abs(d).max(axis=1, keepdims=True)
            unsettled = np.abs(d - post[:, None]) > .05 * (top - low)[:, None]
            k = max(round(.2 * rate), 2)
            rolling = np.lib.stride_tricks.sliding_window_view(d, k, axis=1).std(axis=2).max(axis=1)
            columns += [post, top, low, top - low, slope.max(axis=1), slope.min(axis=1), d.mean(axis=1) * (BEFORE + AFTER),
                        (np.abs(d) >= .5 * size).argmax(axis=1) / rate - BEFORE,
                        np.where(unsettled.any(axis=1), w.shape[1] - unsettled[:, ::-1].argmax(axis=1), 0) / rate - BEFORE, rolling]
            names += [f"{s} @{e:.1f}s {k}" for k in STATS]
    return np.column_stack(columns), names
