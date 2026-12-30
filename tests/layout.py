"""Browser regression for pointer targeting, result evidence and keyboard access."""
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path('work/check')
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome')
    for width,height in ((360,800),(320,568),(390,844),(720,960),(768,1024),(1280,850)):
        tab=browser.new_page(viewport=dict(width=width,height=height),has_touch=True,offline=True,reduced_motion='reduce')
        tab.set_default_timeout(3000)
        errors=[]
        tab.on('pageerror',lambda e:errors.append(str(e)))
        tab.goto(Path('outputs/Last-Two-Pages.html').resolve().as_uri())
        tab.locator('[data-job="classic"]').click()
        def act(key):
            return tab.locator(f'#app [data-act="{key}"]:visible').first
        def snap(label):
            assert not errors and tab.evaluate('document.documentElement.scrollWidth<=innerWidth'),(errors,label)
            if width in (360,1280):tab.screenshot(path=out/f'{label}{width}.png')
        def positions():
            return tab.locator('.sheet').evaluate_all('els=>els.map(el=>el.getBoundingClientRect().top+scrollY)')
        assert tab.evaluate('BOARDS[START_INDEX].week')=='2026-12-13'
        snap('opening')
        act('skip-quiz').tap()
        start=positions()
        snap('overlap')
        for key in 'ABEF':act(key).tap()
        assert positions()==start
        act('seal').tap()
        assert '9/13' in tab.inner_text('#score')
        tab.locator('aside .better-swap').tap()
        assert '11/13' in tab.inner_text('#score')
        tab.locator('aside .continuation button').tap()
        assert '2026-12-27/historical-best-general' in tab.url
        act('skip-quiz').tap()
        original=positions()
        for key in ('D','F','undo'):
            act(key).tap()
            assert positions()==original
            assert '정약용' in act('losses').inner_text()
            if width in (360,390):
                assert act('seal').bounding_box()['y']+act('seal').bounding_box()['height']<=height
                assert tab.locator('.sheet').last.bounding_box()['y']+tab.locator('.sheet').last.bounding_box()['height']<=act('losses').bounding_box()['y']
            if key=='F':tab.screenshot(path=out/f'loss{width}.png')
        act('undo').tap()
        assert not act('losses').count()
        for key in 'BCDE':act(key).tap()
        act('losses').press('Enter')
        lost=tab.locator('dialog .entry-source')
        assert lost.count()==len(tab.locator('.ledger .lost').all())
        assert lost.count()>6 and '정약용' in tab.inner_text('dialog')
        assert '2026-12-27' in tab.inner_text('dialog')
        snap('losslist')
        tab.keyboard.press('Escape')
        assert tab.locator('.sheet.off').count()==4
        act('reset').tap()
        assert not act('losses').count()
        act('home').tap()
        if width in (360,1280):
            for key in ('skip-quiz','A','B','E','F','seal'):act(key).tap()
            tab.locator('aside .better-swap').tap()
            act('merge').tap()
            assert '미리보기 CE' in tab.inner_text('.trial')
            tab.locator('aside .better-swap').tap()
            assert not tab.locator('aside .trial,aside [data-act=original]').count()
            assert '확정 CD' in tab.inner_text('.record-target') and '미리보기' not in tab.inner_text('.record-target')
            assert '12/12' in tab.inner_text('#score')
            snap('restored')
            tab.evaluate("()=>{window.print=()=>window.printText=document.querySelector('#judgment').textContent}")
            tab.fill('#reason-note','두 표기를 대조했습니다.')
            with tab.expect_download() as saved:act('save-note').tap()
            content=saved.value.path().read_text('utf-8-sig')
            assert '확정 CD · 선택 CD' in content and '미리보기' not in content
            act('print-card').tap()
            assert '미리보기' not in tab.evaluate('window.printText')
            act('compare').tap()
            tab.locator('.pairs [data-act=pair-CE]').tap()
            tab.locator('.pairs [data-act=pair-CD]').tap()
            assert not tab.locator('aside .trial,aside [data-act=original]').count()
            assert tab.evaluate("window.dispatchEvent(new Event('beforeunload',{cancelable:true}))")
            act('home').tap()
        act('skip-quiz').tap()
        start=positions()
        snap('desk')
        f=act('F').bounding_box()
        if width==360:
            assert '관찰' in tab.inner_text('.one-page') and '정약용' in tab.inner_text('.one-page')
            assert act('seal').bounding_box()['y']+act('seal').bounding_box()['height']<=height
            assert tab.evaluate("parseFloat(getComputedStyle(document.querySelector('.words')).fontSize)")>=16
        act('A').tap()
        snap('after-one')
        drift=max(abs(a-b) for a,b in zip(start,positions()))
        print(width,'drift',drift,flush=True)
        assert drift<1, (width,start,positions())
        if width in (360,1280):
            tab.wait_for_timeout(300)
            tab.touchscreen.tap(f['x']+32,f['y']+18)
            assert act('F').is_disabled() and not act('D').is_disabled()
        else:
            act('F').tap()
        for key in ('B','D','undo','D'):
            act(key).tap()
            assert max(abs(a-b) for a,b in zip(start,positions()))<1
        if width<=720:
            assert tab.locator('.count').bounding_box()['y']>=act('seal').bounding_box()['y']+act('seal').bounding_box()['height']
        snap('ready')
        act('seal').tap()
        assert '13/14' in tab.inner_text('#score')
        assert '추가 실험' in tab.text_content('.proofhead h2')
        assert '364' in tab.inner_text('.note-actions') and '10' in tab.inner_text('.note-actions')
        snap('victory')
        tab.locator('aside .alternative[data-act="pair-CD"]').tap()
        assert '12/14' in tab.inner_text('#score')
        assert act('merge').is_visible() and '정약용' in act('merge').inner_text()
        assert not tab.locator('aside .better-swap').count()
        snap('protect')
        act('merge').tap()
        assert '12/12' in tab.inner_text('#score') and '220' in tab.inner_text('.note-actions')
        assert '확정 CE' in tab.inner_text('.trial')
        act('original').tap()
        assert '11/12' in tab.inner_text('#score')
        snap('changed')
        assert '정약용' in tab.inner_text('.swap-impact')
        tab.locator('aside .better-swap').tap()
        assert 'CD' in tab.inner_text('.count-rule')
        assert '12/14' in tab.inner_text('.count-rule') and '12/12' in tab.inner_text('.count-rule')
        assert act('notes').evaluate("e=>getComputedStyle(e).backgroundColor")!=act('original').evaluate("e=>getComputedStyle(e).backgroundColor")
        assert all(act(key).bounding_box()['height']>=44 for key in ('original','merge','notes'))
        snap('preview')
        assert tab.locator('.rematch').is_visible()
        act('write').tap()
        assert tab.evaluate("document.activeElement.id==='reason-note'")
        act('notes').tap()
        assert tab.evaluate("document.activeElement.matches('select[data-slot]')")
        for area in ('.analysis .proofsheet','.experiment label'):
            assert all(x in tab.inner_text(area) for x in ('확정 CE','미리보기 CD')),area
        assert '원고' in tab.inner_text('.finding b')
        assert '이름 세 개' in tab.inner_text('.totalproof')
        assert 'CE 11개' in tab.inner_text('.trial') and 'CD 12개' in tab.inner_text('.trial')
        if width==360:
            for row in tab.locator('.name-pair').all():
                links=row.locator('a')
                assert links.count()==2 and links.first.bounding_box()['y']==links.last.bounding_box()['y']
            assert not tab.locator('.source time').is_visible()
            tab.locator('.source .mini summary').tap()
            assert 'API 7.3' in tab.inner_text('.source')
            assert tab.locator('.source time').evaluate("e=>e.getClientRects().length===1")
        snap('verify')
        tab.fill('#reason-note','직함과 원본을 대조했습니다.')
        with tab.expect_download() as dl: act('save-note').tap()
        assert '확정 CE · 선택 CD (교체 미리보기)' in dl.value.path().read_text('utf-8-sig')
        act('original').tap()
        assert '미리보기' not in tab.inner_text('.analysis .proofsheet')
        assert tab.input_value('#reason-note')=='직함과 원본을 대조했습니다.'
        assert tab.locator('.rematch').is_visible()
        act('write').press('Enter')
        assert tab.evaluate("document.activeElement.id==='reason-note'")
        assert tab.locator('#reason-note').bounding_box()['y']<height
        assert tab.input_value('#reason-note')=='직함과 원본을 대조했습니다.'
        act('merge').tap()
        retry=tab.locator('aside .rematch')
        assert '2026-12-13' in retry.inner_text() and 'BC' not in retry.inner_text()
        assert 'historical-best-general' in retry.locator('a').get_attribute('href')
        snap('rematch')
        tab.once('dialog',lambda d:d.dismiss())
        retry.locator('button').tap()
        assert tab.input_value('#reason-note')=='직함과 원본을 대조했습니다.'
        tab.once('dialog',lambda d:d.accept())
        retry.locator('button').tap()
        assert '/historical-best-general/' in tab.url and '2026-12-13' in tab.url
        if act('skip-quiz').count():act('skip-quiz').tap()
        for key in ('A','B','E','F','seal'):act(key).tap()
        assert '9/13' in tab.inner_text('#score')
        snap('shorter')
        tab.locator('aside .better-swap').tap()
        assert '11/13' in tab.inner_text('#score')
        tab.reload()
        tab.wait_for_timeout(150)
        assert tab.evaluate('scrollY')==0
        assert not errors
        tab.close()
    browser.close()
