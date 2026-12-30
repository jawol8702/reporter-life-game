"""Exercise all four front-page choices in the offline build."""
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path('work/check')
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome')
    for width in (360, 1280, 320, 768):
        t = browser.new_page(viewport={'width': width, 'height': 850}, reduced_motion='reduce', offline=True)
        errors = []
        t.on('pageerror', lambda e: errors.append(str(e)))
        t.set_default_timeout(2500)
        t.goto(Path('outputs/Last-Two-Pages.html').resolve().as_uri())
        t.locator('[data-job="classic"]').click()

        t.locator('[data-act=library]').click()
        t.locator('dialog .archive-entry').filter(has_text='두 이름의 비밀').first.click()
        def btn(a):
            scope = 'dialog[open]' if t.locator('dialog[open]').count() else '#app'
            return t.locator(f'{scope} [data-act="{a}"]:visible').first

        def go(a):
            btn(a).click()
            assert not errors, errors
            assert t.evaluate('document.documentElement.scrollWidth<=innerWidth'), a

        def ready():
            assert t.locator('.sheet:enabled').count() == 6
            assert btn('seal').is_disabled()
            assert '13개' in t.locator('#turn' if width<=720 else 'aside .goal').inner_text()

        assert t.locator('.game-launch').is_visible(), '시작 메뉴가 없습니다'
        for a in ('skip-quiz','rules','tutorial','practice'):
            box = btn(a).bounding_box()
            assert box and box['y'] + box['height'] <= 850, (width, a, box)
        assert '두 장에 서로 다른 이름을 가장 많이 남기세요' in ' '.join(t.inner_text('.game-launch h1').split())
        go('rules')
        assert all(s in t.locator('dialog').inner_text() for s in ['네 장', '두 장', '한 번', '13개'])
        t.keyboard.press('Escape')
        assert t.locator('.game-launch').is_visible()
        btn('tutorial').press('Enter')
        assert t.locator('dialog').is_visible()
        assert '김구 독립운동가' in t.inner_text('#tutor-instruction')
        assert '2026-12-27' in t.inner_text('.tutor .data-ref')
        assert '/q/historical-best-general' in t.locator('.tutor .data-ref a').get_attribute('href')
        t.screenshot(path=out/f'tutorial{width}.png')
        remove = t.locator('dialog [data-act^="tutor-remove-"]:enabled')
        remove.first.press('Enter')
        go('tutor-undo')
        for _ in range(4):
            remove.first.press('Space')
        go('tutor-seal')
        assert btn('tutor-repeat').is_visible()
        go('tutor-repeat')
        assert remove.count()
        go('close')
        go('tutorial')
        go('skip-quiz')
        ready()
        go('D')
        assert '정약용' in t.inner_text('.move-result')
        go('A')
        assert '그대로' in t.inner_text('.move-result') and '정약용' in t.inner_text('.move-result')
        go('undo')
        assert t.locator('.sheet.off').count() == 1
        go('home')
        go('practice')
        t.screenshot(path=out/f'practice{width}.png')
        assert all(s in t.inner_text('.appeal') for s in ['김구 독립운동가', '같은 사람', '세 사람', '일부'])
        go('fold-D')
        assert '정약용' in t.inner_text('.feedback')
        go('practice-hint')
        assert '직함' in t.inner_text('.practice-tip')
        go('fold-E')
        assert t.locator('.outcome').is_visible()
        assert '신사임당와' not in t.inner_text('.outcome')
        assert '2개' in t.inner_text('.appeal') and '1명' in t.inner_text('.appeal') and '본게임' in t.inner_text('.handoff')
        t.locator('.bonus summary').click()
        go('choose-0')
        t.keyboard.press('Escape')
        assert t.locator('.reading .appeal').is_visible(), '연습 창을 닫으면 연습으로 돌아가야 합니다'
        go('retry-practice')
        assert not t.locator('.outcome').is_visible() and not t.locator('.practice-tip').is_visible()
        assert not t.inner_text('.feedback')
        go('fold-D')
        go('skip-quiz')
        ready()
        for a in (*'ABDF', 'seal'):
            go(a)
        assert '13/14' in t.inner_text('#score').replace(' ', '')
        assert '목표 달성' in t.inner_text('.score-meaning')
        assert '2026-12-27' in t.inner_text('aside .data-ref')
        go('merge')
        assert '11/12' in t.inner_text('#score').replace(' ', '')
        assert '김구 독립운동가' in t.inner_text('.count-rule') and '같은 사람' in t.inner_text('.count-rule')
        t.screenshot(path=out/f'merge{width}.png')
        btn('reset').filter(has_text='재도전').click()
        ready()
        for a in (*'CDEF','seal'):
            go(a)
        assert '9개 부족' in t.inner_text('.score-meaning')
        better = t.locator('.better-swap')
        swap = better.get_attribute('data-act').split('-')[1]
        assert len(set('AB') & set(swap)) == 1 and '5개' in better.inner_text()
        t.screenshot(path=out/f'improve{width}.png')
        assert not btn('merge').count() and btn('notes').count()
        assert t.locator('aside .better-swap').is_visible()
        t.locator('aside .result-tools summary').click()
        assert btn('merge').count() and btn('notes').count()
        better.click()
        assert '9/14' in t.inner_text('#score').replace(' ', '')
        go('original')
        assert '4/14' in t.inner_text('#score').replace(' ', '')
        go('reset')
        ready()
        for a in (*'ACDF', 'seal'):
            go(a)
        t.fill('#reason-note','지켜야 할 기록')
        t.once('dialog', lambda d: d.dismiss())
        go('home')
        assert t.input_value('#reason-note') == '지켜야 할 기록'
        t.once('dialog', lambda d: d.accept())
        go('home')
        assert t.locator('.game-launch').is_visible()
        go('skip-quiz')
        ready()
        if width == 360:
            for i in range(t.evaluate('BOARDS.length')):
                t.evaluate('i=>startBoard(i)', i)
                go('practice')
                go('practice-hint')
                assert t.locator('.practice-tip').is_visible()
                if not t.locator('.appeal').count():
                    t.locator('.scoop button').first.click()
                    go('retry-practice')
                    assert t.locator('.scoop').is_visible()
                go('skip-quiz')
                assert t.locator('.sheet:enabled').count() == 6
            for slug, pair, pic in [('arts-best-general','DF','arts'),('science-best-general','DE','science-win'),('influential-figures-human-history-ko','BF','world')]:
                i=t.evaluate("slug=>BOARDS.findLastIndex(b=>b.week==='2026-12-27'&&b.slug===slug)",slug)
                assert i>=0
                t.evaluate('i=>startBoard(i)', i)
                if pic=='arts':
                    assert all(x in t.inner_text('.game-launch') for x in ['양혜규','4장','정미래','한 장'])
                    assert 'DF' not in t.inner_text('.game-launch')
                    t.screenshot(path=out/'arts-start360.png')
                go('skip-quiz')
                for a in 'ABCDEF':
                    if a not in pair: go(a)
                go('seal')
                assert '목표 달성' in t.inner_text('.score-meaning')
                study=t.locator('.insight')
                assert study.is_visible() and study.locator('button').count()==1
                assert btn('notes').count()
                if pic=='arts':
                    assert all(x in study.inner_text() for x in ['양혜규','정미래','DF'])
                t.screenshot(path=out/f'{pic}360.png')
                study.locator('button').click()
                if pic=='science-win':
                    assert t.locator('.weeks').evaluate('e=>e.open')
                else:
                    go('original')
                    assert pair in t.locator('aside h2').first.inner_text()
        print(width, 'onboarding passed')
        t.close()
    browser.close()
