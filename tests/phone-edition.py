"""첫 화면에서 시작하는 세 동선과 손가락으로 인쇄할 때의 가림을 검사한다."""
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome')
    for w,h in [(320,640),(360,740),(390,844),(430,932),(667,375)]:
        t=browser.new_page(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,
                           offline=True,reduced_motion='reduce')
        errors=[]
        t.on('pageerror',lambda e:errors.append(str(e)))
        t.set_default_timeout(4000)
        t.goto(Path('기자의 인생.html').resolve().as_uri())
        def button(key):return t.locator(f'#career [data-job="{key}"]').first
        def tap(key):
            button(key).tap()
            assert not errors,errors
            assert t.evaluate('document.documentElement.scrollWidth<=innerWidth'),(key,w)
        assert t.locator('.lure').evaluate('e=>e.offsetHeight<1.5*parseFloat(getComputedStyle(e).lineHeight)'),w
        assert button('lead').is_visible() and '비교' in button('lead').inner_text()
        tap('lookup')
        assert t.locator('#ask-name:focus').count()
        t.fill('#ask-name','찰스 다윈')
        t.press('#ask-name','Enter')
        assert t.locator('.steadier a[href*="genrank.com/ko-kr/q/"]').count()
        tap('watch-0')
        assert t.locator('.notebook a[href*="genrank.com/ko-kr/q/"]').count()
        assert '2026-12-27' in t.inner_text('.notebook')
        tap('lead')
        for key in ('x-B','x-C'):
            tap(key)
            assert t.locator('.choice-scroll').evaluate("""e=>{
                const tray=document.querySelector('.extra .rack').getBoundingClientRect()
                return e.getBoundingClientRect().bottom<=tray.top+1 && tray.bottom<=innerHeight+1
            }"""),(key,w)
        tap('extra-print')
        assert '3명' in t.inner_text('.byline') and '0명' in t.inner_text('.other-edition')
        assert button('extra-dare').bounding_box()['y']<t.locator('.week-pick').bounding_box()['y']
        assert t.locator('.press-fact a[href*="genrank.com/ko-kr/q/"]').count()>=4
        t.close()
    browser.close()
print('phone editions OK')
