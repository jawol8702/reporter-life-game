"""Exercise the optional PNG pass on an isolated build with a long API-style title."""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import quote

from PIL import Image, ImageChops

with Image.open("src/woodcut.png") as woodcut:
    r, g, b = woodcut.convert("RGB").split()
    assert ImageChops.subtract(r, ImageChops.lighter(g, b)).getextrema()[1] <= 48, "Keep the illustration in black ink"

work = Path("work/preview")
work.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory(dir=work) as tmp:
    root = Path(tmp)
    data = root / "data"
    data.mkdir()
    shutil.copy("data/boards.json", data)
    live = json.loads((data / "boards.json").read_text("utf-8"))[0]
    del live["title"]
    alias = {**live, "revision": "api-copy", "method": "7.2"}
    live["week"] = "2027-01-03"
    live["method"] = "7.3"
    live["revision"] = "api-123456789abc"
    (data / "live.json").write_text(json.dumps([alias, live]), "utf-8")
    subprocess.run(["node", Path("scripts/build.mjs").resolve()], cwd=root, check=True,
                   env={**os.environ, "SITE_ORIGIN": "https://example.org/contest/"})
    cards = list((root / "dist").rglob("share.svg"))
    long_card = root / "dist/review/2027-01-03/historical-best-general/api-123456789abc/share.svg"
    assert long_card in cards
    originals = {card: card.read_bytes() for card in cards}
    command = [sys.executable, Path("scripts/preview.py").resolve()]
    for _ in range(2):
        subprocess.run(command, cwd=root, check=True)
        for card, source in originals.items():
            assert card.read_bytes() == source
            html = card.with_name("index.html").read_text("utf-8")
            png = card.with_suffix(".png").relative_to(root / "dist").as_posix()
            for key in ('property="og:image"', 'name="twitter:image"'):
                assert re.findall(key + r' content="([^"]+)"', html) == ["https://example.org/contest/" + quote(png)], card
            assert html.count('name="twitter:card" content="summary_large_image"') == 1
            for prop, value in (("type", "image/png"), ("width", "1200"), ("height", "630")):
                assert html.count(f'property="og:image:{prop}" content="{value}"') == 1
            alt, = re.findall(r'property="og:image:alt" content="([^"]+)"', html)
            assert re.findall(r'name="twitter:image:alt" content="([^"]+)"', html) == [alt]
            with Image.open(card.with_suffix(".png")) as image:
                assert image.format == "PNG" and image.size == (1200, 630)
                for start, end in ((320, 465), (465, 630)):
                    band = image.crop((0, start, 1200, end))
                    background = Image.new(band.mode, band.size, image.getpixel((0, 0)))
                    ink = ImageChops.difference(band, background)
                    left, top, right, bottom = ink.getbbox()
                    assert 60 <= left < right <= 1140 and 0 < top < bottom < band.height, card
                    if start == 320 and card == long_card:
                        assert bottom - top >= 60, "Long Korean title should wrap legibly"
                        question = ink.crop((0, 0, 1200, 72)).getbbox()
                        revision = ink.crop((0, 72, 1200, 145)).getbbox()
                        assert question[2] > revision[2], "Keep the whole question above the date"
    print(f"{len(cards)} PNG previews verified twice, including a long Korean title")
