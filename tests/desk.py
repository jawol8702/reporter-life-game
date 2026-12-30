"""모바일 조판: 두 장을 고른 뒤 가려지는 칸 없이 선택 전후를 비교하고 인쇄할 수 있는지 확인한다."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
out=Path('work/check')
out.mkdir(exist_ok=True,parents=True)
SEED="""n=>{const run=careerRun(BOARDS).slice(0,9)
  localStorage.setItem('press:reporter:1',JSON.stringify({keys:run.map(b=>b.week+'/'+b.slug+'/'+b.revision),
    editions:Array(n).fill(['CD','honest','',false,'',{evening:'',follow:false}]),heart:-1,choices:Array(Math.floor(n/3)).fill('base'),evening:''}))}"""
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome')
    for width,height in ((390,844),(320,640)):
        for issue in (1,4,10):
            t=browser.new_page(viewport={'width':width,'height':height},offline=True,reduced_motion='reduce',has_touch=True)
            t.set_default_timeout(3000)
            errors=[]
            t.on('pageerror',lambda e:errors.append(str(e)))
            t.goto(Path('outputs/Last-Two-Pages.html').resolve().as_uri())
            if issue>1:
                t.evaluate(SEED,issue-1)
                t.reload()
            where=(width,issue)
            def btn(k):return t.locator(f'#career [data-job="{k}"]').first
            def box(s):
                b=t.locator('#career '+s).first.bounding_box()
                return b['y'],b['y']+b['height']
            def numbers():
                s=t.inner_text('.forecast .cash-row')
                return [int(re.search(k,s).group(1)) for k in (r'순수입\s*([+-]?\d+)만',r'신뢰\s*(\d+)',r'영향력\s*(\d+)')]
            def in_view(step):
                top=box('.folio-top')[1]
                assert box('.chase')[0]>=top,(where,step,'머리줄이 고른 두 장을 가림',box('.chase'),top)
                for s in ('.forecast','.lever'):
                    a,b=box(s)
                    assert top<=a and b<=height+1,(where,step,s,'화면 밖',a,b)
                assert box('.toolshelf')[1]<=box('.rack')[0]+1,(where,step,'장부가 기사 방식을 가림',box('.toolshelf'),box('.rack'))
                assert t.evaluate("document.documentElement.scrollWidth<=innerWidth"),(where,step,'가로 넘침')
            btn('phone').click()
            btn('answer').click()
            btn('C').click();btn('D').click()
            t.wait_for_timeout(50)
            in_view('두 장')
            assert not t.locator('.since').count(),(where,'비교할 직전 선택이 없음')
            before=numbers()
            btn('type').click()
            in_view('제목 변경')
            assert t.locator('.since').is_visible()
            change=[int(x) for x in re.findall(r'[+-]?\d+',t.inner_text('.since'))]
            assert change==[b-a for a,b in zip(before,numbers())],(where,before,numbers(),change)
            t.screenshot(path=out/f'desk-{issue}-{width}.png')
            # 원고를 바꾸면 얻고 잃은 이름을 지면에서 구별한다.
            btn('to-copy').click();btn('B').click()
            t.wait_for_timeout(50)
            in_view('원고 교체')
            names=t.inner_text('.since-names')
            assert ('얻음' in names)==(issue!=4) and '잃음' in names,(where,names)
            t.screenshot(path=out/f'desk-swap-{issue}-{width}.png')
            # 세부 계산은 접혀 있고, 펼치면 다른 선택을 해도 유지된다.
            assert not t.locator('.tie-row').is_visible()
            t.locator('.ledger-more summary').click()
            assert t.locator('.tie-row').is_visible()
            btn('honest').click()
            assert t.locator('.tie-row').is_visible(),where
            btn('print').click()
            assert t.locator('.newsstand').is_visible() and not errors,(where,errors)
            print(width,f'제{issue}호 passed',flush=True)
            t.close()
    browser.close()
