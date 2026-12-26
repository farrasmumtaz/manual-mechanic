"""V2.7: cocokkan angka penting di laporan dengan CSV dan JSON yang tersimpan. Tidak melatih model dan tidak butuh dataset.

python research/ml_reliability_v2/audit_reports.py                      # laporan lawan data
python research/ml_reliability_v2/audit_reports.py --rerun <folder>     # hasil jalan ulang lawan data yang tersimpan
"""
import argparse
import hashlib
import json
import re
import subprocess
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
DOCS, OUT = ROOT / "docs" / "research", ROOT / "docs" / "research" / "ml-reliability-v2"
MODEL_SHA = "a4e92f73ec096ae5220627beeccc198154bc1de56ce7e17d99c954d7159ea621"
TIMING = ("cost", "transient_ms", "start_features_ms", "predict_ms", "shap_ms")   # waktu jalan memang berubah tiap kali diukur
FINAL, V21, V23, V24, V25 = "ML_RELIABILITY_V2_FINAL.md", "ML_RELIABILITY_V2_DIAGNOSIS.md", "ML_RELIABILITY_V2_3_VALVE.md", "ML_RELIABILITY_V2_4_ACCUMULATOR.md", "ML_RELIABILITY_V2_5_TIMING_CALIBRATION.md"

read = lambda f: json.loads((OUT / f).read_text(encoding="utf-8"))
table = lambda f: pd.read_csv(OUT / f, keep_default_na=False)


def num(v, d=3):
    """Pembulatan setengah ke atas , seperti di laporan."""
    return str(Decimal(f"{float(v):.5f}").quantize(Decimal(1).scaleb(-d), ROUND_HALF_UP)).replace(".", ",")


def count(v):
    return f"{int(v):,}".replace(",", ".")


def rows(text):
    """Baris tabel Markdown sebagai daftar sel tanpa cetak tebal."""
    return [[c.strip().replace("**", "") for c in line.strip().strip("|").split("|")] for line in text.splitlines() if line.lstrip().startswith("|")]


