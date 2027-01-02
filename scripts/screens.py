"""README에 싣는 휴대폰 화면을 다시 찍는다. 먼저 npm run build를 실행한다."""
import io,subprocess,sys,time
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
out=Path('docs/screens');server=subprocess.Popen([sys.executable,'-m','http.server','8094','--bind','127.0.0.1','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
try:
    with sync_playwright() as p:
        b=p.chromium.launch(channel='chrome');t=b.new_page(viewport={'width':390,'height':844},reduced_motion='reduce');t.set_default_timeout(8000)
        go=lambda k:t.locator(f'#career [data-job="{k}"]:visible').first.evaluate('e=>{e.click();document.activeElement?.blur()}');shot=lambda n:(t.wait_for_timeout(250),t.screenshot(path=out/f'{n}.png'))
        t.goto('http://127.0.0.1:8094/');shot('cover')
        go('lead');go('x-B');go('x-C');go('extra-print');shot('editions')
        go('exit');go('weekly');shot('forecast')
        t.reload();t.locator('.rub-gap').nth(3).click();t.evaluate('document.activeElement.blur()');shot('found')
        t.locator('.cover-call .gold').click();go('x-A');go('x-C');go('extra-print');shot('extra')
        t.reload();go('phone');go('answer');t.evaluate("document.querySelector('.wire-stack').scrollIntoView({block:'center'})");go('B');shot('desk')
        # 열여덟 호를 마친 저장본(tests/life.json)으로 은퇴 화면을 연다
        t.evaluate("s=>localStorage.setItem('press:reporter:1',s)",Path('tests/life.json').read_text('utf-8'));t.goto('http://127.0.0.1:8094/');go('phone');t.locator('.farewell').wait_for();t.evaluate('scrollTo(0,0)');shot('end')
        # 넓은 화면 한 장과, 빈자리를 문지르는 움직임
        w=b.new_page(viewport={'width':1280,'height':720},reduced_motion='reduce');w.goto('http://127.0.0.1:8094/');w.locator('.rub-gap').nth(3).click();w.evaluate('document.activeElement.blur()');w.wait_for_timeout(300);w.screenshot(path=out/'wide.png')
        m=b.new_page(viewport={'width':390,'height':844});m.goto('http://127.0.0.1:8094/');m.wait_for_timeout(1500);frames=[]
        def frame(ms):frames.append((Image.open(io.BytesIO(m.screenshot())).convert('RGB').resize((312,675),Image.LANCZOS),ms))
        frame(900);g=m.locator('.rub-gap').nth(3).bounding_box();m.mouse.move(g['x']+4,g['y']+8);m.mouse.down()
        for i in range(33):
            m.mouse.move(g['x']+4+(g['width']-8)*abs((i/11)%2-1 if (i//11)%2 else (i/11)%1),g['y']+8+i*.9)
            if i%2==0:frame(70)
        m.mouse.up();m.wait_for_timeout(120);frame(110);m.wait_for_timeout(500);frame(2200)
        frames[0][0].save(out/'rub.webp',save_all=True,append_images=[f for f,_ in frames[1:]],duration=[d for _,d in frames],loop=0,quality=72,method=6);b.close()
finally:server.kill()
