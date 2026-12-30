from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('work/check')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome')
    for width in (360,1280,320,390):
        t=browser.new_page(viewport=dict(width=width,height=800),offline=True,has_touch=True,reduced_motion='reduce')
        t.set_default_timeout(3000)
        errors=[]
        t.on('pageerror',lambda e:errors.append(str(e)))
        blocked=width==320
        if blocked:t.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}})")
        t.goto(Path('outputs/Last-Two-Pages.html').resolve().as_uri())
        t.locator('[data-job="classic"]').click()
        def act(k):
            area='dialog' if t.locator('dialog[open]').count() else '#app'
            return t.locator(f'{area} [data-act="{k}"]:visible').first
        def go(k):
            act(k).tap()
            assert not errors,errors
            assert t.evaluate("document.documentElement.scrollWidth<=innerWidth")
            assert t.evaluate("!document.querySelector('dialog[open]') || document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth+1")
        def shot(label):
            t.wait_for_timeout(300)
            if width in (360,1280):t.screenshot(path=out/f'{label}{width}.png')
        shot('cover9')
        go('newsroom')
        assert '2026-12-13' in t.inner_text('dialog')
        shot('desk9')
        for n,(week,removed) in enumerate([('13','ABEF'),('20','ACDF'),('27','ABDF')]):
            pitch=t.locator('dialog .pitch').filter(has_text='우리 역사').first
            assert pitch.is_visible() and '12-'+week in t.inner_text('dialog')
            pitch.tap()
            assert t.locator('.sheet:enabled').count()==6
            if n==1:assert '이황' in t.inner_text('.edit-guide')
            for k in removed: go(k)
            if n==1:assert '3/3' in t.inner_text('.edit-guide')
            go('seal')
            go('compose')
            if n==1:assert '복귀 특종' in t.inner_text('dialog')
            go('issue')
            assert t.locator('#headline').is_visible()
            t.fill('#headline','제목 <b>편집장</b> '+week)
            t.fill('#editor-note','원고 두 장의 이름을 직접 대조했다.')
            go('issue')
            assert '제목 <b>편집장</b>' in t.inner_text('.frontpage h3')
            assert not t.locator('.frontpage h3 b').count()
            assert '제목' not in t.url
            if n==1:
                assert '복귀 특종' in t.inner_text('.frontpage') and '최고 기록' in t.inner_text('.frontpage')
                assert '이황' in t.inner_text('.recovered')
            if n==0:
                assert '창간' in t.inner_text('.stamps') and '복귀 특종' not in t.inner_text('.frontpage')
                shot('issue9')
                assert '이황' in t.inner_text('.followup')
                if blocked:
                    assert '이 창' in t.inner_text('dialog')
                    break
                t.reload()
                assert '제2호' in act('newsroom').inner_text()
                go('newsroom')
                assert '12-20' in t.inner_text('dialog') and '이황' in t.inner_text('.followup')
                shot('follow9')
            else:go('newsroom')
        if not blocked:
            assert '다음 호' in t.inner_text('dialog') and not t.locator('dialog .pitch').count()
            assert '4/4' in t.inner_text('.collection')
            assert t.locator('.back-issue').count()==3
            t.locator('.back-issue').last.tap()
            assert '편집장</b> 13' in t.inner_text('.frontpage h3')
        assert not errors
        print(width,'ok',flush=True)
        t.close()
    browser.close()
