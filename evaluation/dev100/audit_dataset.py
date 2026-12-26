"""Audit bank DEV100: struktur, kesamaan dua versi bahasa, sumber, dan status ahli. Hanya pustaka standar.

Pakai: python -X utf8 audit_dataset.py FOLDER_SUMBER BERKAS_HASIL.json
Tidak pernah menulis ke folder sumber.
"""
import csv, hashlib, json, re, sys, zipfile
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree as ET

NEG = re.compile(r"\b(tidak|tdk|nggak|ngga|gak|ga|enggak|bukan|belum|tanpa|jangan|blm|kagak)\b", re.I)
ID = re.compile(r"#?\b[A-Z][A-Za-z0-9]*(?:-[A-Za-z0-9.]+)+\b|\b4WE10\b")
NUM = re.compile(r"\d+(?:[.,]\d+)*")
KATA = {"satu": "1", "dua": "2", "tiga": "3", "empat": "4", "dobel": "2"}
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}


def turns(text):
    return [t.strip() for t in text.split(" || ") if t.strip()]


def read_csv(path):
    raw = path.read_bytes()
    text = raw.decode("utf-8-sig")
    return list(csv.DictReader(text.splitlines(keepends=True))), text.count("\ufffd")


def read_xlsx(path):
    with zipfile.ZipFile(path) as z:
        shared = []
        if "xl/sharedStrings.xml" in z.namelist():
            shared = ["".join(t.text or "" for t in si.iter(f"{{{NS['m']}}}t")) for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS)]
        rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
        out = {}
        for sheet in ET.fromstring(z.read("xl/workbook.xml")).find("m:sheets", NS):
            target = rels[sheet.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id")].lstrip("/")
            root = ET.fromstring(z.read(target if target.startswith("xl/") else "xl/" + target))
            rows = []
            for row in root.iter(f"{{{NS['m']}}}row"):
                cells = {}
                for c in row.findall("m:c", NS):
                    col = re.match(r"[A-Z]+", c.get("r")).group()
                    v = c.find("m:v", NS)
                    value = shared[int(v.text)] if c.get("t") == "s" and v is not None else "".join(t.text or "" for t in c.iter(f"{{{NS['m']}}}t")) if c.get("t") == "inlineStr" else (v.text if v is not None else "")
                    cells[col] = value or ""
                rows.append(cells)
            out[sheet.get("name")] = rows
        return out


def tokens(text):
    """Angka (termasuk kata bilangan) dan kode; rujukan yang harus sama di dua versi bahasa."""
    ids = {i.lstrip("#").upper() for i in ID.findall(text) if any(ch.isdigit() for ch in i)}
    rest = ID.sub(" ", text)
    nums = {n.replace(",", ".") for n in NUM.findall(rest)} | {v for k, v in KATA.items() if re.search(rf"\b{k}(?:an)?\b", rest, re.I)}
    return ids, nums


def audit(folder):
    f = {k: next(folder.glob(p)) for k, p in {"kasus": "*Kasus.csv", "kunci": "*Kunci.csv", "hasil": "*Hasil.csv", "sumber": "*Pelacak_Sumber.csv", "xlsx": "*.xlsx"}.items()}
    data, broken = {}, {}
    for k in ("kasus", "kunci", "hasil", "sumber"):
        data[k], broken[k] = read_csv(f[k])
    kasus, kunci, hasil = data["kasus"], data["kunci"], data["hasil"]
    ids = [r["case_id"] for r in kasus]
    key = {r["case_id"]: r for r in kunci}
    problems = []

    def add(kind, case, note):
        problems.append({"jenis": kind, "case_id": case, "catatan": note})

    turn_count = 0
    for r in kasus:
        c, u, v = r["case_id"], turns(r["user_turns"]), turns(r["language_variant"])
        turn_count += len(u) + len(v)
        if len(u) != len(v):
            add("jumlah_giliran_beda", c, f"UTAMA {len(u)}, VARIAN {len(v)}")
        (ia, na), (ib, nb) = tokens(r["user_turns"]), tokens(r["language_variant"])
        if ia != ib:
            add("kode_beda", c, f"hanya UTAMA {sorted(ia - ib)}; hanya VARIAN {sorted(ib - ia)}")
        if na != nb:
            add("angka_beda", c, f"hanya UTAMA {sorted(na - nb)}; hanya VARIAN {sorted(nb - na)}")
        a, b = len(NEG.findall(r["user_turns"])), len(NEG.findall(r["language_variant"]))
        if bool(a) != bool(b):
            add("sangkalan_perlu_dibaca", c, f"kata sangkal UTAMA {a}, VARIAN {b}")
        if re.search(r"SHAP|BELUM_TERSEDIA", r["precondition"]) and "belum" in r["precondition"].lower():
            add("prasyarat_menyebut_shap", c, r["precondition"][:120])
        for col, value in r.items():
            if not (value or "").strip():
                add("kolom_kosong", c, col)

    def refs(row):
        return re.findall(r"SRC-\d+", row["source_ref"])
    known = {next(iter(r.values())) for r in data["sumber"]}
    for r in kunci:
        for s in refs(r):
            if s not in known:
                add("sumber_tidak_tercatat", r["case_id"], s)
        for col in ("expected_behavior", "must_include", "must_not", "expected_system_effect"):
            if not r[col].strip():
                add("kunci_kosong", r["case_id"], col)
    book = read_xlsx(f["xlsx"])
    sheets = {name: sum(1 for row in rows if any(re.fullmatch(r"MM-\d{3}", str(v)) for v in row.values())) for name, rows in book.items()}
    # Workbook dan CSV harus berisi teks yang sama.
    book_text = {str(v).strip() for rows in book.values() for row in rows for v in row.values()}
    for kind, rows in (("kasus", kasus), ("kunci", kunci)):
        for r in rows:
            for col, value in r.items():
                if value.strip() and value.strip() not in book_text:
                    add("beda_dengan_workbook", r["case_id"], f"{kind}.{col}")

    def count(rows, col):
        return dict(Counter(r[col] for r in rows))
    checks = {
        "case_id unik = 100": len(set(ids)) == len(ids) == 100, "family_id unik = 100": len({r["family_id"] for r in kasus}) == 100,
        "semua split DEV": {r["split"] for r in kasus} == {"DEV"}, "tidak ada HOLDOUT": not any("HOLDOUT" in " ".join(r.values()).upper() for r in kasus),
        "200 percakapan": len(kasus) * 2 == 200, "234 pesan pengguna": turn_count == 234,
        "lingkungan 46/18/36": count(kasus, "required_environment") == {"CHAT": 46, "DEMO": 18, "FIXTURE_FARRAS": 36},
        "ID Kasus = ID Kunci": set(ids) == set(key) and len(kunci) == 100, "ID Hasil ada di Kasus": {r["case_id"] for r in hasil} <= set(ids),
        "Hasil mencakup 100 kasus": len({r["case_id"] for r in hasil}) == 100, "jumlah giliran dua versi sama": not any(p["jenis"] == "jumlah_giliran_beda" for p in problems),
        "ada peninjau ahli": any(r["reviewer"].strip() for r in kunci), "tidak ada karakter rusak": not any(broken.values()),
    }
    return {
        "sha256": {k: hashlib.sha256(p.read_bytes()).hexdigest() for k, p in f.items()}, "checks": checks, "pesan_pengguna": turn_count,
        "distribusi": {"category": count(kasus, "category"), "role": count(kasus, "role"), "environment": count(kasus, "required_environment"), "origin": count(kasus, "origin"), "source_available": count(kunci, "source_available"), "review_status": count(kunci, "review_status")},
        "sheet_xlsx": sheets, "baris_hasil": [r["case_id"] for r in hasil], "temuan": problems,
    }


if __name__ == "__main__":
    result = audit(Path(sys.argv[1]))
    Path(sys.argv[2]).write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")
    for name, ok in result["checks"].items():
        print("OK   " if ok else "GAGAL", name)
    print(dict(Counter(p["jenis"] for p in result["temuan"])))
