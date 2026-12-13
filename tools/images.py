#!/usr/bin/env python3
"""Make the responsive, content-hashed images the site serves.

Sources live in assets/ (full size). Output goes to assets/img/ as
name-<width>.<hash>.webp, so a changed picture always gets a new URL and the
files can be cached for a year. Run from the repo root:

    python3 tools/images.py

It prints the file names; paste any that changed into the HTML.
"""
import hashlib
import io
import pathlib
import sys

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "img"

# source -> widths to make (never wider than the source)
JOBS = {
    "assets/whatsrecall.webp": [900, 1200],
    "assets/whatsrecall-mobile.webp": [360, 458],
    "assets/nadhir.webp": [400, 720],
    "assets/glide.webp": [480, 600],
    "assets/iu-table.webp": [800, 1200],
    "assets/pitex.webp": [720, 864],
    "assets/logos/alshhbaa-mark.webp": [144],
    "assets/logos/ium-mark.webp": [112],
    "assets/logos/kaust-academy-mark.webp": [76],
    "assets/logos/kaust-academy-mark-dark.webp": [76],
    # Signal Lab redesign: hero scope image, CircuitVision phase one, Alshhbaa and Misbar figures
    "assets/src/cv-p1-input.webp": [520, 980],
    "assets/src/cv-p1-detect.webp": [520, 980],
    "assets/src/cv-p1-crop.webp": [520, 980],
    "assets/src/cv-p1-direction.webp": [520, 980],
    "assets/src/alshhbaa-site.webp": [800, 1200],
    "assets/src/alshhbaa-shop.webp": [800, 1200],
    "assets/src/alshhbaa-site-m.webp": [320, 420],
    "assets/src/alshhbaa-shop-m.webp": [320, 420],
    "assets/src/misbar-el-results.webp": [900, 1600],
    "assets/src/misbar-ir-cm.webp": [700, 1200],
    "assets/src/cv-card.webp": [760, 1167],
    "assets/src/nadhir-card.webp": [800, 1150],
    "assets/src/misbar-ig.webp": [480, 640],
}
# Already-compressed photos served byte for byte at full size: re-encoding them
# only loses detail, and the hero needs every pixel on high-density phones
COPY = ["assets/src/sky-day.webp", "assets/src/sky-night.webp"]
# Extra sources passed on the command line as path=widths, e.g. for case-study figures
for arg in sys.argv[1:]:
    path, widths = arg.split("=")
    JOBS[path] = [int(w) for w in widths.split(",")]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for src, widths in JOBS.items():
        im = Image.open(ROOT / src if not src.startswith("/") else src)
        im = im.convert("RGBA") if im.mode in ("P", "LA") else im
        stem = pathlib.Path(src).stem
        for w in widths:
            w = min(w, im.width)
            h = round(im.height * w / im.width)
            buf = io.BytesIO()
            im.resize((w, h), Image.LANCZOS).save(buf, "WEBP", quality=94, method=6)
            data = buf.getvalue()
            digest = hashlib.sha256(data).hexdigest()[:8]
            for old in OUT.glob(f"{stem}-{w}.*.webp"):
                old.unlink()
            name = f"{stem}-{w}.{digest}.webp"
            (OUT / name).write_bytes(data)
            print(f"{name}\t{w}x{h}\t{len(data) // 1024} KiB")
    for src in COPY:
        data = (ROOT / src).read_bytes()
        w = Image.open(ROOT / src).width
        stem = pathlib.Path(src).stem
        for old in OUT.glob(f"{stem}-*.webp"):
            old.unlink()
        name = f"{stem}-{w}.{hashlib.sha256(data).hexdigest()[:8]}.webp"
        (OUT / name).write_bytes(data)
        print(f"{name}\t{w}w\t{len(data) // 1024} KiB (copied)")


if __name__ == "__main__":
    main()
