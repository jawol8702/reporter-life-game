from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('work/check')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome')
    for width in (1280,360,320,768,390):
        t=browser.new_page(viewport={'width':width,'height':840},offline=True,reduced_motion='reduce',has_touch=True)
        t.set_default_timeout(3000)
        errors=[]
        t.on('pageerror',lambda e:errors.append(str(e)))
        t.on('request',lambda r:None if r.url.startswith('file:') else errors.append(r.url))
        if width==320:t.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}})")
        t.goto(Path('outputs/Last-Two-Pages.html').resolve().as_uri())
        def btn(k):return t.locator(f'#career [data-job="{k}"]').first
        def go(k):
            if width==768:btn(k).press('Enter')
            else:btn(k).click()
            assert not errors,errors
            assert t.evaluate("document.documentElement.scrollWidth<=innerWidth"),(width,k)
        def shot(k):
            if width in (1280,360):t.screenshot(path=out/f'career-{k}-{width}.png',full_page=True)
        assert '기자의 인생' in t.inner_text('#career')
        assert '출처 GenRank.com' in t.inner_text('#career')
        shot('cover')
        go('phone')
        for i in range(18):
            pair,policy=('CD','honest') if not i else ('BE','honest') if i%2 else ('CE','type')
            go('answer')
            for letter in pair:go(letter)
            if not i:
                t.locator('.trade-list summary').click()
                assert '신사임당' in btn('swap-BC').inner_text()
                assert t.locator('.trade-list button').count()==8
                t.locator('.trade-list summary').click()
                old=t.inner_text('.forecast')
                go('type')
                assert t.inner_text('.forecast')!=old
            go(policy)
            assert bool(btn('ad').count())==(i>=3)
            if i==3:go('ad')
            if i in (0,3,6,9):
                key={0:'senior',3:'ads',6:'politics',9:'junior'}[i]
                go('call-'+key)
                if i==9:shot('phonebook')
                go('promise')
                assert '약속' in t.inner_text('.forecast')
            if not i:shot('desk')
            go('print')
            assert t.locator('.newsstand').is_visible()
            assert '출처 GenRank.com' in t.inner_text('.newsstand')
            assert f'오늘 제 {i+1} 호' in t.text_content('.street-art')
            if i==9:assert '되살린 이름' in t.inner_text('.cutting')
            if width<=390:
                next_box=btn('next').bounding_box()
                stat=t.locator('.newsstand .forecast').bounding_box()
                assert stat['y']+stat['height']<=next_box['y'] and next_box['y']+next_box['height']<=840,(i,width,stat,next_box)
            if not i:
                shot('street')
                if width!=320:
                    t.reload()
                    go('phone')
                    assert t.locator('.newsstand').is_visible()
            go('next')
        for i in range(3):
            go('rewind')
            if not i:shot('rewind')
        go('remember-0')
        shot('final')
        assert '은퇴' in t.inner_text('#career')
        go('replay')
        go('answer')
        assert '제1호' in t.inner_text('#career')
        go('exit')
        go('classic')
        assert t.locator('.game-launch').is_visible()
        assert not errors, errors
        print(width,'passed',flush=True)
        t.close()
    browser.close()