def claims():
    """(laporan, awal baris tabel, sel yang harus ada menurut data)."""
    loco = ["cooler 100", "cooler 20", "cooler 3"]
    valve = table("v2_3/metrics_per_fold.csv").query("seed == 42")
    for c in "ABCDE":
        t = valve[valve.config == c]
        v = t[t.split == "LOCO"].set_index("fold")
        cells = [num(v.loc[f, "balanced_accuracy"]) for f in loco] + [num(v.balanced_accuracy.astype(float).mean()), num(t[t.split == "GROUP"].balanced_accuracy.astype(float).mean()), num(t[t.split == "CHRONO"].balanced_accuracy.iloc[0])]
        yield V23, [c], cells
        if c in "AE":
            yield FINAL, [f"Valve {'baseline' if c == 'A' else 'E'}"], cells[:3]
    acc = table("v2_4/accumulator_metrics_per_fold.csv").query("seed == 42")
    for c in "ABCDE":
        t = acc[acc.config == c]
        v = t[t.split == "LOCO"].set_index("fold")
        yield V24, [c], [num(v.loc[f, "balanced_accuracy"]) for f in loco] + [num(v.balanced_accuracy.astype(float).mean()), num(t[t.split == "GROUP"].balanced_accuracy.astype(float).mean()), num(t[t.split == "CHRONO"].balanced_accuracy.iloc[0])]
        if c in "ACDE":
            yield FINAL, [f"Accumulator {'baseline' if c == 'A' else c}"], [num(v.loc[f, "balanced_accuracy"]) for f in loco]
    timing = table("v2_5/valve_timing_metrics.csv").query("seed == 42 and split == 'LOCO'")
    for c in "ABCD":
        v = timing[timing.config == c].set_index("fold")
        yield V25, [c], [" / ".join(num(v.loc[f, "balanced_accuracy"]) for f in loco)]
        if c in "BCD":
            yield FINAL, [f"Valve {c}, V2.5"], [num(v.loc[f, "balanced_accuracy"]) for f in loco]
    stress = table("v2_5/valve_timing_stress.csv")
    for ms in (10, 20, 50, 100):
        cells = []
        for c in "ABC":
            g = stress[(stress.config == c) & (stress.kind == "geser_awal_siklus") & np.isclose(stress["size"].astype(float).abs(), ms / 1000)]
            cells.append(f"{num(g.balanced_accuracy.min())} / {num(g.false_negative_rate.max() * 100, 1)}%")
        yield V25, [f"Semua sensor ±{ms} ms"], cells
        yield FINAL, [f"Semua sensor ±{ms} ms"], cells
    for s, ms in (("PS1", 50), ("PS2", 20), ("PS2", 50), ("PS3", 50)):
        cells = []
        for c in "ABC":
            g = stress[(stress.config == c) & (stress.kind == "geser_satu_sensor") & (stress.target == s) & np.isclose(stress["size"].astype(float).abs(), ms / 1000)]
            cells.append(f"{num(g.balanced_accuracy.min())} / {num(g.false_negative_rate.max() * 100, 1)}%")
        yield V25, [f"{s} saja, ±{ms} ms"], cells
        yield FINAL, [f"{s} saja ±{ms} ms"], cells
    pump = table("v2_5/pump_calibration_metrics.csv").query("seed == 42 and status == 'ok'")
    names = {("GROUP", "gabungan"): "GROUP", ("LOCO", "cooler 100"): "Cooler 100", ("LOCO", "cooler 20"): "Cooler 20", ("LOCO", "cooler 3"): "Cooler 3", ("CHRONO", "25% terakhir"): "CHRONO"}
    for (split, fold), label in names.items():
        for c, method in zip("ABC", ("A Random Forest" if label == "GROUP" else "A", "B sigmoid" if label == "GROUP" else "B", "C isotonic" if label == "GROUP" else "C")):
            r = pump[(pump.config == c) & (pump.split == split) & (pump.fold == fold)].iloc[0]
            yield V25, [label if c == "A" else "", method, num(r.auroc), num(r.auprc)], [num(r.brier), num(r.ece), " / ".join(num(r[f"recall_{i}"]) for i in range(3))]
        a, b, c = (pump[(pump.config == k) & (pump.split == split) & (pump.fold == fold)].iloc[0] for k in "ABC")
        yield FINAL, [f"Pump, {label}"], [num(a.auroc)] + [f"{num(r.ece)} / {num(r.balanced_accuracy)}" for r in (a, b, c)]
    multi = table("v2_5/multifault_four_setups.csv").query("seed == '42' or seed == 42")
    multi = multi[multi.status == "ok"]
    for part, label in (("GROUP gabungan", "GROUP"), ("LOCO cooler 20", "Cooler 20"), ("LOCO cooler 3", "Cooler 3"), ("CHRONO 25% terakhir", "CHRONO, 396 kasus historis")):
        g = multi[multi.part == part].assign(k=lambda d: d.setup.str[0]).set_index("k")
        for k in "1234":
            r = g.loc[k]
            yield V25, [label if k == "1" else "", None], [f"{count(float(r.detected))}" + (f" dari {count(float(r.n_multiple))}" if k == "1" else ""), num(r.exact_match_rate), num(r.severe_fault_recall)]
        yield FINAL, [f"Majemuk, {label.split(',')[0]}"], [f"{count(float(g.loc['1'].n_multiple))}"] + [count(float(g.loc[k].detected)) for k in "1234"] + [f"{count(float(g.loc[k].false_alarms))} dari {count(float(g.loc[k].n_not_multiple))}" for k in "12"]
    prod = json.loads((ROOT / "docs/ml-reliability/evaluation.json").read_text(encoding="utf-8"))
    pct = lambda v: f"{v * 100:.2f}%".replace(".", ",")
    for c in ("cooler", "valve", "pump", "accumulator"):
        yield FINAL, [f"{c.capitalize()}, offline"], [pct(prod["splits"][s]["components"][c]["accuracy"]) for s in ("random_stratified_75_25", "chronological_75_25", "group_by_condition")]
    for r in prod["anomaly"]["healthy_group_folds"]:
        name = ["1664–1673", "1756", "1787–1796"][r["group"]]
        yield FINAL, [f"Sehat {name}"], [str(r["n_train"]), f"{r['false_alarms']} dari {r['n_test']}", pct(r["detection_rate_faulty"])]


