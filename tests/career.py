from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('work/check')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome')
    for width in (1280,360,320,768,390):
        t=browser.new_page(viewport={'width':width,'height':840},offline=True,reduced_motion='reduce',has_touch=True)
        t.set_default_timeout(3000)
        errors=[]
        t.on('pageerror',lambda e:errors.append(str(e)))
        t.on('request',lambda r:None if r.url.startswith('file:') else errors.append(r.url))
        if width==320:t.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}})")
        t.goto(Path('기자의 인생.html').resolve().as_uri())
        def btn(k):return t.locator(f'#career [data-job="{k}"]').first
        def go(k):
            if width==768:btn(k).press('Enter')
            else:btn(k).click()
            assert not errors,errors
            assert t.evaluate("document.documentElement.scrollWidth<=innerWidth"),(width,k)
        def shot(k):
            if width in (1280,360):t.screenshot(path=out/f'career-{k}-{width}.png',full_page=True)
        assert '기자의 인생' in t.inner_text('#career')
        assert '출처 GenRank.com' in t.inner_text('#career')
        shot('cover')
        go('phone')
        for i in range(18):
            pair,policy=('CD','honest') if not i else ('BE','honest') if i%2 else ('CE','type')
            go('answer')
            assert not t.locator('.cost-line').count()
            if i==1:
                assert '신사임당' in btn('follow').inner_text()
                go('follow')
            if i==3:
                assert '장 사장' in t.inner_text('.rivalry')
                assert '오늘' in t.inner_text('.rivalry')
                assert t.locator('.opposing').count()==2
            for letter in pair:go(letter)
            if not i:
                if width<=390:
                    assert '실림 9' in t.inner_text('.desk-jump') and '빠짐 4' in t.inner_text('.desk-jump')
                    for job,target in [('to-copy','.wires'),('to-print','.typesetter')]:
                        go(job)
                        # 1호는 화면이 짧아 맨 아래에서 멈춘다. 이때는 조판대 전체가 보여야 한다.
                        top=t.locator(target).bounding_box()['y']
                        end=t.evaluate("scrollY+innerHeight>=document.documentElement.scrollHeight-1")
                        assert 0<=top<160 or end and top<300 and btn('print').bounding_box()['y']<760,(width,job,top,end)
                assert '겹친 5' in t.inner_text('.galley') and t.locator('.folk .in').count()==9
                old=t.inner_text('.forecast')
                go('type')
                assert t.inner_text('.forecast')!=old
            go(policy)
            assert bool(btn('ad').count())==(i>=3)
            if i==3:
                go('ad')
                assert '광고 계약 중' in t.inner_text('.deal')
            if i==5:
                assert '직함' in t.inner_text('.wires')
                assert '①' not in t.inner_text('.galley')
            if i==9:assert '신사임당' in t.inner_text('.old-copy')
            if i in (0,3,6,9):
                key={0:'senior',3:'ads',6:'politics',9:'junior'}[i]
                if not t.locator('.address-list').is_visible():t.locator('.helpers summary').click()
                go('call-'+key)
                if i==9:shot('phonebook')
                go('promise')
                assert '약속' in t.inner_text('.forecast')
            if not i:shot('desk')
            go('print')
            assert t.locator('.newsstand').is_visible()
            if not i:assert '9/13' in t.inner_text('.newsstand'),'실제 게재 인원은 조판과 같아야 한다'
            assert t.locator('.newsstand [aria-label="영향력"]').count()
            if width<=700:t.locator('.unfold summary').click()
            if i==1:assert '신사임당' in t.inner_text('.follow-cut')
            assert '출처 GenRank.com' in t.inner_text('.newsstand')
            assert f'오늘 제 {i+1} 호' in t.text_content('.street-art')
            if i==9:
                assert '되살림' in t.inner_text('.cutting')
                assert '신사임당' in t.inner_text('.street-art')
                shot('return')
            if i==5:assert '①' not in t.inner_text('.cutting')
            if width<=390:
                next_box=btn('next').bounding_box()
                stat=t.locator('.newsstand .forecast').bounding_box()
                assert stat['y']+stat['height']<=next_box['y'] and next_box['y']+next_box['height']<=840,(i,width,stat,next_box)
            if not i:
                shot('street')
                if width!=320:
                    t.reload()
                    go('phone')
                    assert t.locator('.newsstand').is_visible()
            go('next')
            if (i+1)%3==0:
                assert t.locator('.negotiation').is_visible()
                links=t.locator('.negotiation .citeline a').all_inner_texts()
                assert len(links)==3 and all('측정' in s for s in links),links
                if i==2:
                    btn('offer-base').hover()
                    assert btn('offer-base').evaluate("e=>getComputedStyle(e).color")=='rgb(236, 234, 224)'
                    shot('contract')
                    if width!=320:
                        t.reload()
                        go('phone')
                        assert btn('sign').is_visible()
                key='offer-sales' if i%2 else 'offer-story'
                if i==17:assert t.locator('.offer').count()==1,'은퇴 성과급은 가장 좋은 조건 하나만 보인다'
                elif btn(key).is_enabled():
                    go(key)
                    if i<17:assert '약정' in btn('sign').inner_text()
                if i<17:assert '후속란 제외' in t.inner_text('.offers')
                chosen=t.locator('.offer[aria-pressed="true"] b').inner_text().split('✓')[0].strip().split('　')[0]
                go('sign')
                if i<17:assert chosen in t.inner_text('.after-hours')
                if i==2 and width!=320:
                    t.reload()
                    go('phone')
                    assert btn('night-home').is_visible()
                if i<17:
                    if i==2:shot('night')
                    go('night-home' if i%2==0 else 'night-work')
                    if i==2 and width!=320:
                        t.reload()
                        go('phone')
                    assert btn('answer').is_visible()
                if i==17:assert '은퇴 성과급' in t.inner_text('#career')
        for i in range(3):
            go('rewind')
            if not i:shot('rewind')
        go('remember-0')
        shot('final')
        assert '은퇴' in t.inner_text('#career')
        assert t.locator('.medals li',has_text='집에서 저녁').locator('b').inner_text()=='3' and t.locator('.lifeline circle').count()==18
        assert '신사임당' in t.inner_text('.farewell-note')
        if width==1280:
            t.evaluate("""()=>{const k='press:reporter:1',old=JSON.parse(localStorage.getItem(k))
                delete old.choices
                delete old.evening
                old.editions=old.editions.map(x=>x.slice(0,5))
                localStorage.setItem(k,JSON.stringify(old))}""")
            t.reload()
            go('phone')
            assert '은퇴' in t.inner_text('#career') and '신사임당' in t.inner_text('.farewell-note')
        go('replay')
        go('answer')
        assert '제1호' in t.inner_text('#career')
        go('exit')
        assert t.locator('.cover-call button').count()==1 and '내 인생 이어하기' in t.inner_text('.cover-call') and '마지막 두 장' not in t.inner_text('#career')
        t.evaluate("location.hash='?puzzle'")
        t.locator('.game-launch').wait_for()
        t.locator('.life-back').click()
        assert t.locator('.life-cover').is_visible()
        assert not errors, errors
        print(width,'passed',flush=True)
        t.close()
    browser.close()
