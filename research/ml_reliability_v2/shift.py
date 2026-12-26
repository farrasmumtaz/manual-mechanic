"""Bagian 4: pergeseran distribusi 34 fitur antara 75% siklus pertama dan 25% terakhir.

python research/ml_reliability_v2/shift.py --data <folder UCI>

Siklus berurutan mirip satu sama lain, jadi tidak ada p-value di sini: KS, Wasserstein, dan PSI dipakai sebagai ukuran jarak saja.
PSI: 10 bin dari desil data latih, ujung dibuka ke tak hingga, bagian kosong diganti 0,0001.
"""
import argparse

import numpy as np
import pandas as pd
from scipy.stats import ks_2samp, wasserstein_distance
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import GroupKFold

from common import COMPONENTS, condition_runs, eta2, heatmap, load, new_forest, save, save_csv


def psi(a, b, bins=10, floor=1e-4):
    edges = np.unique(np.quantile(a, np.linspace(0, 1, bins + 1)))[1:-1]
    share = lambda v: np.maximum(np.bincount(np.searchsorted(edges, v, side="right"), minlength=len(edges) + 1) / len(v), floor)
    pa, pb = share(a), share(b)
    return float(((pb - pa) * np.log(pb / pa)).sum())


def adversarial(X, target, groups, folds=5):
    """AUROC forest (konfigurasi yang sudah ada) dalam membedakan target, tanpa memecah satu kelompok ke dua sisi."""
    score = np.empty(len(X))
    importance = np.zeros(X.shape[1])
    for a, b in GroupKFold(folds).split(X, target, groups):
        rf = new_forest().fit(X.iloc[a], target[a])
        score[b] = rf.predict_proba(X.iloc[b])[:, 1]
        importance += rf.feature_importances_ / folds
    top = np.argsort(-importance)[:8]
    return {"auroc": float(roc_auc_score(target, score)), "top_features": {X.columns[i]: float(importance[i]) for i in top}}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    X, Y = load(ap.parse_args().data)
    n, cut = len(X), int(len(X) * 0.75)
    pos, cooler, runs = np.arange(n), Y["cooler"].to_numpy(), condition_runs(Y)
    tr, te = pos < cut, pos >= cut
    # Kondisi yang sama persis (100/100/0/90) di blok latih dan di akhir data uji: beda yang tersisa hanya waktu, bukan label.
    same = (Y[list(COMPONENTS)] == [100, 100, 0, 90]).all(axis=1).to_numpy()
    early, late = same & (pos >= 1500) & tr, same & (pos >= cut + 100)
    rows, ks = [], []
    for f in X:
        x = X[f].to_numpy()
        a, b, sd = x[tr], x[te], x[tr].std()
        iqr = lambda v: float(np.subtract(*np.percentile(v, (75, 25))))
        effect = {c: float(eta2(x, Y[c].to_numpy())[0]) for c in COMPONENTS}
        rows.append({
            "feature": f, "train_mean": a.mean(), "test_mean": b.mean(), "train_std": sd, "test_std": b.std(),
            "train_median": np.median(a), "test_median": np.median(b), "train_iqr": iqr(a), "test_iqr": iqr(b),
            "missing": int(np.isnan(x).sum()), "outside_training_range": float(((b < a.min()) | (b > a.max())).mean()),
            "ks": ks_2samp(a, b).statistic, "wasserstein_over_train_std": wasserstein_distance(a, b) / sd, "psi": psi(a, b),
            "mean_shift_over_train_std": (b.mean() - a.mean()) / sd,
            "same_condition_time_drift_over_train_std": (x[late].mean() - x[early].mean()) / sd,
            **{f"variance_explained_{c}": v for c, v in effect.items()}})
        ks.append([ks_2samp(a, b).statistic] + [ks_2samp(x[tr & (cooler == v)], b).statistic for v in (3, 20, 100)]
                  + [ks_2samp(x[cooler == 3], x[cooler == 20]).statistic, rows[-1]["outside_training_range"]])
    table = pd.DataFrame(rows)
    order = np.argsort(-table["ks"].to_numpy(), kind="stable")
    save_csv("shift_features.csv", table.iloc[order])
    values = np.array(ks)[order]
    heatmap("shift-heatmap.svg", "Seberapa jauh data uji kronologis bergeser dari data latih",
            "Warna dan angka = jarak KS (0 sama, 1 tidak tumpang tindih). Kolom terakhir = bagian siklus uji di luar rentang latih.",
            [("KS terhadap 552 siklus uji (semuanya cooler 100)", X.columns[order],
              ["latih|semua", "latih|cooler 3", "latih|cooler 20", "latih|cooler 100", "cooler 3|vs 20", "di luar|rentang"], values, [[f"{v:.2f}" for v in r] for r in values])],
            cell=(84, 18))

    # Perubahan menurut waktu: 12 blok akumulator berurutan, dinyatakan dalam simpangan baku data latih.
    acc = Y["accumulator"].to_numpy()
    blocks = np.cumsum(np.r_[0, (np.diff(acc) != 0) | (np.diff(cooler) != 0)])
    z = (X - X[tr].mean()) / X[tr].std()
    per_time = z.groupby(blocks).mean().T.reset_index(names="feature")
    per_time.columns = ["feature"] + [f"{i[0]}-{i[-1]} c{cooler[i[0]]} a{acc[i[0]]}" for i in (pos[blocks == k] for k in np.unique(blocks))]
    save_csv("shift_by_time_block.csv", per_time)
    per_class = [{"feature": f, "component": c, "level": lv, "cooler": cv, "n": int(m.sum()), "mean": X[f][m].mean(), "std": X[f][m].std()}
                 for f in X for c in COMPONENTS if c != "cooler" for lv in COMPONENTS[c]["levels"] for cv in (3, 20, 100)
                 if (m := (Y[c] == lv) & (Y["cooler"] == cv)).any()]
    save_csv("shift_by_class_and_cooler.csv", pd.DataFrame(per_class))

    hundred = cooler == 100
    chunks = pos // 10   # blok cooler 100 di data latih hanya satu kondisi, jadi dipecah per 10 siklus berurutan
    matched = early | late
    save("shift_summary.json", {
        "adversarial_train_vs_test_grouped_by_condition_run": adversarial(X, te.astype(int), np.where(tr & hundred, 10_000 + chunks, runs)),
        "adversarial_inside_cooler100_chunks_of_10": adversarial(X[hundred], te[hundred].astype(int), chunks[hundred]),
        "adversarial_same_condition_early_vs_late_chunks_of_10": {"n_early": int(early.sum()), "n_late": int(late.sum()),
                                                                 **adversarial(X[matched], late[matched].astype(int), chunks[matched])},
        "median_over_features": {k: float(table[k].abs().median()) for k in ("ks", "psi", "wasserstein_over_train_std", "outside_training_range", "same_condition_time_drift_over_train_std")},
        "ks_median_by_comparison": dict(zip(["all_train", "train_cooler3", "train_cooler20", "train_cooler100", "cooler3_vs_20"], np.median(np.array(ks)[:, :5], axis=0))),
        "test_cooler": {int(v): int((cooler[te] == v).sum()) for v in np.unique(cooler)},
        "train_cooler": {int(v): int((cooler[tr] == v).sum()) for v in np.unique(cooler)},
        "variance_explained_mean": {c: float(table[f"variance_explained_{c}"].mean()) for c in COMPONENTS}})
    print(table.iloc[order][["feature", "ks", "wasserstein_over_train_std", "psi", "outside_training_range", "same_condition_time_drift_over_train_std"]].round(3).to_string())


if __name__ == "__main__":
    main()
