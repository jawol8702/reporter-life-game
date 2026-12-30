"""Run after npm run build with Python Playwright and Chrome installed."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
out = Path("work/check")
out.mkdir(exist_ok=True, parents=True)
boards = json.loads(Path("data/boards.json").read_text("utf-8"))
live = Path("data/live.json")
if not live.exists():
    live = Path("data/snapshot.json")
if live.exists():
    boards.extend(json.loads(live.read_text("utf-8")))
current = {(b["week"], b["slug"]): i for i, b in enumerate(boards)}
early = current["2026-12-20", "historical-best-general"]
late = current["2026-12-27", "historical-best-general"]
order = list(current.values())
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    errors = []
    for width in [1280, 320, 360, 390, 768, 640]:
        tab = browser.new_page(viewport=dict(width=width, height=850), reduced_motion="reduce")
        tab.on("pageerror", lambda e: errors.append(str(e)))
        tab.set_default_timeout(3000)
        tab.goto(Path("outputs/Last-Two-Pages.html").resolve().as_uri())
        tab.locator('[data-job="classic"]').click()
        def click(action):
            tab.locator(f'[data-act="{action}"]').first.click()
        def check():
            assert tab.evaluate("document.documentElement.scrollWidth<=innerWidth"), (width, tab.url)
            assert not errors,errors
        check()
        assert tab.evaluate("BOARDS.map(b=>b.revision)") == [b["revision"] for b in boards]
        assert tab.evaluate("START_INDEX") == current["2026-12-13","historical-best-general"]
        click('library')
        tab.locator(f'dialog [data-act="board-{late}"]').click()
        tab.locator('.peek>summary').click()
        assert "정약용" in tab.locator('[data-act="challenge"]').inner_text()
        tab.locator('.peek>summary').click()
        tab.screenshot(path=out/f"{width}.png", full_page=True)
        assert tab.locator('.reading').count()==1 and not tab.locator('aside').is_visible()
        assert tab.locator('.reading .sheet:disabled').count()==6
        assert not tab.locator('.reading .foot').first.is_visible()
        click('practice')
        click('clues')
        assert tab.locator('.reading .clue').count() >= 3
        click('clues')
        assert not tab.locator('.reading .clue').count()
        click("skip-quiz")
        if width <= 720:
            assert tab.locator('.mobile-kept').is_visible()
            assert tab.locator('[data-act="seal"]').bounding_box()['y'] < 850
        click("library")
        choices = tab.locator('dialog [data-act^="board-"]').evaluate_all("buttons=>buttons.map(b=>b.dataset.act)")
        recent = sorted(order,key=lambda i:boards[i]['week'],reverse=True)
        assert choices == [f"board-{i}" for i in recent], choices
        assert tab.locator('dialog .archive-date small').all_inner_texts()==[f'제 {order.index(i)+1:02}호' for i in recent]
        check()
        click(f"board-{early}")
        click("duo")
        if tab.locator('.reading').count(): click('skip-quiz')
        click("B")
        if width <= 720:
            assert '7개' in tab.locator('.mobile-kept').inner_text()
        assert "2번" in tab.locator("#turn").inner_text()
        lost = tab.locator(".lost").all_inner_texts()
        assert {name.split(" (")[0] for name in lost} == {"신사임당", "이이", "이황"}, lost
        click("undo")
        assert tab.locator(".lost").count()==0
        for a in "ACDF":
            tab.locator(f'[data-act="{a}"]').focus()
            tab.keyboard.press("Enter")
        click("seal")
        assert "10/10" in tab.locator("#score").inner_text().replace(" ","")
        check()
        click("next")
        assert tab.url.endswith(f'/historical-best-general/{boards[late]["revision"]}/')
        if tab.locator('.reading').count(): click('skip-quiz')
        for a in "ABDF": click(a)
        click("seal")
        tab.screenshot(path=out/f"sealed{width}.png", full_page=True)
        for expected in ("13/14","11/12","13/14"):
            assert expected in tab.locator("#score").inner_text().replace(" ","")
            check()
            click("merge")
        click("pair-CD")
        assert "12/12" in tab.locator("#score").inner_text().replace(" ","")
        check()
        tab.screenshot(path=out/f"result{width}.png", full_page=True)
        # 두 한국사 판을 푼 뒤 나머지 판을 차례로 풀고 처음으로 돌아간다.
        for i in order[2:] + [early]:
            click("next")
            board = boards[i]
            assert tab.url.endswith(f'#{board["week"]}/{board["slug"]}/{board["revision"]}/'), tab.url
            assert not tab.locator(".sheet.off").count()
            check()
            if i == early:
                break
            if tab.locator('.reading').count(): click('skip-quiz')
            for a in "ABCF": click(a)
            click("seal")
            names = {p["letter"]: {x["id"] for x in p["items"]} for p in board["pages"]}
            expected = f'{len(names["D"] | names["E"])}/{len(set.union(*names.values()))}'
            assert tab.locator("#score").inner_text().replace(" ","") == expected, tab.url
            check()
        if tab.locator('.reading').count(): click('skip-quiz')
        click("reset")
        click("help")
        tab.keyboard.press("Escape")
        check()
        if width==1280:
            for i in range(len(boards)):
                tab.evaluate(f"startBoard({i})")
                for mode in ["student","teacher"]:
                    tab.evaluate(f"document.body.dataset.print='{mode}'")
                    pdf=tab.pdf(path=out/f"{mode}{i}.pdf", format="A4",prefer_css_page_size=True)
                    assert pdf.count(b"/Type /Page\n")==1, (i, mode)
                    text=tab.locator(f'#worksheet .{mode}').text_content()
                    if mode=="student":
                        assert '이번 주 문제' in text and '정답' not in text
                    else:
                        assert '정답' in text
                        if i==late:
                            assert '김구(E)' in text and '둘 다 CD' in text
        if width==640:
            tab.evaluate("BOARDS[0].pages[0].items[0].name='아주긴표시이름을연속으로표시하는모바일조판실험';startBoard(0)")
            tab.add_style_tag(content="body {zoom:2}")
            check()
        tab.close()
    browser.close()
    print(f"Six viewports passed. {len(current)} current boards across {len({slug for _, slug in current})} questions. No JS errors.")
