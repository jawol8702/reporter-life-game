"""표지의 사라진 이름, 이번 주 호외, 도전장, 그림 저장, 출처 복사를 실제 화면에서 확인한다."""
import subprocess,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright

PORT=8096
server=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'--bind','127.0.0.1','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome')
        for width,height in ((390,844),(320,640),(1280,800)):
            c=browser.new_context(viewport={'width':width,'height':height},reduced_motion='reduce',accept_downloads=True,permissions=['clipboard-read','clipboard-write'])
            t=c.new_page();t.set_default_timeout(6000);errors=[];t.on('pageerror',lambda e:errors.append(str(e)))
            go=lambda k:t.locator(f'#career [data-job="{k}"]:visible').first.click()
            t.goto(Path('기자의 인생.html').resolve().as_uri())
            # 원본 측정값 그대로: 13명 → 5명 사라짐 → 3명 돌아옴
            assert '13명' in t.inner_text('.vanish h2') and t.locator('.roll a.tile').count()==13 and not t.locator('.roll .lost').count()
            go('week');assert '한 곳만 부르던' in t.inner_text('.vanish .ask') and '5명' in t.inner_text('.vanish h2') and t.locator('.roll .lost').count()==5 and '2026-12-20' in t.inner_text('.vanish .citeline')
            go('week');assert '3명이 돌아오고' in t.inner_text('.vanish h2') and t.locator('.roll .came').count()==3
            assert all('genrank.com/ko-kr/e/' in h for h in t.locator('.roll a').evaluate_all('a=>a.map(x=>x.href)'))
            assert '출처: GenRank.com' in t.inner_text('.vanish')
            go('extra');assert t.locator('.extra .wire').count()==6 and t.locator('[data-job="extra-print"]').is_disabled()
            go('x-C');assert t.locator('.extra .fresh').count()==5 and t.locator('.extra .dim').count()
            go('x-E');kept=t.inner_text('.extra .folk b');go('extra-print');assert kept in t.inner_text('.extra.done .folk b')
            with t.expect_download() as d:go('extra-save')
            assert d.value.suggested_filename.endswith('.png') and Path(d.value.path()).stat().st_size>20000
            go('extra-cite');text=t.evaluate('navigator.clipboard.readText()');assert '출처: GenRank.com https://www.genrank.com/ko-kr/q/' in text and '빠진 이름' in text,text
            assert not t.evaluate("localStorage.getItem('press:reporter:1')"),'호외는 인생 기록을 만들지 않는다'
            go('phone');assert t.locator('.call-scene').count(),'호외 뒤에 바로 본게임으로 이어진다'
            assert t.evaluate("document.documentElement.scrollWidth<=innerWidth") and not errors,errors
            # 배포 주소에서는 도전장이 같은 원고와 친구의 결과를 연다
            for _ in range(20):
                try:t.goto(f'http://127.0.0.1:{PORT}/?extra=2026-12-27~science-best-general&p=BD');break
                except Exception:time.sleep(.2)
            t.locator('.extra h2').wait_for();assert '친구는 8명' in t.inner_text('.extra h2')
            go('x-D');go('x-E');go('extra-print');assert '내가 이겼다' in t.inner_text('.duel')
            go('extra-dare');link=t.evaluate('navigator.clipboard.readText()').split()[-1];assert link.endswith('&p=DE'),link
            t.goto(link);t.locator('.extra h2').wait_for();assert '친구는 10명' in t.inner_text('.extra h2')
            for bad in ('?extra=none&p=BD','?extra=%3Cscript%3E','?p=ZZ'):
                t.goto(f'http://127.0.0.1:{PORT}/'+bad);t.locator('.life-cover').wait_for();assert not t.locator('dialog[open]').count(),bad
            # 본게임에서도 낸 신문을 저장하고 같은 원고로 도전한다
            go('phone');go('answer');go('B');go('D');go('print');t.locator('.newsstand').wait_for()
            if width<=700:t.locator('.unfold summary').click()
            with t.expect_download() as d:go('page-save')
            assert '제1호' in d.value.suggested_filename
            go('page-dare');assert '&p=BD' in t.evaluate('navigator.clipboard.readText()') and not errors,errors
            assert t.locator('.cut-names a.tile').count()==9
            print(width,'사라진 이름과 호외 passed',flush=True);c.close()
        browser.close()
finally:server.kill()
