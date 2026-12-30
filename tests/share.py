from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from functools import partial
Path('work/check').mkdir(exist_ok=True,parents=True)

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
route='play/2026-12-27/historical-best-general/r1/'
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome')
    errors=[]
    offline=browser.new_context(offline=True)
    tab=offline.new_page()
    tab.on('pageerror',lambda e: errors.append(str(e)))
    req=[]
    tab.on('request',lambda r:req.append(r.url))
    tab.goto(Path('outputs/Last-Two-Pages.html').resolve().as_uri())
    tab.locator('[data-job="classic"]').click()
    boards=tab.evaluate('BOARDS')
    current={(b['week'],b['slug']):i for i,b in enumerate(boards)}
    history=current['2026-12-27','historical-best-general']
    science=current['2026-12-20','science-best-general']
    for action in ('library',f'board-{history}','skip-quiz',*'ABDF','seal'):
        tab.locator('[data-act="'+action+'"]').first.click(timeout=2500)
    assert '13/14' in tab.locator('#score').inner_text().replace(' ','')
    assert tab.url.endswith('/'+boards[history]['revision']+'/')
    assert all(url.startswith('file://') for url in req) and len(req)==1,req
    print('Offline game sealed 13/14 with one file and zero network requests')
    offline.close()
    tab=browser.new_page()
    tab.on('pageerror',lambda e: errors.append(str(e)))
    tab.goto(base)
    tab.locator('[data-job="classic"]').click()
    tab.locator('footer [data-act="share"]').click()
    latest=base+route.replace('r1/',boards[history]['revision']+'/')
    opening=boards[current['2026-12-13','historical-best-general']]
    assert tab.locator('dialog textarea').input_value()==base+'play/2026-12-13/historical-best-general/'+opening['revision']+'/'
    tab.goto(latest)
    tab.locator('.peek>summary').click()
    assert '정약용' in tab.locator('[data-act="challenge"]').inner_text()
    tab.goto(base+route)
    for action in ('skip-quiz',*'ABDF','seal','share'):
        tab.locator('[data-act="'+action+'"]').first.click(timeout=2500)
    url=tab.locator('dialog textarea').input_value()
    assert url==base+route,url
    peer=browser.new_page()
    peer.goto(url)
    peer.locator('[data-act="skip-quiz"]').click()
    assert '14개' in peer.locator('.count').inner_text()
    assert not peer.locator('.sheet.off').count()
    assert peer.locator('[data-act="seal"]').is_disabled()
    peer.locator('[data-act="library"]').click()
    peer.locator(f'[data-act="board-{science}"]').click()
    peer.locator('[data-act="share"]').first.click()
    peer.go_back()
    peer.wait_for_url(url)
    assert boards[history]['title'] in peer.title()
    stale = peer.locator('dialog').is_visible()
    tab.keyboard.press('Escape')
    assert not tab.locator('.week-grid').is_visible()
    tab.locator('.analysis>details>summary').first.click()
    tab.locator('.pairs [data-act="pair-CD"]').focus()
    tab.keyboard.press('Enter')
    focused = tab.evaluate("document.activeElement.matches('.pairs [data-act=pair-CD]') && document.querySelector('.analysis>details').open")
    assert (stale,focused)==(False,True), (stale,focused)
    peer.locator('[data-act="skip-quiz"]').click()
    peer.locator('[data-act="challenge"]').click()
    peer.locator('dialog .primary').click()
    for action in (*'ABDF','seal'):
        peer.locator(f'[data-act="{action}"]').first.click()
    peer.fill('#reason-note','secret student text')
    peer.locator('[data-act="share"]').first.click()
    invite=peer.locator('dialog textarea').input_value()
    assert invite.startswith(url+'?keep=') and invite.split('=')[-1].isdigit()
    tab.goto(invite)
    assert '정약용' in tab.locator('.mission').inner_text()
    assert not tab.locator('.sheet.off').count() and not tab.locator('#reason-note').count()
    tab.route('**/boards.js',lambda route:route.abort())
    tab.reload()
    assert '다시 불러오기' in tab.locator('#loading').inner_text()
    assert tab.locator('#loading').bounding_box()['y']>=0
    assert '기록을 불러오지 못했습니다' in tab.locator('#loading').inner_text()
    assert tab.locator('#app').get_attribute('inert') is not None
    assert tab.locator('.bar').bounding_box()['y']>=tab.locator('#loading').bounding_box()['height']
    tab.screenshot(path='work/check/failure.png')
    tab.wait_for_timeout(4100)
    assert '기록을 불러오지 못했습니다' in tab.locator('#loading').inner_text()
    tab.unroute('**/boards.js')
    tab.locator('#loading a').click()
    tab.locator('.mission').wait_for(timeout=3000)
    assert tab.locator('#app').get_attribute('inert') is None
    assert '정약용' in tab.locator('.mission').inner_text()
    tab.goto(latest)
    tab.locator('[data-act="practice"]').click()
    tab.locator('[data-act="fold-D"]').click()
    def open_practice():
        tab.locator('.practice-share').click()
        value = tab.locator('dialog textarea').input_value()
        tab.keyboard.press('Escape')
        assert value == latest+'?practice=fold-person'
        guest=browser.new_page(viewport={'width':320,'height':568},reduced_motion='reduce')
        guest.set_default_timeout(3000)
        guest.goto(value)
        for _ in range(2):
            guest.locator('.appeal').wait_for()
            assert '1명' in guest.inner_text('.appeal') and '2개' in guest.inner_text('.appeal')
            assert not guest.inner_text('.feedback') and not guest.locator('.outcome').is_visible()
            assert guest.locator('.copyline:visible').count()==3 and not guest.locator('.practice-tip').is_visible()
            guest.reload()
        guest.locator('[data-act=home]').click()
        assert guest.locator('.game-launch').is_visible() and guest.url==latest
        guest.goto(value+'&practice=trio-written')
        assert guest.locator('.game-launch').is_visible() and '연습' in guest.inner_text('dialog h2')
        guest.close()
    open_practice()
    tab.locator('[data-act="fold-E"]').click()
    open_practice()
    tab.locator('.bonus summary').click()
    tab.locator('#tie-names').uncheck()
    names=tab.locator('.trio-names').inner_text()
    tab.locator('[data-act="choose-1"]').click(timeout=2000)
    def proof(page):
        return (page.locator('dialog .proofhead span').inner_text(),
                page.locator('dialog .lineup select').evaluate_all('ss=>ss.map(s=>s.selectedOptions[0].text)'),
                page.locator('dialog .typeset').all_inner_texts(),
                page.locator('dialog .finding').inner_text())
    initial_question = proof(tab)
    tab.locator('.quiz-more summary').click()
    tab.locator('[data-act="three-share"]').click()
    blocked = browser.new_page()
    blocked.goto(tab.locator('dialog textarea').input_value())
    blocked.locator('[data-act="three-no"]').click()
    assert '맞혔' in blocked.locator('#dialog-title').inner_text() and proof(blocked) == initial_question
    blocked.locator('dialog select[data-slot="1"]').select_option(label='이순신', timeout=2500)
    expected = proof(blocked)
    assert '불가능' in initial_question[-1] and '모두 남습니다' in expected[-1]
    blocked.locator('.quiz-more summary').click()
    blocked.locator('[data-act="three-share"]').click()
    problem=blocked.locator('dialog textarea').input_value()
    blocked.close()
    assert problem.startswith(latest+'?three=') and len(problem.split('=')[-1].split(','))==3
    guest = browser.new_page()
    guest.goto(problem)
    assert guest.url == problem and not guest.locator('[data-act^="choose-"]').count()
    assert all(name in guest.locator('.trio-names').inner_text() for name in expected[1])
    guest.locator('[data-act="three-no"]').click()
    assert '다시 보세요' in guest.locator('#dialog-title').inner_text()
    assert proof(guest) == expected
    guest.close()
    tab.goto(problem)
    assert '이순신' in tab.locator('.trio-names').inner_text()
    assert not tab.locator('.finding').count() and not tab.locator('.sheet.off').count()
    tab.locator('[data-act="three-yes"]').click()
    assert '맞혔' in tab.locator('#dialog-title').inner_text()
    assert proof(tab) == expected
    tab.locator('.quiz-more summary').click()
    tab.locator('dialog [data-act="three-keep"]').click()
    assert '이순신' in tab.locator('dialog .keep-trio').inner_text()
    tab.locator('dialog .primary').click()
    for act in (*'ABDF','seal'):
        tab.locator(f'#app [data-act="{act}"]').first.click()
    assert tab.locator('#app .lineup select').nth(1).evaluate('s=>s.selectedOptions[0].text')=='이순신'
    for invalid in ('1,1,2','1,2,999','0,-1,2','0,1,2,3','0,1,2&three=0,1,3'):
        tab.goto(latest+'?three='+invalid)
        assert tab.locator('.game-launch').is_visible()
        tab.locator('[data-act="practice"]').click()
        assert tab.locator('.trio-names').text_content()==names
    assert not errors,errors
    print('Fresh Chrome context received original 14/14 board; choices and scoring absent from URL')
    peer.close()
    browser.close()
server.shutdown()
