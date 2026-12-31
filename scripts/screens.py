"""README에 싣는 휴대폰 화면을 다시 찍는다. 먼저 npm run build를 실행한다."""
import subprocess,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('docs/screens');server=subprocess.Popen([sys.executable,'-m','http.server','8094','--bind','127.0.0.1','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
try:
    with sync_playwright() as p:
        b=p.chromium.launch(channel='chrome');t=b.new_page(viewport={'width':390,'height':844},reduced_motion='reduce');t.set_default_timeout(8000)
        go=lambda k:t.locator(f'#career [data-job="{k}"]:visible').first.evaluate('e=>{e.click();document.activeElement?.blur()}');shot=lambda n:(t.wait_for_timeout(250),t.screenshot(path=out/f'{n}.png'))
        t.goto('http://127.0.0.1:8094/');shot('cover');go('try-정주영');t.evaluate('document.activeElement.blur()');shot('name')
        go('phone');go('answer');t.evaluate("document.querySelector('.wire-stack').scrollIntoView({block:'center'})");go('B');shot('desk')
        # 열여덟 호를 마친 저장본(tests/life.json)으로 은퇴 화면을 연다
        t.evaluate("s=>localStorage.setItem('press:reporter:1',s)",Path('tests/life.json').read_text('utf-8'));t.goto('http://127.0.0.1:8094/');go('phone');t.locator('.farewell').wait_for();t.evaluate('scrollTo(0,0)');shot('end');b.close()
finally:server.kill()
