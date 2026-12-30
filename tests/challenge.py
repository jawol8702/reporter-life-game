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
        assert tab.locator('[data-act="challenge"]').is_visible()
        assert '지난주' in tab.locator('.invitation').inner_text()
        if width<720:
            assert '목표 13개' in tab.locator('#turn').inner_text()
        go('library')
        go(f'board-{early}')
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
        with tab.expect_download() as dl: go('save-note')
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
        go('pair-CD')
        assert '12/12' in tab.locator('#score').inner_text()
        if width==1280:
            go('weeks')
            tab.screenshot(path=out/'timeline.png')
            if ('2026-12-13','historical-best-general') in current:
                report=tab.locator('.fixed-choices')
                assert '3주간' in report.inner_text() and 'Claude + 구글 AI 개요' in report.inner_text()
                assert '3개 넘게' in report.inner_text()
                assert report.locator('a[href*="genrank.com/ko-kr/q/"]').count()==3
                assert report.locator('.week-row .loss').all_inner_texts()==['가장 큰 차이 3개']*2
                assert '제안 8개' not in report.inner_text()
                report.screenshot(path=out/'weekly.png')
                tab.locator('.weeks .mini summary').click()
                assert tab.locator('.weeks .mini').inner_text().count('판본 api-')==3
        challenge=tab.url
        go('reset')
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
