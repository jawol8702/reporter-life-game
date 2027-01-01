"""지난 호를 혼자 또는 친구와 인쇄하고 두 신문에 남은 이름을 비교한다."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

SCIENCE='2026-12-20~science-best-general'
HISTORY='2026-12-20~influential-figures-human-history-ko'
NAMES=['찰스 다윈','카를 마르크스','에이브러햄 링컨']
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome')
    errors=[]
    def page(width,height,offline):
        t=browser.new_page(viewport={'width':width,'height':height},offline=offline,
                           reduced_motion='reduce' if offline else 'no-preference')
        t.set_default_timeout(5000)
        t.on('pageerror',lambda e:errors.append(str(e)))
        t.clock.set_fixed_time('2027-01-01T12:00:00+09:00')
        return t
    def btn(key):return t.locator(f'#career [data-job="{key}"]:visible').first
    def go(key):
        btn(key).click()
        assert not errors,errors
        assert t.evaluate('document.documentElement.scrollWidth<=innerWidth'),key
    def past(board):
        t.locator('details.past-editions summary').click()
        go('past-'+board)
        assert t.locator('.extra .wire').count()==6 and btn('extra-print').is_disabled()
        assert not t.locator('.prediction,.byline,.other-edition').count()
    def comparison(label):
        assert '인류 역사상 가장 영향력 있는 인물은 누구인가?' in t.inner_text('.extra.done')
        mine=t.inner_text('.extra .byline')
        other=t.inner_text('.extra .other-edition')
        assert '5명 중 내 호외에 남은 3명' in mine and all(n in mine for n in NAMES),mine
        assert label in other and 'BF' in other and '0명' in other,other
        assert t.locator('.extra.done h2:focus').count()

    t=page(320,640,True)
    t.goto(Path('기자의 인생.html').resolve().as_uri())
    measured=t.evaluate("""()=>{const weeks=BOARDS.filter(b=>b.revision.startsWith('api-'))
      return [...new Set(weeks.filter(b=>weeks.some(n=>n.slug===b.slug && Date.parse(n.week)-Date.parse(b.week)===604800000)).map(b=>'past-'+b.week+'~'+b.slug))].sort()}""")
    assert t.locator('details.past-editions button').evaluate_all("els=>els.map(b=>b.dataset.job).sort()")==measured
    go('phone');go('answer');go('C');go('D');go('exit')
    t.locator('.rub-gap').nth(3).press('Enter');go('keep-gone')
    saved=lambda:t.evaluate("[localStorage.getItem('press:reporter:1'),localStorage.getItem('press:watch')]")
    before=saved();assert all(before)
    t.locator('.cover-call .gold').click()
    assert t.locator('.extra .want').count() and not t.locator('.extra .tip').count(),'이미 결과를 본 이름'
    go('exit');go('extra')
    assert not t.locator('.extra .tip').count(),'다음 주 자료가 없는 최신 호'
    go('exit')
    past(SCIENCE)
    tip=t.inner_text('.extra .tip')
    assert '석상일' in tip and 'Gemini' in tip and '여섯 곳' in tip and '구글 AI 개요' not in tip,tip
    go('guess-no');assert btn('guess-no').get_attribute('aria-pressed')=='true'
    go('guess-yes');go('x-B');go('x-C')
    assert btn('guess-yes').get_attribute('aria-pressed')=='true' and btn('guess-no').get_attribute('aria-pressed')=='false'
    assert not t.locator('.prediction,.byline,.other-edition,.flying-paper').count()
    go('extra-print');assert not t.locator('.printing-now').count()
    result=t.inner_text('.prediction')
    assert all(s in result for s in ['석상일','Gemini','구글 AI 개요','12월 20일','12월 27일','맞혔다']),result
    go('extra-again')
    assert not t.locator('.extra [aria-pressed=true],.prediction').count() and btn('extra-print').is_disabled()
    go('guess-no');go('x-B');go('x-C');go('extra-print')
    assert '빗나갔다' in t.inner_text('.prediction') and '구글 AI 개요' in t.inner_text('.prediction')
    go('extra-again');go('guess-yes');go('guess-yes')
    assert btn('guess-yes').get_attribute('aria-pressed')=='false'
    go('exit');past(HISTORY)
    btn('x-A').focus()
    for letter in 'ABCDEF':
        if letter!='A':t.keyboard.press('Tab')
        if letter in 'BC':t.keyboard.press('Enter')
        assert btn('x-'+letter).evaluate("""e=>{const b=e.getBoundingClientRect()
          return document.activeElement===e && b.top>=0 && b.bottom<=document.querySelector('.extra .rack').getBoundingClientRect().top}"""),letter
    btn('extra-print').press('Space')
    assert not t.locator('.prediction,.duel,.printing-now').count()
    comparison('다른 선택')
    assert saved()==before,'호외를 찍어도 본편과 취재수첩은 그대로다'
    t.close()

    with ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist')) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        base=f'http://127.0.0.1:{server.server_port}/?extra={HISTORY}&p='
        t=page(390,844,False)
        t.add_init_script("""navigator.clipboard.writeText=async text=>{window.copied=text}
          window.printed=[]
          const draw=CanvasRenderingContext2D.prototype.fillText
          CanvasRenderingContext2D.prototype.fillText=function(text,...args){
            if(this.canvas.width===1080 && this.canvas.height===1350)printed.push(text)
            draw.call(this,text,...args)
          }""")
        t.goto(base+'BF')
        go('guess-no');go('x-B');go('x-C');go('extra-print')
        t.locator('.printing-now').wait_for()
        t.keyboard.press('Enter');assert t.locator('.printing-now').count()==1
        t.wait_for_timeout(400);t.keyboard.press('Escape')
        t.locator('.extra.done').wait_for(timeout=1000)
        duel=t.inner_text('.duel')
        assert '비겼다' in duel and duel.count('12명')==2,duel
        comparison('친구 BF')
        assert '맞혔다' in t.inner_text('.prediction')
        go('extra-cite');text=t.evaluate('window.copied')
        facts=NAMES+['BC 12명','친구 BF 12명','남은 3명','친구 BF에 남은 0명','맞혔다','Claude','GenRank.com']
        assert all(s in text for s in facts),text
        with t.expect_download() as shot:
            go('extra-save')
            t.wait_for_function("document.querySelector('.said').innerText.includes('저장')")
        assert Path(shot.value.path()).stat().st_size>20000
        printed=t.evaluate("printed.join(' ')")
        assert '…' not in printed and all(s in printed for s in facts),printed
        go('extra-dare');link=t.evaluate('window.copied').split()[-1]
        assert link==base+'BC',link
        t.close();server.shutdown()
    browser.close()
    print('지난 호 예상, 키보드, 보관 기록, 두 호외 비교와 도전장 passed')
