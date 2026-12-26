"""Bagian 5: fitur apa yang dipakai model, dan apakah sinyal komponennya bertahan saat kondisi cooler berganti.

python research/ml_reliability_v2/dependency.py --data <folder UCI>

Semua angka di sini menjelaskan model dan hubungan statistik, bukan penyebab fisik.
"""
import argparse
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import roc_auc_score

from common import COMPONENTS, HEALTHY, ROOT, SEED, THERMAL, eta2, load, new_forest, p_degraded, save, save_csv, splits
from explain import build_shap_explainers, load_background

HZ100 = ["PS1", "PS2", "PS3", "PS4", "PS5", "PS6", "EPS1"]
of = lambda *sensors: [f"{s}_{k}" for s in sensors for k in ("mean", "std")]
GROUPS = {"suhu (TS1-4)": of("TS1", "TS2", "TS3", "TS4"), "turunan pendingin (CE, CP)": of("CE", "CP"), "turunan efisiensi (SE)": of("SE"),
          "tekanan sirkuit pendingin (PS5, PS6)": of("PS5", "PS6"), "tekanan utama (PS1-4)": of("PS1", "PS2", "PS3", "PS4"),
          "debit utama (FS1)": of("FS1"), "debit pendingin (FS2)": of("FS2"), "daya motor (EPS1)": of("EPS1"), "getaran (VS1)": of("VS1")}
SHAP_SAMPLES = 60


def permutation(rf, X, component, rng, repeats=5):
    """Rata-rata |perubahan p_degraded| bila satu fitur atau satu kelompok fitur diacak antar-siklus uji."""
    base, raw = p_degraded(rf, X, component), X.to_numpy()
    sets = {**{f: [f] for f in X}, **GROUPS}
    blocks = []
    for names in sets.values():
        cols = [X.columns.get_loc(f) for f in names]
        for _ in range(repeats):
            copy = raw.copy()
            copy[:, cols] = raw[rng.permutation(len(raw))][:, cols]
            blocks.append(copy)
    p = p_degraded(rf, pd.DataFrame(np.concatenate(blocks), columns=X.columns), component).reshape(len(sets), repeats, len(X))
    return dict(zip(sets, np.abs(p - base).mean(axis=(1, 2))))


def auc(y, x):
    """AUROC tanpa arah: 0,5 tidak bisa dibedakan, 1 terpisah sempurna."""
    a = roc_auc_score(y, x)
    return float(max(a, 1 - a))


