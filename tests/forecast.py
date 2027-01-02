"""오프라인 첫 화면과 호외에서 예상이 이어지고 실제 지난주 자료로 판정되는지 확인한다."""
from pathlib import Path
from playwright.sync_api import sync_playwright

slot='press:forecast:1'
last={'week':'2026-12-20','slug':'influential-figures-human-history-ko','item':'찰스-다윈','guess':'안 나온다'}
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome')
    for width,height in [(320,640),(390,844),(1280,800)]:
        t=browser.new_page(viewport={'width':width,'height':height},offline=True,reduced_motion='reduce')
        t.set_default_timeout(5000)
        errors=[]
        t.on('pageerror',lambda e:errors.append(str(e)))
        t.goto(Path('기자의 인생.html').resolve().as_uri())
        panel=t.locator('#career .week-pick')
        def button(key):
            return t.locator(f'#career [data-job="{key}"]:visible').first
        def check(*terms):
            text=panel.inner_text()
            assert all(term in text for term in terms),text
            assert t.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,text)
            assert panel.evaluate(r"""root=>{
              const nodes=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
              for(let n;n=nodes.nextNode();)for(const m of n.data.matchAll(/\d{4}-\d{2}-\d{2}/g)){
                const r=document.createRange()
                r.setStart(n,m.index);r.setEnd(n,m.index+10)
                if(r.getClientRects().length>1)return false
              }
              return true
            }"""),(width,text)
            assert not errors,errors

        check('다음 주 예상','GenRank.com')
        button('forecast-yes').press('Enter')
        check('저장했어요','판정 대기')
        assert panel.evaluate('e=>e.contains(document.activeElement)')
        t.reload()
        check('판정 대기','나온다')
        for key in ('extra','x-A','x-B','extra-print'):button(key).click()
        check('판정 대기')
        button('forecast-delete').click()
        check('지웠어요','다음 주 예상')
        assert not t.evaluate('(key)=>localStorage.getItem(key)',slot)
        button('forecast-no').click()
        t.reload()
        check('안 나온다','판정 대기')
        t.evaluate('([key,value])=>localStorage.setItem(key,JSON.stringify(value))',[slot,last])
        t.reload()
        check('찰스 다윈','맞혔다','0곳','2026-12-27','다음 주 예상')
        t.evaluate("()=>{Storage.prototype.setItem=()=>{throw Error('blocked')}}")
        button('forecast-yes').click()
        check('저장하지 못','찰스 다윈')
        t.close()
    browser.close()
print('forecast OK')
