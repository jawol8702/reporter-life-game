"""Run from the project root. All browser requests are served in memory."""
import os
from pathlib import Path
from shutil import copyfile
from subprocess import run
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

out = Path('work/check')
out.mkdir(parents=True, exist_ok=True)
base = 'http://127.0.0.1/'
root = Path.cwd()

with TemporaryDirectory(dir='work', prefix='states-') as tmp:
    work = Path(tmp).resolve()
    data = work / 'data'
    data.mkdir()
    os.environ.pop('GENRANK_API_KEY', None)
    os.environ.update(SITE_ORIGIN=base, TMP=str(work), TEMP=str(work))
    # Chrome defers document.fonts.ready while the blocking boards.js request is held.
    os.environ['PW_TEST_SCREENSHOT_NO_FONTS_READY'] = '1'

    def build():
        run(['node', root / 'scripts/build.mjs'], cwd=work, check=True)

    errors, delayed, images = [], [], {}

    def serve(route):
        url = route.request.url
        if url in images:
            return route.fulfill(content_type='image/png', body=images[url])
        name = url.removeprefix(base) or 'index.html'
        if name not in ('index.html', 'game.css', 'archive.css', 'boards.js', 'game.js', 'woodcut.webp', 'fonts/title.woff2', 'fonts/type.woff2', 'fonts/text.woff2', 'fonts/text-bold.woff2'):
            errors.append('Unexpected browser request')
            return route.abort()
        route.fulfill(path=work / 'dist' / name)

    def capture(name):
        assert tab.evaluate('document.documentElement.scrollWidth <= innerWidth')
        images[base + name] = tab.screenshot(path=out / f'state-{name}.png')

    def play(remove, score):
        tab.locator('#loading').wait_for(state='detached')
        assert tab.locator('#app').get_attribute('inert') is None
        if tab.locator('.reading').count(): tab.locator('[data-act="skip-quiz"]').click()
        for action in (*remove, 'seal'):
            tab.locator(f'[data-act="{action}"]').first.click()
        assert tab.locator('#score').inner_text().replace(' ', '') == score

    build()
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome')
        tab = browser.new_page(viewport={'width': 400, 'height': 640}, reduced_motion='reduce')
        tab.on('pageerror', lambda e: errors.append(str(e)))
        tab.set_default_timeout(7000)
        tab.route('**/*', serve)
        tab.goto(base)
        assert '이용할 수 있는 판이 없습니다' in tab.locator('h1').inner_text()
        assert not tab.locator('.sheet').count()
        capture('empty')
        copyfile('data/boards.json', data / 'boards.json')
        build()
        tab.get_by_role('link', name='다시 시도').click()
        play('ABDF', '13/14')

        tab.route(base + 'boards.js', lambda route: delayed.append(route), times=1)
        tab.goto(base, wait_until='commit')
        tab.get_by_text('불러오는 데 시간이 걸립니다').wait_for()
        assert tab.locator('#app').get_attribute('inert') is not None
        assert len(delayed) == 1 and tab.evaluate('performance.now() >= 4000')
        capture('slow')
        tab.get_by_role('link', name='다시 불러오기').click()
        delayed.pop().abort()
        play('ABDF', '13/14')

        # Feed the real refresh logic one valid history result and one malformed science result.
        run(['node', '--input-type=module', '-e', """
            const {refresh} = await import(process.argv[1]+'/scripts/refresh.mjs')
            const {default:records} = await import(process.argv[1]+'/data/snapshot.json',{with:{type:'json'}})
            const b = records.find(x => x.slug==='historical-best-general' && x.week==='2026-12-27')
            const {state} = await refresh({get:path=>{
                if (path.startsWith('/runs')) return {runs:[{week_start:b.week, status:'completed', language:'ko', scope:'national'}]}
                if (!path.includes('/'+b.slug+'/')) return {}
                return {
                    meta:{language:'ko',scope:'national',region_id:null},
                    week_start:b.week, methodology_version:b.method,
                    question:{slug:b.slug,text:b.question,categories:[b.category]},
                    models:b.pages.map(p=>({name:p.service,model_id:p.modelId})),
                    responses:b.pages.map(p=>({model_id:p.modelId,week_start:b.week,status:'ok',response_text:'fixture',entities:p.items}))
                }
            }})
            if (state !== 'updated') throw Error(state)
        """, root.as_uri()], cwd=work, check=True)
        build()
        tab.goto(base)
        assert '1판을 추가했습니다. 질문 1건 실패.' in tab.locator('.feed:visible').inner_text()
        notice = tab.locator('.feed:visible')
        assert '한국의 과학자들' in notice.inner_text() and '2026-12-20' in notice.inner_text()
        assert notice.bounding_box()['y'] < tab.locator('.game-launch').bounding_box()['y']
        capture('partial')
        tab.locator('[data-act="library"]').click()
        tab.locator('dialog button').filter(has_text='한국의 과학자들').click()
        assert '보관판' in tab.locator('.origin').inner_text()
        play('ABCF', '11/11')

        tab.set_viewport_size({'width': 1280, 'height': 800})
        tab.set_content("""<!doctype html><html lang="ko"><style>
            body{margin:24px;background:#ebe8db;color:#1c1b17;font:16px/1.5 Pretendard,sans-serif}
            h1{font-size:25px;margin:0 0 18px}main{display:flex;justify-content:space-between}
            h2{margin:0;font-size:20px}p{margin:2px 0 10px}img{display:block;outline:1px solid #b5b1a3}
            </style><h1>마지막 두 장　·　로컬 모의 검증</h1><main>""" + ''.join(
            f'<section><h2>{title}</h2><p>{result}</p><img alt="{title}" src="/{name}"></section>'
            for name, title, result in [
                ('empty', '수록한 판이 없을 때', '자료를 복구한 뒤 다시 시도해 한국사 13/14'),
                ('slow', '기록 로딩이 4초를 넘을 때', '다시 불러오기로 한국사 13/14'),
                ('partial', '두 질문 중 하나만 갱신될 때', '기존 과학 보관판에서 11/11')
            ]) + '</main></html>')
        assert tab.evaluate('[...document.images].every(i => i.naturalWidth === 400)')
        assert not errors, errors
        tab.screenshot(path=out / 'states.png')
        browser.close()
        print('Empty retry 13/14, slow retry 13/14, partial update archive 11/11. No external requests or JS errors.')
