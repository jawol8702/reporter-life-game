"""Run after npm run build to render local sharing cards with Playwright and Chrome."""
import re
from base64 import b64encode
from pathlib import Path

from playwright.sync_api import sync_playwright


def update_meta(index):
    html = index.read_text("utf-8")
    image, = re.findall(r'<meta property="og:image" content="([^"]+/share\.(?:svg|png))">', html)
    if image.endswith(".png"):
        return
    alt, = re.findall(r'property="og:image:alt" content="([^"]+)"', html)
    png = image.removesuffix(".svg") + ".png"
    tags = f"""<meta property="og:image" content="{png}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="{png}"><meta name="twitter:image:alt" content="{alt}">"""
    html = html.replace(f'<meta property="og:image" content="{image}">', tags, 1)
    index.write_text(html, "utf-8", newline="\n")


cards = sorted(Path("dist").rglob("share.svg"))
if not cards:
    raise SystemExit("No share.svg files in dist. Run npm run build first.")
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    page = browser.new_page(viewport={"width": 1200, "height": 630}, offline=True,
                            java_script_enabled=False, locale="ko-KR")
    art = Path("dist/woodcut.webp")
    illustration = ""
    if art.exists():
        payload = b64encode(art.read_bytes()).decode("ascii")
        illustration = f'<img style="position:absolute;left:620px;top:83px;width:490px;mix-blend-mode:multiply" src="data:image/webp;base64,{payload}">'
    # 게임에 넣은 글꼴을 그대로 써서 어느 컴퓨터에서 그려도 같은 모양이 나온다
    fonts = Path(__file__).resolve().parent.parent / "src/fonts"
    faces = "".join(f"@font-face{{font-family:'{name}';src:url(data:font/woff2;base64,{b64encode((fonts / file).read_bytes()).decode('ascii')})}}"
                    for name, file in (("Black Han Sans", "title.woff2"), ("Song Myung", "type.woff2")))
    for card in cards:
        page.set_content("<!doctype html><html lang=\"ko\"><style>" + faces + """
          body{margin:0}
          strong{position:absolute;left:72px;top:392px;width:1056px;transform:translateY(-50%);
                 line-height:1.2;word-break:keep-all;overflow-wrap:anywhere;text-wrap:balance}
        </style>""" + card.read_text("utf-8") + illustration)
        page.evaluate("document.fonts.ready.then(() => 1)")
        # A dated API revision can shrink the single SVG line below the subtitle size.
        fits = page.evaluate(r"""() => {
          const title = document.querySelectorAll('svg text')[1]
          const style = getComputedStyle(title)
          if (parseFloat(style.fontSize) >= 36 && title.getBBox().width <= 1056) return true
          const label = document.createElement('strong')
          label.style.color = style.fill
          label.style.fontFamily = style.fontFamily
          label.innerText = title.textContent.replace(/ · (?=\d{4}-\d\d-\d\d · )/, '\n')
          title.remove()
          document.body.append(label)
          for (let size = 48; size >= 16; size -= 2) {
            label.style.fontSize = size + 'px'
            if (label.offsetHeight <= 136 && label.scrollWidth <= 1056) return true
          }
          return false
        }""")
        if not fits:
            raise ValueError(f"Title too long to fit: {card}")
        page.screenshot(path=card.with_suffix(".png"))
        update_meta(card.with_name("index.html"))
    browser.close()
print(f"Rendered {len(cards)} PNG sharing cards at 1200x630")
