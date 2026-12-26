"""Grafik garis dan titik kecil dalam SVG tanpa dependency baru."""
from common import OUT

INK, MUTED, GRID = "#191919", "#555", "#e3e6ea"
SEVERITY = {100: "#7fb0e6", 90: "#3f86d3", 80: "#1d5cab", 73: "#0b2f66"}   # satu warna, makin gelap makin rusak


def panels(name, title, note, items, columns, size=(250, 170), legend=()):
    """items: dict(title, x=(min, max, [tick]), y=(min, max, [tick]), lines=[(warna, [(x, y)])], dots=[(warna, x, y)], bars=[(warna, x, y, lebar)], xlabel, ylabel)."""
    w, h = size
    left, top, gx, gy = 62, 92, 58, 76
    rows = -(-len(items) // columns)
    width, height = left + columns * (w + gx), top + rows * (h + gy) + 14
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img" aria-label="{title}" font-family="system-ui, sans-serif" font-size="11" fill="{MUTED}">',
           f'<rect width="{width}" height="{height}" fill="#fff"/>', f'<text x="16" y="26" font-size="16" font-weight="600" fill="{INK}">{title}</text>']
    lx = 16
    for label, color in legend:
        out.append(f'<rect x="{lx}" y="42" width="14" height="10" rx="2" fill="{color}"/><text x="{lx + 19}" y="51">{label}</text>')
        lx += 34 + 6.4 * len(label)
    for i, it in enumerate(items):
        x0, y0 = left + (i % columns) * (w + gx), top + (i // columns) * (h + gy)
        (xa, xb, xt), (ya, yb, yt) = it["x"], it["y"]
        assert all(ya <= y <= yb for _, pts in it.get("lines", []) for _, y in pts), f"{it["title"]}: data di luar sumbu"
        px, py = (lambda v: x0 + (v - xa) / (xb - xa) * w), (lambda v: y0 + h - (min(max(v, ya), yb) - ya) / (yb - ya) * h)
        out.append(f'<text x="{x0}" y="{y0 - 9}" font-size="12" font-weight="600" fill="{INK}">{it["title"]}</text>')
        for t in yt:
            v, label = t if isinstance(t, tuple) else (t, f"{t:g}".replace(".", ","))
            out.append(f'<path d="M{x0} {py(v):.1f}h{w}" stroke="{GRID}"/><text x="{x0 - 6}" y="{py(v) + 4:.1f}" text-anchor="end">{label}</text>')
        for t in xt:
            v, label = t if isinstance(t, tuple) else (t, f"{t:g}".replace(".", ","))
            out.append(f'<text x="{px(v):.1f}" y="{y0 + h + 15}" text-anchor="middle">{label}</text>')
        for color, x, y, bw in it.get("bars", []):
            out.append(f'<rect x="{px(x) - bw / 2:.1f}" y="{py(y):.1f}" width="{bw}" height="{max(y0 + h - py(y), 1):.1f}" fill="{color}" rx="2"/>')
        for color, points in it.get("lines", []):
            out.append(f'<path d="M{"L".join(f"{px(a):.1f} {py(b):.1f}" for a, b in points)}" fill="none" stroke="{color}" stroke-width="2"/>')
        for color, x, y in it.get("dots", []):
            out.append(f'<circle cx="{px(x):.1f}" cy="{py(y):.1f}" r="4" fill="{color}" stroke="#fff"/>')
        out.append(f'<text x="{x0 + w / 2}" y="{y0 + h + 31}" text-anchor="middle">{it.get("xlabel", "")}</text>')
        out.append(f'<text x="{x0 - 44}" y="{y0 + h / 2}" text-anchor="middle" transform="rotate(-90 {x0 - 44} {y0 + h / 2})">{it.get("ylabel", "")}</text>')
    out += [f'<text x="16" y="{height - 10}">{note}</text>', "</svg>", ""]
    (OUT / name).write_text("\n".join(out), encoding="utf-8", newline="\n")
