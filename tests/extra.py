"""이번 주 호외, 이름 넣기, 도전장, 그림 저장, 출처 복사를 실제 화면에서 확인한다. 첫 화면의 신문은 front.py가 본다."""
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
            t.clock.set_fixed_time('2027-01-01T12:00:00+09:00')
            t.goto(Path('기자의 인생.html').resolve().as_uri())
            go('extra');assert t.locator('.extra .wire').count()==6 and t.locator('[data-job="extra-print"]').is_disabled()
            go('x-C');assert t.locator('.extra .fresh').count()==5 and t.locator('.extra .dim').count()
            go('x-E');kept=t.inner_text('.extra .folk b');go('extra-print');assert kept in t.inner_text('.extra.done .folk b')
            assert not t.locator('.extra .byline').count(),'다음 주를 재지 않은 최신 호외'
            with t.expect_download() as d:go('extra-save')
            assert d.value.suggested_filename.endswith('.png') and Path(d.value.path()).stat().st_size>20000
            go('extra-cite');text=t.evaluate('navigator.clipboard.readText()');assert '출처: GenRank.com https://www.genrank.com/ko-kr/q/' in text and '빠진 이름' in text,text
            assert not t.evaluate("localStorage.getItem('press:reporter:1')"),'호외는 인생 기록을 만들지 않는다'
            go('phone');assert t.locator('.call-scene').count(),'호외 뒤에 바로 본게임으로 이어진다'
            assert t.evaluate("document.documentElement.scrollWidth<=innerWidth") and not errors,errors
            # 첫 화면 안에서 이름을 넣어 바로 확인한다
            go('exit') if t.locator('[data-job="exit"]:visible').count() else None
            for name in ['이호왕','임지순']:
                t.fill('#ask-name',name);t.keyboard.press('Enter')
                assert '두 곳' in t.inner_text('.special') and '10번 중 2번' in t.inner_text('.special'),t.inner_text('.special')
            t.fill('#ask-name','백남준');t.keyboard.press('Enter')
            assert t.inner_text('.special .stamp')=='첫 측정' and not t.locator('.steadier').count()
            t.fill('#ask-name','정주영');t.keyboard.press('Enter')
            assert t.locator('.found li').all_inner_texts()[1].endswith('0곳') and '어느 AI도 말하지 않았' in t.inner_text('.found') and t.locator('.found ol .lamps .on').count()==1
            assert t.inner_text('.special h3').replace('\n',' ')=='‘정주영’, 2주째 어디에도 없다' and '출처: GenRank.com' in t.inner_text('.special')
            with t.expect_download() as d:go('sheet-0')
            assert '정주영' in d.value.suggested_filename and Path(d.value.path()).stat().st_size>20000
            # 이 이름이 걸린 마감: 싣거나 놓친다
            go('play-0');assert '정주영' in t.inner_text('.extra h2') and t.locator('.extra .want').count()==1
            go('x-F');go('x-B');go('extra-print');assert '실었다' in t.inner_text('.extra.done');go('extra-again');go('x-A');go('x-B');go('extra-print');assert '놓쳤다' in t.inner_text('.extra.done');go('exit')
            # 결과에서 바로 이어지는 일: 발표 문장, 꾸준한 이름, 취재수첩
            go('line-0');text=t.evaluate('navigator.clipboard.readText()');assert '12월 13일 1곳, 12월 20일 0곳, 12월 27일 0곳이다. (출처: GenRank.com' in text,text
            assert t.locator('.steadier button').count()==2 and t.locator('.steadier').bounding_box()['height']<190;go('watch-0');assert t.locator('.kept').count()
            go('try-세종대왕');assert '꾸준한 이름' in t.inner_text('.found') and not t.locator('.steadier').count()
            assert '정주영' in t.inner_text('.notebook') and '다음 측정은 1월 3일' in t.inner_text('.notebook')
            t.evaluate("()=>{const w=JSON.parse(localStorage.getItem('press:watch'));w.push({item:'김구',slug:'historical-best-general',name:'김구',week:'2026-12-20',by:4});localStorage.setItem('press:watch',JSON.stringify(w))}")
            t.reload();assert '4곳에서 1곳으로' in t.inner_text('.notebook'),'새 측정 주가 들어오면 달라진 수를 보여 준다'
            go('unwatch-1');assert '김구' not in t.inner_text('.notebook')
            t.fill('#ask-name','<b>홍길동');t.keyboard.press('Enter');assert '없는 이름' in t.inner_text('.found') and '<b>홍길동' in t.inner_text('.found') and t.locator('.found a[href*="genrank.com"]').count()==1
            t.evaluate("navigator.clipboard.writeText=()=>Promise.reject();document.execCommand=()=>false")
            go('try-세종대왕');go('line-0');t.wait_for_timeout(60);assert '복사가 막혀' in t.inner_text('.said')
            assert t.evaluate("document.documentElement.scrollWidth<=innerWidth")
            t.clock.set_fixed_time('2027-01-04T12:00:00+09:00');t.reload()
            assert '다음 측정은 1월 3일' not in t.inner_text('.notebook') and '다음 신문은 1월 3일' not in t.inner_text('.rub-paper')
            t.locator('.rub-gap').nth(3).click();t.locator('.cover-call .gold').click()
            go('x-A');go('x-C');go('extra-print')
            summary=t.inner_text('.extra .byline')
            assert '12월 27일' in summary and '5명 중 내 호외에 남은 3명' in summary and '찰스 다윈' in summary and '나폴레옹' not in summary,summary
            go('extra-cite');text=t.evaluate('navigator.clipboard.readText()')
            assert summary in text.replace('\r\n','\n') and '2026-12-20' in text and 'GenRank.com' in text,text
            with t.expect_download() as d:go('extra-save')
            assert Path(d.value.path()).stat().st_size>20000
            # 배포 주소에서는 도전장이 같은 원고와 친구의 결과를 연다
            for _ in range(20):
                try:t.goto(f'http://127.0.0.1:{PORT}/?extra=2026-12-27~science-best-general&p=BD');break
                except Exception:time.sleep(.2)
            t.locator('.extra h2').wait_for();assert '친구는 8명' in t.inner_text('.extra h2')
            go('x-D');go('x-E');go('extra-print');assert '내가 이겼다' in t.inner_text('.duel')
            go('extra-dare');link=t.evaluate('navigator.clipboard.readText()').split()[-1];assert link.endswith('&p=DE'),link
            t.goto(link);t.locator('.extra h2').wait_for();assert '친구는 10명' in t.inner_text('.extra h2')
            t.goto(f'http://127.0.0.1:{PORT}/?name=찰스 다윈')
            src=t.locator('.special .comparison-source')
            assert '2026-12-13' in src.inner_text() and '2026-12-27' in src.inner_text()
            assert src.locator('a[href="/life/#comparison"]').count()==1
            src.locator('summary').click()
            assert src.locator('a[href^="https://www.genrank.com/ko-kr/q/"]:visible').count()==3
            assert t.evaluate("document.documentElement.scrollWidth<=innerWidth")
            # 이름, 질문, 분야마다 따로 열리는 주소가 첫 화면에서 이어진다
            t.goto(f'http://127.0.0.1:{PORT}/?name=정주영');assert '흔들리는 이름' in t.inner_text('.found')
            t.goto(f'http://127.0.0.1:{PORT}/');links=t.locator('.shelves a').evaluate_all('a=>a.map(x=>x.href)');assert len(links)>70 and sum('/e/' in x for x in links)==69,len(links)
            t.goto(next(x for x in links if '/q/historical' in x));assert '위인' in t.inner_text('h1')
            t.goto(f'http://127.0.0.1:{PORT}/e/정주영/');assert '2주째 어디에도 없다' in t.inner_text('h1') and '여섯 곳 중 0곳' in t.inner_text('main') and '12월 20일 0곳' in t.locator('meta[name=description]').get_attribute('content')
            t.goto(f'http://127.0.0.1:{PORT}/?extra=2020-01-01~none&p=BD');t.locator('.notice').wait_for();assert '찾지 못했' in t.inner_text('.notice')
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
        # 일부러 고장 내고, 사람이 보는 안내를 확인한다
        def broken(expect,body=None,clock=None,after=None):
            c=browser.new_context(viewport={'width':390,'height':844});t=c.new_page();t.set_default_timeout(6000)
            if body is not None:t.route('**/boards.js',lambda r:r.fulfill(body=body,content_type='text/javascript'))
            if clock:
                t.clock.set_fixed_time(clock)
                t.route('**/weekly.yml/badge.svg*',lambda r:r.abort())
            t.goto(f'http://127.0.0.1:{PORT}/')
            if clock:
                assert '실패' in t.inner_text('.notice')
                assert t.locator('.notice a[href$="/actions/workflows/weekly.yml"]').count()==1
            if after:t.locator('.life-cover').wait_for();t.evaluate(after)
            t.get_by_text(expect).first.wait_for(timeout=3000);c.close()
        broken('측정 기록이 비어 있거나 깨져',body='globalThis.BOARDS=[];globalThis.FEED_STATUS="";globalThis.SITE_BASE="";')
        broken('측정 기록이 비어 있거나 깨져',body='<html>502</html>')
        broken('더 새로운 주가 있을 수',clock='2027-03-31T09:00:00')
        broken('화면을 그리다 멈췄어요',after="setTimeout(()=>{throw new Error('시험')})")
        print('고장 안내 passed')
        # 움직임을 켠 채로 넣으면 윤전기가 돈 뒤 1면이 나온다
        t=browser.new_page(viewport={'width':390,'height':844});t.set_default_timeout(6000);t.goto(f'http://127.0.0.1:{PORT}/');t.fill('#ask-name','공자');t.keyboard.press('Enter');t.locator('.printing-now').wait_for();t.locator('.special').wait_for();assert '6곳에서 2곳으로 줄었다' in t.inner_text('.special h3');print('특보 인쇄 passed')
        browser.close()
finally:server.kill()