def carries_over(x, y, bad, train, test):
    """Sinyal terbaik dipilih HANYA dari siklus latih cooler 3 dan 20, lalu dilihat di siklus uji cooler 100.
    offset = geser siklus sehat uji dari siklus sehat latih, dalam satuan jarak sehat ke rusak di data latih."""
    score = eta2(x[train], y[train])
    k = int(np.argmax(score))
    v = x[:, k]
    gap = v[train & bad].mean() - v[train & ~bad].mean()
    return k, {"variance_explained_in_training": float(score[k]), "variance_explained_in_test": float(eta2(v[test], y[test])[0]),
               "auroc_training": auc(bad[train], v[train]), "auroc_test": auc(bad[test], v[test]),
               "direction_kept": bool((roc_auc_score(bad[train], v[train]) > .5) == (roc_auc_score(bad[test], v[test]) > .5)),
               "healthy_offset_in_test": float((v[test & ~bad].mean() - v[train & ~bad].mean()) / gap)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    folder = Path(ap.parse_args().data)
    X, Y = load(folder)
    rng, n, cut = np.random.default_rng(SEED), len(X), int(len(X) * 0.75)
    pos, cooler = np.arange(n), Y["cooler"].to_numpy()
    background = load_background(ROOT / "ml" / "artifacts" / "profiles.json", list(X.columns))
    plan, table, out = splits(Y), [], {}
    a, b = plan["chronological_75_25"][0]
    donors = rng.choice(a[cooler[a] == 20], len(b))
    for c in COMPONENTS:
        y = Y[c].to_numpy()
        info = out[c] = {}
        rf = new_forest().fit(X.iloc[a], y[a])
        models = {"chronological": (rf, b), "random": (new_forest().fit(X.iloc[plan["random_stratified_75_25"][0][0]], y[plan["random_stratified_75_25"][0][0]]), plan["random_stratified_75_25"][0][1])}
        for name, (m, test) in models.items():
            perm = permutation(m, X.iloc[test], c, rng)
            table += [{"component": c, "split": name, "feature": f, "gini": m.feature_importances_[i], "permutation_change_in_p": perm[f]} for i, f in enumerate(X)]
            info[f"gini_by_group_{name}"] = {g: float(sum(m.feature_importances_[X.columns.get_loc(f)] for f in fs)) for g, fs in GROUPS.items()}
            info[f"permutation_by_group_{name}"] = {g: float(perm[g]) for g in GROUPS}

        # Uji mekanisme, BUKAN akurasi: fitur pendingin siklus uji diganti milik siklus latih cooler 20 yang diambil acak.
        probe = {}
        for label, cols in (("suhu, CE, CP", THERMAL), ("suhu, CE, CP, PS5, PS6", THERMAL + of("PS5", "PS6"))):
            swapped = X.iloc[b].copy()
            swapped[cols] = X.iloc[donors][cols].to_numpy()
            before, after = p_degraded(rf, X.iloc[b], c), p_degraded(rf, swapped, c)
            bad, donor_bad, pred = y[b] != HEALTHY[c], y[donors] != HEALTHY[c], rf.predict(swapped)
            probe[label] = {"mean_change_in_p": float(np.abs(after - before).mean()), "auroc_true_label_before": auc(bad, before) if bad.any() else None,
                            "auroc_true_label_after": float(roc_auc_score(bad, after)) if bad.any() else None,
                            "prediction_equals_true_level": float((pred == y[b]).mean()), "prediction_equals_donor_level": float((pred == y[donors]).mean()),
                            "donor_level_equals_true_level": float((y[donors] == y[b]).mean()), "auroc_donor_label_after": float(roc_auc_score(donor_bad, after)) if 0 < donor_bad.sum() < len(b) else None}
        info["swap_probe_NOT_ACCURACY"] = probe

        # SHAP pada prediksi benar dan salah. Per kondisi: lipatan pertama, karena pembagian acak hampir tidak punya kesalahan.
        ga, gb = plan["group_by_condition"][0]
        info["shap"] = {}
        for name, (m, test) in {"chronological": (rf, b), "group_by_condition_fold0": (new_forest().fit(X.iloc[ga], y[ga]), gb)}.items():
            explainer, ok = build_shap_explainers({c: m}, background)[c], m.predict(X.iloc[test]) == y[test]
            k, share = list(m.classes_).index(HEALTHY[c]), {}
            for kind, mask in (("benar", ok), ("salah", ~ok)):
                if not mask.any():
                    share[kind] = None
                    continue
                pick = rng.choice(np.flatnonzero(mask), min(SHAP_SAMPLES, int(mask.sum())), replace=False)
                values = -np.asarray(explainer.shap_values(X.iloc[test].iloc[pick]))[:, :, k]
                size = np.abs(values).mean(axis=0)
                total = size.sum() or 1
                share[kind] = {"n": len(pick), "total_absolute_contribution": float(size.sum()),
                               "share_by_group": {g: float(sum(size[X.columns.get_loc(f)] for f in fs) / total) for g, fs in GROUPS.items()},
                               "top_features": {X.columns[i]: float(size[i]) for i in np.argsort(-size)[:5]}}
            info["shap"][name] = share

    # Kesalahan per kondisi cooler pada pembagian per kondisi eksperimen.
    by_cooler = {}
    for c in ("valve", "pump", "accumulator"):
        y, pred = Y[c].to_numpy(), np.empty(n, dtype=int)
        for ga, gb in plan["group_by_condition"]:
            pred[gb] = new_forest().fit(X.iloc[ga], y[ga]).predict(X.iloc[gb])
        by_cooler[c] = {int(v): {lv: float((pred[m] == lv).mean()) for lv in COMPONENTS[c]["levels"] if (m := (cooler == v) & (y == lv)).any()} for v in (3, 20, 100)}

    # Apakah sinyalnya ada, dan apakah letaknya tetap, saat cooler berubah? Titik mentah = satu dari 6.000 sampel per siklus.
    train, test = (pos < cut) & (cooler < 100), pos >= cut
    signals = {"mean/std (34 fitur sekarang)": (list(X.columns), X.to_numpy())}
    for s in HZ100:
        signals[s] = ([f"{s} t={i / 100:.2f}s" for i in range(6000)], pd.read_csv(folder / f"{s}.txt", sep="\t", header=None, engine="c").to_numpy(dtype=np.float32))
    transfer = []
    for c in ("valve", "pump", "accumulator"):
        y, bad = Y[c].to_numpy(), Y[c].to_numpy() != HEALTHY[c]
        for source, (names, x) in signals.items():
            k, r = carries_over(x, y, bad, train, test)
            transfer.append({"component": c, "source": source, "signal": names[k], **r})
    save_csv("signal_transfer.csv", pd.DataFrame(transfer))
    levels = [{"signal": f, "valve": lv, "cooler": cv, "min": v[m].min(), "mean": v[m].mean(), "max": v[m].max(), "n": int(m.sum())}
              for f, v in (("PS2 t=9.48s", signals["PS2"][1][:, 948]), ("PS1 t=9.70s", signals["PS1"][1][:, 970]), ("PS2_std", X["PS2_std"].to_numpy()))
              for lv in COMPONENTS["valve"]["levels"] for cv in (3, 20, 100) if (m := (cooler == cv) & (Y["valve"].to_numpy() == lv)).any()]
    save_csv("valve_signal_by_cooler.csv", pd.DataFrame(levels))

    # Arah hubungan akumulator dengan suhu di tiap blok cooler: tetap berarti mungkin fisik, berubah berarti ikut urutan percobaan.
    heat = {int(v): {lv: {f: float(X[f][m].mean()) for f in ("TS4_mean", "CE_mean", "FS2_mean")} for lv in COMPONENTS["accumulator"]["levels"]
                     if (m := (cooler == v) & (Y["accumulator"] == lv) & (Y["stable"] == 0)).any()} for v in (3, 20, 100)}
    corr = X.corr(method="spearman")
    derived = {f: {o: float(corr.loc[f, o]) for o in corr[f].drop([f, f.replace("mean", "std")]).abs().sort_values(ascending=False).index[:4]} for f in ("CE_mean", "CP_mean", "SE_mean")}
    pairs = [(i, j) for k, i in enumerate(X) for j in list(X)[k + 1:] if abs(corr.loc[i, j]) >= .95]
    save("dependency.json", {
        "components": out, "recall_by_cooler_group_by_condition": by_cooler, "spearman_of_derived_sensors": derived, "pairs_with_spearman_ge_0.95": len(pairs),
        "variance_of_thermal_features_explained": {c: float(eta2(X[THERMAL], Y[c].to_numpy()).mean()) for c in COMPONENTS},
        "variance_explained_inside_cooler_test_block": {c: {f: float(v) for v, f in sorted(zip(eta2(X[test], Y[c].to_numpy()[test]), X), reverse=True)[:5]} for c in ("valve", "pump", "accumulator")},
        "thermal_by_cooler_and_accumulator_stable_cycles": heat, "label_vs_cycle_number_eta2": {c: float(eta2(pos, Y[c].to_numpy())[0]) for c in COMPONENTS}})
    save_csv("feature_importance.csv", pd.DataFrame(table))
    print(pd.DataFrame(transfer).round(3).to_string())


if __name__ == "__main__":
    main()
