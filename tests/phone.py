"""휴대폰에서 잰 값. 옆으로 넘치지 않는지, 누르는 것이 손가락 크기인지, 글자가 너무 작지 않은지 본 게임의 여덟 화면에서 잰다."""
from pathlib import Path
from playwright.sync_api import sync_playwright

# 글줄 속 출처 링크(inline)는 단추가 아니므로 크기를 따로 재지 않는다.
MEASURE="""()=>{const seen=e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&e.checkVisibility({contentVisibilityAuto:true,opacityProperty:true,visibilityProperty:true})};
 const tap=[...document.querySelectorAll('button,a[href],input,summary,select,textarea')].filter(e=>seen(e)&&getComputedStyle(e).display!=='inline').map(e=>{const r=e.getBoundingClientRect();return {what:e.dataset.job||e.className||e.tagName,w:Math.round(r.width),h:Math.round(r.height)}});
 const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),font=[];while(w.nextNode()){const e=w.currentNode.parentElement;if(w.currentNode.data.trim()&&!e.closest('script,style,noscript,template,svg')&&seen(e))font.push([Math.round(parseFloat(getComputedStyle(e).fontSize)*10)/10,w.currentNode.data.trim().slice(0,20)])}
 return {over:document.documentElement.scrollWidth-innerWidth,tap,font:font.sort((a,b)=>a[0]-b[0])}}"""

with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome');url=Path('기자의 인생.html').resolve().as_uri()
    for width,height in ((320,640),(360,740),(390,844),(1280,800)):
        t=browser.new_page(viewport={'width':width,'height':height},offline=True,reduced_motion='reduce',has_touch=width<700);t.set_default_timeout(6000);errors=[]
        t.on('pageerror',lambda e:errors.append(str(e)));low=[999,999,99]
        go=lambda k:t.locator(f'#career [data-job="{k}"]:visible').first.click()
        def check(name):
            t.wait_for_timeout(150);t.evaluate("document.querySelectorAll('#career details').forEach(d=>d.open=true)");m=t.evaluate(MEASURE)
            # 320×640의 책상만 돈 칸과 원고 자리를 낮춰 인쇄대까지 한 화면에 담는다
            floor=34 if height<700 and '책상' in name else 44;small=[x for x in m['tap'] if x['h']<floor or x['w']<44]
            assert m['over']<=0 and not small and m['font'][0][0]>=(12 if width<=360 else 13) and not errors,(width,name,m['over'],small[:4],m['font'][:2],errors[:1])
            low[0]=min(low[0],*(x['h'] for x in m['tap']));low[1]=min(low[1],*(x['w'] for x in m['tap']));low[2]=min(low[2],m['font'][0][0])
        t.goto(url)
        # 첫 화면에서 아래로 내리지 않고 안내를 읽고 문지를 수 있다
        for target in ('.rub-hint','.rub-gap'):
            box=t.locator(target).first.bounding_box();assert box['y']+box['height']<=height,(width,target,box)
        check('첫 화면');t.locator('.rub-gap').first.click();box=t.locator('.cover-call .gold').bounding_box();assert box['y']+box['height']<=height,(width,box);check('이름을 찾은 첫 화면');t.fill('#ask-name','정주영');t.keyboard.press('Enter');check('이름 특보')
        t.goto(url);go('phone');check('전화');go('answer');check('책상');go('B');go('E');check('두 장을 고른 책상');go('print');t.wait_for_timeout(350);check('인쇄 결과')
        t.evaluate("s=>localStorage.setItem('press:reporter:1',s)",Path('tests/life.json').read_text('utf-8'));t.goto(url);t.reload();go('phone');t.locator('.farewell').wait_for();check('은퇴')
        print(f'{width}px: 넘침 0, 누르는 것 최소 {low[1]}×{low[0]}px, 글자 최소 {low[2]}px passed',flush=True);t.close()
    browser.close()
