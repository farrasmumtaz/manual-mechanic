"""Bagian 6 dan Isolation Forest: apa yang bisa dan tidak bisa diuji dengan dataset ini.

python research/ml_reliability_v2/dataset_limits.py --data <folder UCI>
"""
import argparse

import numpy as np
from sklearn.neighbors import NearestNeighbors
from sklearn.preprocessing import StandardScaler

from common import COMPONENTS, condition_groups, condition_runs, healthy_mask, load, save, splits
from train import _fit_healthy


def icc(x, g):
    """Korelasi dalam kelompok (ANOVA satu arah) tiap kolom; dekat 1 berarti anggota satu blok nyaris salinan."""
    sizes = np.bincount(g)
    k, n = len(sizes), len(g)
    means = np.array([np.bincount(g, x[:, j]) / sizes for j in range(x.shape[1])]).T
    between = (sizes[:, None] * (means - x.mean(axis=0)) ** 2).sum(axis=0) / (k - 1)
    within = ((x - means[g]) ** 2).sum(axis=0) / (n - k)
    n0 = (n - (sizes ** 2).sum() / n) / (k - 1)
    return (between - within) / (between + (n0 - 1) * within)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    X, Y = load(ap.parse_args().data)
    n, cut, runs, groups = len(X), int(len(X) * 0.75), condition_runs(Y), condition_groups(Y)
    pos, cooler, raw = np.arange(n), Y["cooler"].to_numpy(), X.to_numpy()
    Z = StandardScaler().fit_transform(raw)
    train, test = set(groups[:cut]), set(groups[cut:])

    near = {}
    for name, folds in splits(Y).items():
        same_run, adjacent, distance, label = [], [], [], {c: [] for c in COMPONENTS}
        for a, b in folds:
            d, i = NearestNeighbors(n_neighbors=1).fit(Z[a]).kneighbors(Z[b])
            i, d = a[i[:, 0]], d[:, 0]
            same_run += np.isin(runs[b], runs[a]).tolist()
            adjacent += (np.isin(b - 1, a) | np.isin(b + 1, a)).tolist()
            distance += d.tolist()
            for c in COMPONENTS:
                label[c] += (Y[c].to_numpy()[i] == Y[c].to_numpy()[b]).tolist()
        near[name] = {"test_cycles_with_same_block_in_training": np.mean(same_run), "test_cycles_with_adjacent_cycle_in_training": np.mean(adjacent),
                      "median_distance_to_nearest_training_cycle": np.median(distance),
                      "nearest_training_cycle_has_same_level": {c: np.mean(v) for c, v in label.items()}}

    change = np.diff(runs) == 0
    lag1 = [np.corrcoef(x[:-1][change], x[1:][change])[0, 1] for x in Z.T]
    rho = icc(Z, runs)
    size = np.bincount(runs)
    effective = n / (1 + (size.mean() - 1) * np.clip(rho, 0, 1))
    rounded = np.unique(raw.round(3), axis=0)

    healthy = np.flatnonzero(healthy_mask(Y))
    session = np.cumsum(np.r_[0, np.diff(healthy) > 30])
    faulty = np.flatnonzero(~healthy_mask(Y))
    others = (Y[["valve", "pump", "accumulator"]] == [100, 0, 130]).all(axis=1).to_numpy()
    anomaly = []
    for k in [None, 0, 1, 2]:
        fit = healthy if k is None else healthy[session != k]
        iso, cutoff = _fit_healthy(X, fit)
        score = iso.score_samples(X)
        held = healthy[session == k] if k is not None else healthy[:0]
        flagged = lambda m: {"n": int(m.sum()), "flagged": float((score[m] < cutoff).mean())}
        bad = ~healthy_mask(Y)
        # Uji mekanisme, bukan akurasi: siklus gangguan cooler digeser menjauh dari pusat siklus sehat. Detektor yang baik makin yakin.
        centre, far = X.iloc[fit].mean(), X[cooler != 100]
        saturation = {f"{q}x": {"median_score": np.median(v), "flagged": np.mean(v < cutoff)} for q in (1, 2, 10, 1000)
                      if (v := iso.score_samples(centre + (far - centre) * q)) is not None}
        spread = X.iloc[fit].std()
        away = ((X.iloc[held].mean() - X.iloc[fit].mean()) / spread).abs().sort_values(ascending=False) if len(held) else None
        anomaly.append({
            "held_out_group": "tidak ada (detektor produksi)" if k is None else f"siklus {held[0]}-{held[-1]}", "n_fit": len(fit), "threshold": cutoff,
            "false_alarms": f"{int((score[held] < cutoff).sum())} dari {len(held)}", "healthy_score_range": [score[healthy].min(), score[healthy].max()],
            "held_out_scores": [score[held].min(), score[held].max()] if len(held) else None,
            "features_furthest_from_fit_group_in_std": away.head(6).to_dict() if away is not None else None,
            "fault_detection_by_cooler": {int(v): flagged(bad & (cooler == v)) for v in (3, 20, 100)},
            "fault_detection_cooler100_by_n_faults": {q: flagged(bad & (cooler == 100) & (sum((Y[c] != s["levels"][0]).to_numpy().astype(int) for c, s in COMPONENTS.items()) == q)) for q in (1, 2, 3)},
            "cooler_fault_only": flagged(bad & others), "saturation_probe_NOT_ACCURACY": saturation})

    save("dataset_limits.json", {
        "n_cycles": n, "missing_values": int(np.isnan(raw).sum()), "n_conditions": len(set(groups)), "possible_conditions": 3 * 4 * 3 * 4, "n_condition_runs": len(size),
        "run_length_median": np.median(size), "class_counts": {c: {lv: int((Y[c] == lv).sum()) for lv in s["levels"]} for c, s in COMPONENTS.items()},
        "class_counts_train_test": {c: {lv: [int((Y[c][:cut] == lv).sum()), int((Y[c][cut:] == lv).sum())] for lv in s["levels"]} for c, s in COMPONENTS.items()},
        "independent_blocks_per_component": {c: int((np.diff(Y[c].to_numpy()) != 0).sum() + 1) for c in COMPONENTS},
        "conditions_train_only": len(train - test), "conditions_test_only": len(test - train), "conditions_in_both": sorted(train & test),
        "test_cycles_with_condition_seen_in_training": int(np.isin(groups[cut:], list(train)).sum()),
        "training_conditions_with_cooler100": sorted({g for g in train if g.startswith("100/")}),
        "stable_0_means_stable": {"stabil": int((Y["stable"] == 0).sum()), "belum_tentu_stabil": int((Y["stable"] == 1).sum())},
        "cooler100_training_block": {"n": int((cooler[:cut] == 100).sum()), "stabil": int(((cooler[:cut] == 100) & (Y["stable"][:cut] == 0)).sum())},
        "healthy": {"n": len(healthy), "groups": [[int(healthy[session == k][0]), int(healthy[session == k][-1]), int((Y["stable"].to_numpy()[healthy[session == k]] == 0).sum())] for k in (0, 1, 2)]},
        "ps4_mean_by_block": {name: float(X["PS4_mean"][a:b].mean()) for name, a, b in (("cooler 3", 0, 732), ("cooler 20", 732, 1464), ("cooler 100 siklus 1464-1549", 1464, 1550), ("cooler 100 siklus 1550-1652", 1550, 1653), ("cooler 100 uji", 1653, n))},
        "exact_duplicates": int(n - len(np.unique(raw, axis=0))), "near_duplicates_3_decimals": int(n - len(rounded)),
        "leakage_by_split": near, "lag1_autocorrelation_inside_blocks_median": np.median(lag1),
        "icc_inside_blocks": {"median": np.median(rho), "min": rho.min(), "max": rho.max()},
        "effective_sample_size": {"median": np.median(effective), "min": effective.min(), "max": effective.max(), "method": "n / (1 + (rata-rata panjang blok - 1) * ICC)"},
        "isolation_forest": anomaly, "n_faulty": len(faulty)})


if __name__ == "__main__":
    main()