def check_reports():
    text, wrong, n = {}, [], 0
    for doc, start, cells in claims():
        if doc not in text:
            text[doc] = rows((DOCS / doc).read_text(encoding="utf-8")) if (DOCS / doc).exists() else []
        n += 1
        fits = lambda r: len(r) >= len(start) and all(s is None or s == x for s, x in zip(start, r))
        inside = lambda r: all(any(c == x or x.startswith(c + " ") for x in r) for c in cells)
        if not any(fits(r) and inside(r) for r in text[doc]):
            wrong.append((doc, start, cells))
    return n, wrong


def check_links():
    """Tautan relatif di laporan penelitian harus menunjuk berkas yang ada."""
    out = []
    for doc in sorted(DOCS.glob("ML_*.md")):
        for link in re.findall(r"\]\(([^)#\s]+)\)", doc.read_text(encoding="utf-8")):
            if "://" not in link and not (doc.parent / link).exists():
                out.append((doc.name, link))
    return out


def flat(v, path=""):
    if isinstance(v, dict):
        for k, x in v.items():
            if k not in TIMING:
                yield from flat(x, f"{path}/{k}")
    elif isinstance(v, list):
        for i, x in enumerate(v):
            yield from flat(x, f"{path}/{i}")
    else:
        yield path, v


def same(a, b, tol):
    try:
        return abs(float(a) - float(b)) <= tol
    except (TypeError, ValueError):
        return str(a) == str(b)


def check_rerun(folder, tol=1e-4):
    """{berkas: (nilai berbeda, jumlah nilai, selisih terbesar)}; SVG dibandingkan sebagai teks."""
    result = {}
    for old in sorted(p for p in OUT.rglob("*") if p.is_file()):
        name = old.relative_to(OUT).as_posix()
        new = Path(folder) / name
        if not new.exists():
            result[name] = ("TIDAK DIHASILKAN", 0, None)
            continue
        if old.suffix == ".svg":
            result[name] = (int(old.read_text(encoding="utf-8") != new.read_text(encoding="utf-8")), 1, None)
            continue
        load = (lambda p: list(flat(json.loads(p.read_text(encoding="utf-8"))))) if old.suffix == ".json" else (lambda p: [(f"{c}/{i}", v) for c, s in pd.read_csv(p, keep_default_na=False, dtype=str).items() for i, v in enumerate(s)])
        a, b = load(old), load(new)
        if [k for k, _ in a] != [k for k, _ in b]:
            result[name] = ("SUSUNAN BERBEDA", len(a), None)
            continue
        bad = [(x, y) for (_, x), (_, y) in zip(a, b) if not same(x, y, tol)]
        gaps = [abs(float(x) - float(y)) for x, y in bad if same(x, y, float("inf"))]
        result[name] = (len(bad), len(a), max(gaps, default=None))
    return result


def check_branch(base="a7708af"):
    git = lambda *a: subprocess.run(["git", "-C", str(ROOT), *a], capture_output=True, text=True, encoding="utf-8", check=True).stdout.splitlines()
    files = sorted({*git("diff", "--name-only", base, "HEAD"), *git("ls-files", "-mo", "--exclude-standard")})
    outside = [f for f in files if not f.startswith(("docs/research/", "research/", "tasks/"))]
    suffixes = {Path(f).suffix for f in files}
    return {"files": len(files), "bytes": sum((ROOT / f).stat().st_size for f in files), "outside_research_folders": outside, "suffixes": sorted(suffixes),
            "largest": max(((ROOT / f).stat().st_size, f) for f in files), "model_sha_unchanged": hashlib.sha256((ROOT / "ml/artifacts/model.joblib").read_bytes()).hexdigest() == MODEL_SHA}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--rerun", type=Path, help="folder ml-reliability-v2 hasil jalan ulang")
    args = ap.parse_args()
    if args.rerun:
        for name, (bad, n, gap) in check_rerun(args.rerun).items():
            if bad:
                print(f"{name}: {bad} dari {n} berbeda, selisih terbesar {gap}")
        return
    n, wrong = check_reports()
    links, branch = check_links(), check_branch()
    print(f"baris laporan diperiksa: {n}, tidak cocok: {len(wrong)}")
    for w in wrong:
        print("  ", *w)
    print("tautan rusak:", links)
    print(json.dumps(branch, indent=1))
    raise SystemExit(bool(wrong or links or branch["outside_research_folders"] or not branch["model_sha_unchanged"]))


if __name__ == "__main__":
    main()
