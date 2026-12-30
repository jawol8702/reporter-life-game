from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('work/check')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome')
    for width in (360,1280):
        tab=browser.new_page(viewport={'width':width,'height':850},reduced_motion='reduce')
        errors=[]
        tab.on("pageerror",lambda e:errors.append(str(e)))
        tab.set_default_timeout(2500)
        home=Path('outputs/Last-Two-Pages.html').resolve().as_uri()
        tab.goto(home)
        current={(b['week'],b['slug']):i for i,b in enumerate(tab.evaluate('BOARDS'))}
        early=current['2026-12-20','historical-best-general']
        late=current['2026-12-27','historical-best-general']
        science=current['2026-12-20','science-best-general']
        def go(a):
            tab.locator('[data-act="'+a+'"]').first.click()
            assert not errors,errors
            assert tab.evaluate("document.documentElement.scrollWidth<=innerWidth")
        tab.screenshot(path=out/f'first{width}.png')
        assert not tab.locator('.scoop').is_visible()
        assert '오답' in tab.locator('.outcome').inner_text()
        assert '김구 독립운동가' in tab.locator('.appeal').inner_text()
        assert 'AI 답변 6개' in tab.locator('.rules').inner_text()
        tab.locator('#tie-names').check()
        assert '정답' in tab.locator('.outcome').inner_text()
        assert '정약용' in tab.locator('.trio-names').inner_text()
        tab.screenshot(path=out/f'tied{width}.png')
        go('share')
        prompt=tab.locator('dialog textarea').input_value()
        assert '김구 독립운동가' in prompt and '김구' in prompt and 'file:' not in prompt
        tab.keyboard.press('Escape')
        go('choose-1')
        assert '둘 다 정답' in tab.locator('.double-answer').inner_text()
        tab.mouse.move(1,1)
        tab.reload()
        tab.locator('#tie-names').check()
        tab.locator('#tie-names').uncheck()
        assert '신사임당' in tab.locator('.trio-names').inner_text()
        assert tab.locator('.scoop button').all_inner_texts()==['이건희','김구']
        assert not tab.locator('.reading .clue').count()
        assert not any(n in tab.locator('.trio-names').inner_text() for n in '①②')
        assert tab.locator('.scoop button').evaluate_all("els=>new Set(els.map(el=>getComputedStyle(el).backgroundColor)).size===1")
        go('choose-0')
        assert '1쌍에서 가능' in tab.locator('dialog .finding').inner_text()
        assert '내 선택 이건희' in tab.locator('.trio-shift').inner_text()
        tab.screenshot(path=out/f'opening{width}.png')
        tab.locator('dialog .trio-detail summary').first.click()
        tab.locator('dialog .trio-detail summary').last.click()
        assert '지난주' in tab.locator('dialog .week-change').inner_text()
        assert tab.locator('dialog .trio-pairs td').count()==15
        assert tab.locator('dialog .trio-pairs .possible').inner_text().startswith('CD')
        assert '맞혔' in tab.locator('#dialog-title').inner_text()
        go('double-answer')
        assert '둘 다 정답' in tab.locator('dialog').inner_text()
        assert '김구 독립운동가' in tab.locator('dialog').inner_text()
        assert tab.locator('.double-answer a[href*="/e/"]').count()==2
        tab.screenshot(path=out/f'double{width}.png')
        go('back-proof')
        go('three-flip')
        assert '1쌍 → 0쌍' in tab.locator('.trio-shift').inner_text()
        tab.locator('dialog .trio-detail summary').first.click()
        assert tab.locator('dialog .trio-pairs .erased').inner_text().startswith('CD')
        assert '15쌍 모두 불가능' in tab.locator('dialog .finding').inner_text()
        tab.screenshot(path=out/f'scoop{width}.png')
        tab.locator('dialog select[data-slot="1"]').select_option(label='이순신')
        assert '모두 남습니다' in tab.locator('dialog .finding').inner_text()
        go('three-share')
        text=tab.locator('dialog textarea').input_value()
        assert '이순신' in text and 'file:' not in text and '가능' not in text
        tab.keyboard.press('Escape')
        tab.reload()
        assert tab.locator('[data-act="challenge"]').is_visible()
        assert not tab.locator('.invitation').count()
        assert not tab.locator('#turn').is_visible()
        tab.locator('#tie-names').check()
        tab.locator('#tie-names').uncheck()
        go('choose-1')
        assert '15쌍 모두 불가능' in tab.locator('dialog .finding').inner_text()
        assert '김구' in tab.locator('dialog .trio-shift').inner_text()
        go('edit-now')
        assert not tab.locator('.scoop').count()
        if width<720:
            assert '목표 13개' in tab.locator('#turn').inner_text()
        go('library')
        for group in ('q','e'):
            links=tab.locator(f'dialog .archive a[href^="https://www.genrank.com/ko-kr/{group}/"]')
            assert links.count()>=9,group
            assert links.evaluate_all("els=>els.every(el=>!el.closest('button') && el.rel.includes('noopener'))")
        tab.screenshot(path=out/f'archive{width}.png')
        go(f'board-{early}')
        if tab.locator('.reading').count(): go('skip-quiz')
        assert '뺀 원고 0 / 4장' in tab.locator('aside').inner_text()
        assert tab.locator('[data-act="challenge"]').count()==int('/api-' in tab.url)
        for a in 'ACDF': go(a)
        go('seal')
        go('challenge')
        assert '4개' in tab.locator('dialog').inner_text()
        assert '정약용' in tab.locator('dialog .primary').inner_text()
        assert tab.locator('dialog .primary').get_attribute('data-act').startswith(f'accept-{late}-')
        tab.screenshot(path=out/f'prompt{width}.png')
        tab.locator('#prediction').select_option('1')
        go(tab.locator('dialog .primary').get_attribute('data-act'))
        assert tab.locator('.sheet .pledged').all_inner_texts()==['정약용']
        for a in 'ABDF': go(a)
        go('seal')
        assert '1개 차이' in tab.locator('.mission').inner_text()
        assert '내 예상 1개' in tab.locator('.mission').inner_text()
        costs=tab.locator('.cost b')
        assert costs.all_inner_texts()==['4개','1개','0개']
        assert costs.last.bounding_box()['y']<600
        assert '15쌍 모두 불가능' in tab.locator('.finding').inner_text()
        assert '364가지 중 10가지' in tab.locator('.totalproof').inner_text()
        tab.locator('.proofsheet').screenshot(path=out/f'three{width}.png')
        slot=tab.locator('select[data-slot="1"]')
        old=slot.input_value()
        slot.select_option(label='이순신')
        assert '모두 남습니다' in tab.locator('.finding').inner_text()
        slot.select_option(old)
        assert '15쌍 모두 불가능' in tab.locator('.finding').inner_text()
        tab.locator('aside').evaluate("el=>el.scrollIntoView({block:'start'})")
        tab.screenshot(path=out/f'proof{width}.png')
        assert not tab.locator('aside .ledger').is_visible()
        tab.locator('aside .roster summary').click()
        tab.locator('aside .ledger .chosen').click()
        assert tab.locator('aside .hint').is_visible()
        tab.locator('aside .ledger .chosen').first.click()
        tab.locator('aside .roster summary').click()
        if width==1280:
            tab.screenshot(path=out/'lesson.png')
        go('balance')
        assert '12/13' in tab.locator('dialog').inner_text() and '12/12' in tab.locator('dialog').inner_text()
        for n in [4,1,0]:
            assert f'{n}개 차이' in tab.locator('dialog').inner_text()
        tab.screenshot(path=out/f'compare{width}.png')
        tab.locator('dialog [data-act="notes"]').click()
        tab.fill('#reason-note','<b>이름만으로는 판단할 수 없어요.</b>')
        tab.once('dialog',lambda alert:alert.dismiss())
        go('next')
        assert tab.input_value('#reason-note').startswith('<b>')
        here=tab.url
        tab.once('dialog',lambda alert:alert.dismiss())
        tab.evaluate("window.addEventListener('popstate',()=>window.backSeen=true,{once:true});history.back()")
        tab.wait_for_function("url=>window.backSeen && location.href===url",arg=here)
        assert tab.url==here and tab.input_value('#reason-note').startswith('<b>')
        assert tab.evaluate("!window.dispatchEvent(new Event('beforeunload',{cancelable:true}))")
        for n in [1,2,0,3]:
            go('group-'+str(n))
            assert tab.input_value('#reason-note').startswith('<b>')
        assert tab.locator('#score').inner_text().replace(' ','')=='11/12'
        assert '220가지 중 0가지' in tab.locator('.totalproof').inner_text()
        with tab.expect_download() as dl: go('save-note')
        assert tab.evaluate("window.dispatchEvent(new Event('beforeunload',{cancelable:true}))")
        slot.select_option(label='이순신')
        assert not tab.evaluate("window.dispatchEvent(new Event('beforeunload',{cancelable:true}))")
        slot.select_option(old)
        assert tab.evaluate("window.dispatchEvent(new Event('beforeunload',{cancelable:true}))")
        text=dl.value.path().read_text(encoding='utf-8-sig')
        assert '두 쌍 모두 묶기' in text and '11/12' in text and '정약용' in text
        assert '내 예상 1개' in text and '/e/다산-정약용' in text
        if width==1280:
            tab.evaluate("() => {window.print=()=>{window.snapshot=document.getElementById('judgment').outerHTML}}")
            go('print-card')
            tab.evaluate("document.body.insertAdjacentHTML('beforeend',window.snapshot);document.body.dataset.print='card'")
            tab.pdf(path=out/'pledge-card.pdf',format='A4',prefer_css_page_size=True)
            tab.evaluate("document.getElementById('judgment').remove();document.body.dataset.print='student'")
        clean="window.dispatchEvent(new Event('beforeunload',{cancelable:true}))"
        go('group-0')
        assert not tab.evaluate(clean)
        go('group-3')
        assert tab.evaluate(clean)
        go('pair-CD')
        assert not tab.evaluate(clean)
        go('original')
        assert tab.evaluate(clean)
        go('pair-CD')
        assert '12/12' in tab.locator('#score').inner_text()
        if width==1280:
            go('weeks')
            tab.screenshot(path=out/'timeline.png')
            if ('2026-12-13','historical-best-general') in current:
                report=tab.locator('.fixed-choices')
                assert report.bounding_box()['x']>tab.locator('.week-grid').bounding_box()['x']
                assert '3주간' in report.inner_text() and 'Claude + 구글 AI 개요' in report.inner_text()
                assert '3개 넘게' in report.inner_text()
                assert report.locator('a[href*="genrank.com/ko-kr/q/"]').count()==3
                assert report.locator('.week-row .loss').all_inner_texts()==['가장 큰 차이 3개']*2
                assert '제안 8개' not in report.inner_text()
                report.screenshot(path=out/'weekly.png')
                tab.locator('.weeks .mini summary').click()
                assert tab.locator('.weeks .mini').inner_text().count('판본 api-')==3
        challenge=tab.url
        tab.once('dialog',lambda alert:alert.dismiss())
        go('reset')
        assert tab.input_value('#reason-note').startswith('<b>')
        assert '12/12' in tab.locator('#score').inner_text()
        assert not tab.evaluate(clean)
        tab.once('dialog',lambda alert:alert.accept())
        go('reset')
        assert tab.evaluate(clean)
        assert tab.url==challenge and '정약용' in tab.locator('.mission').inner_text()
        assert not tab.locator('.sheet.off').count() and not tab.locator('#reason-note').count()
        for a in 'ABDF': go(a)
        go('seal')
        assert tab.locator('#score').inner_text().replace(' ','')=='13/14'
        mission=tab.locator('.mission').inner_text()
        assert '정약용' in mission and '내 예상' not in mission,mission
        assert tab.input_value('#reason-note')==''
        go('next')
        assert '#2026-12-20/science-best-general/' in tab.url
        if '/api-' in tab.url:
            go('challenge')
            tab.locator('dialog summary').click()
        else:
            go('pick')
        go(f'promise-{science}-0')
        tab.locator('#prediction').select_option('0')
        go(tab.locator('dialog .primary').get_attribute('data-act'))
        for a in 'ABCF': go(a)
        go('seal')
        assert tab.locator('#score').inner_text().replace(' ','')=='11/11'
        go('balance')
        assert '내 예상 0개' in tab.locator('dialog').inner_text()
        assert '표기 쌍' not in tab.locator('dialog').inner_text()
        tab.locator('dialog [data-act="notes"]').click()
        assert tab.locator('#reason-note').is_visible()
        if ('2026-12-27','science-best-general') in current:
            go('next')
            assert '#2026-12-27/science-best-general/api-' in tab.url
            if tab.locator('.reading').count(): go('skip-quiz')
            for a in 'ABCF': go(a)
            go('seal')
            assert tab.locator('#score').inner_text().replace(' ','')=='10/11'
            assert not tab.locator('[data-act="merge"]').count()
            tab.screenshot(path=out/f'science{width}.png',full_page=True)
            tab.goto(home+'#2026-12-20/science-best-general/r1/')
            go('pick')
            go(tab.locator('dialog [data-act^="promise-"]').first.get_attribute('data-act'))
            assert tab.locator('#prediction').is_visible()
        assert not errors
        print(width,'passed')
    browser.close()
