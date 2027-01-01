"""모바일 조판: 두 장을 고른 뒤 가려지는 칸 없이 선택 전후를 비교하고 인쇄할 수 있는지 확인한다."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
out=Path('work/check')
out.mkdir(exist_ok=True,parents=True)
SEED="""n=>{const run=careerRun(BOARDS).slice(0,9)
  localStorage.setItem('press:reporter:1',JSON.stringify({keys:run.map(b=>b.week+'/'+b.slug+'/'+b.revision),
    editions:Array(n).fill(['CD','honest','',false,'',{evening:'',follow:false}]),heart:-1,choices:Array(Math.floor(n/3)).fill('base'),evening:''}))}"""
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome')
    for width,height in ((390,844),(320,640)):
        for issue in (1,4,10):
            t=browser.new_page(viewport={'width':width,'height':height},offline=True,reduced_motion='reduce',has_touch=True)
            t.set_default_timeout(3000)
            errors=[]
            t.on('pageerror',lambda e:errors.append(str(e)))
            t.goto(Path('기자의 인생.html').resolve().as_uri())
            if issue>1:
                t.evaluate(SEED,issue-1)
                t.reload()
            where=(width,issue)
            def btn(k):return t.locator(f'#career [data-job="{k}"]').first
            def box(s):
                b=t.locator('#career '+s).first.bounding_box()
                return b['y'],b['y']+b['height']
            def hidden(step):
                # 인쇄 전에는 돈과 평판의 방향만 보인다.
                for s in ('.forecast .cash-row','.toolshelf'):
                    text=t.inner_text(s).replace('20만 필요','')
                    assert not re.search(r'\d',text) and re.search('[↑↓→]',text),(where,step,s,text)
                assert '예상 조회' not in t.inner_text('.typesetter') and not t.locator('.trade-list,.cost-line').count(),(where,step)
            def in_view(step):
                top=box('.folio-top')[1]
                assert box('.chase')[0]>=top,(where,step,'머리줄이 고른 두 장을 가림',box('.chase'),top)
                for s in ('.forecast','.lever'):
                    a,b=box(s)
                    assert top<=a and b<=height+1,(where,step,s,'화면 밖',a,b)
                assert box('.toolshelf')[1]<=box('.rack')[0]+1,(where,step,'장부가 기사 방식을 가림',box('.toolshelf'),box('.rack'))
                assert t.evaluate("document.documentElement.scrollWidth<=innerWidth"),(where,step,'가로 넘침')
            btn('phone').click()
            a,b=box('[data-job="answer"]');assert 0<=a and b<=height+1,(where,'원고 펼치기가 화면 밖',a,b)
            btn('answer').click()
            book=t.locator('.address-list');assert book.is_visible(),(where,'고르기 전에는 취재 수첩이 펼쳐져 있다')
            btn('C').click();btn('D').click()
            t.wait_for_timeout(50)
            # 고른 원고 바로 아래에 결과가 온다. 접힌 취재 수첩은 펼칠 수 있고, 다른 선택을 해도 펼친 채 남는다.
            assert box('.chase')[0]-box('.wire-stack')[1]<=125 and not book.is_visible(),(where,box('.wire-stack'),box('.chase'))
            tall=t.evaluate('document.documentElement.scrollHeight');assert tall<=(1800 if width==390 else 2000),(where,'편집대 높이',tall)
            t.locator('.helpers summary').click();btn('type').click();assert book.is_visible(),where
            btn('honest').click();t.locator('.helpers summary').click();btn('to-print').click();t.wait_for_timeout(50)
            in_view('두 장')
            hidden('두 장')
            assert re.search(r'겹친 \d+',t.inner_text('.galley')) and t.locator('.folk .in').count()
            before=t.inner_text('.forecast')
            btn('type').click()
            in_view('제목 변경')
            hidden('제목 변경')
            assert t.inner_text('.forecast')!=before,where
            t.screenshot(path=out/f'desk-{issue}-{width}.png')
            # 원고를 바꾸면 얻고 잃은 이름을 지면에서 구별한다.
            btn('to-copy').click();btn('B').click()
            t.wait_for_timeout(50)
            in_view('원고 교체')
            names=t.inner_text('.since-names')
            assert ('얻음' in names)==(issue!=4) and '잃음' in names,(where,names)
            t.screenshot(path=out/f'desk-swap-{issue}-{width}.png')
            # 세부 계산은 접혀 있고, 펼치면 다른 선택을 해도 유지된다.
            assert not t.locator('.tie-row').is_visible()
            t.locator('.ledger-more summary').click()
            assert t.locator('.tie-row').is_visible()
            btn('honest').click()
            assert t.locator('.tie-row').is_visible(),where
            # 새 조합은 세 번까지. 다 쓰면 본 조합으로만 돌아갈 수 있다.
            # 조합을 새로 펼칠 때만 마감이 한 시간씩 다가온다.
            assert '마감 2시간 전' in t.inner_text('.seen'),(where,t.inner_text('.seen'))
            btn('E').click()
            assert '마감 1시간 전' in t.inner_text('.seen') and '교체 끝' in t.inner_text('.seen'),(where,t.inner_text('.seen'))
            chips=t.locator('.seen button');assert chips.count()==3
            assert t.locator('.wire:not(.placed):enabled').count()==0
            t.wait_for_timeout(50);in_view('교체 소진')
            t.screenshot(path=out/f'desk-spent-{issue}-{width}.png')
            btn('slot0').click()
            open_=t.locator('.wire:not(.placed):enabled').evaluate_all('a=>a.map(x=>x.dataset.job).join("")')
            left=t.locator('.wire.placed').get_attribute('data-job')
            pairs=[s for s in ('CD','BD','BE') if left in s]
            assert set(open_)=={s.replace(left,'') for s in pairs},(where,left,open_)
            btn('swap-CD').click()
            assert t.locator('.wire.placed').evaluate_all('a=>a.map(x=>x.dataset.job).join("")')=='CD'
            btn('print').click()
            assert t.locator('.newsstand').is_visible() and not errors,(where,errors)
            assert re.search(r'[+-]?\d+만',t.locator('.newsstand .res strong').first.inner_text()),where
            assert re.search(r'이름 \d+/\d+',t.inner_text('.street-bottom')),where
            # 돈과 신뢰가 변한 까닭을 더하면 실제 변화와 같다.
            num=lambda x:int(re.sub(r'[^\d−-]','',x).replace('−','-') or 0)
            for k in (0,1):assert sum(num(x.split()[-1]) for x in t.locator('.because').nth(k).locator('.bit').all_inner_texts())==num(t.locator('.res strong').nth(k).inner_text()),(where,k)
            print(width,f'제{issue}호 passed',flush=True)
            t.close()
    # 탐사로 되살린 이름도 게재 인원에 들어간다.
    t=browser.new_page(viewport={'width':320,'height':640},offline=True,reduced_motion='reduce')
    t.goto(Path('기자의 인생.html').resolve().as_uri())
    for k in ['phone','answer','E','F','lens','print']:t.locator(f'#career [data-job="{k}"]:visible').first.click()
    assert '실은 이름 7/13 (탐사 1명 포함)' in t.inner_text('.newsstand')
    t.close()
    # 새로고침하거나 표지에 다녀와도 마감 시각은 그대로고, 인쇄하면 다음 호가 새로 시작한다.
    t=browser.new_page(viewport={'width':390,'height':844},offline=True,reduced_motion='reduce')
    t.goto(Path('기자의 인생.html').resolve().as_uri())
    go=lambda k:t.locator(f'#career [data-job="{k}"]:visible').first.click()
    go('phone');go('answer');go('B');go('D');go('C');assert '마감 2시간 전' in t.inner_text('.seen')
    t.reload();go('phone');go('answer')
    assert '마감 2시간 전' in t.inner_text('.seen') and not t.locator('.wire.placed').count()
    go('B');go('D');assert '마감 2시간 전' in t.inner_text('.seen'),'본 조합은 시간이 가지 않는다'
    go('E');assert '마감 1시간 전' in t.inner_text('.seen')
    go('exit');go('phone')
    if t.locator('[data-job="answer"]:visible').count():go('answer')
    assert '교체 끝' in t.inner_text('.seen')
    t.reload();go('phone');go('answer')
    open_=t.locator('.wire:not(.placed):enabled').evaluate_all('a=>a.map(x=>x.dataset.job).join("")')
    assert open_=='BCDE','다 쓴 뒤에는 본 조합에 든 원고만 고를 수 있다: '+open_
    go('swap-BD');go('print');t.locator('.newsstand').wait_for();go('next');go('answer');assert not t.locator('.seen').count()
    # 깨진 기록은 인생을 버리지 않고 그 기록만 무시한다.
    t.evaluate("()=>{const k='press:reporter:1',d=JSON.parse(localStorage.getItem(k));d.seen=['ZZ',3];localStorage.setItem(k,JSON.stringify(d))}")
    t.reload();go('phone')
    if t.locator('[data-job="next"]:visible').count():go('next')
    go('answer');assert '제2호' in t.inner_text('.folio-top') and not t.locator('.seen').count()
    print('마감 시각 저장 passed',flush=True);t.close()
    # 본 조합으로 돌아갈 때도 광고 조건과 탐사할 이름을 다시 맞춘다. 맞지 않으면 화면이 멈춘다.
    t=browser.new_page(viewport={'width':390,'height':844},offline=True,reduced_motion='reduce');errors=[]
    t.on('pageerror',lambda e:errors.append(str(e)));t.goto(Path('기자의 인생.html').resolve().as_uri())
    t.evaluate("""()=>{const run=careerRun(BOARDS).slice(0,9),d=(evening='')=>({evening,follow:false,rules:9})
      localStorage.setItem('press:reporter:1',JSON.stringify({keys:run.map(b=>b.week+'/'+b.slug+'/'+b.revision),heart:-1,evening:'',choices:['base'],
        editions:[['BD','honest','',false,'',d()],['DF','honest','',false,'',d()],['BE','honest','',false,'',d()]]}))}""")
    t.reload();go=lambda k:t.locator(f'#career [data-job="{k}"]:visible').first.click();go('phone')
    if t.locator('[data-job="next"]:visible').count():go('next')
    go('answer');go('C');go('D');go('slot0');go('B');go('ad');assert '계약 취소' in t.inner_text('.deal')
    go('swap-CD');assert '광고 받기' in t.inner_text('.deal'),errors
    assert set(t.locator('.wire.placed').evaluate_all('a=>a.map(x=>x.dataset.job)'))=={'C','D'} and not errors,errors
    go('swap-BD');go('lens');go('swap-CD');assert not errors and t.locator('[data-job="lens"]').is_disabled(),errors
    # 탐사를 고른 뒤 한 장을 빼도 멈추지 않고, 다시 두 장이 되면 살릴 이름을 고를 수 있다.
    go('swap-BD');go('lens');go('slot0');assert not errors and t.locator('.wire.placed').count()==1 and not t.locator('.pick-ghost').count(),errors
    go('B' if t.locator('.wire.placed').get_attribute('data-job')=='D' else 'D');assert not errors and t.locator('.pick-ghost .on').count()==1,errors
    # 빠진 이름 조각을 누르면 그 사람을 취재한다.
    last=t.locator('.pick-ghost button').last;name=last.inner_text();last.click();assert t.locator('.pick-ghost .on').inner_text()==name and not errors,errors
    # 한 장을 고르면 다른 원고에 새로 실릴 사람 수가 뜨고 겹치는 이름은 흐려진다.
    go('slot0');assert t.locator('.fresh').count()==5 and t.locator('.wire:not(.placed) .dim').count()
    # 게이지를 누르면 뜻을 한 줄로 알려 주고 다시 누르면 닫힌다.
    go('why-heart');assert '구독' in t.inner_text('.why');go('why-heart');assert not t.locator('.why').count()
    go('swap-BD')
    assert t.locator('[data-job="print"]').is_enabled();go('print');t.locator('.newsstand').wait_for();assert not errors,errors
    print('본 조합 되돌리기 passed',flush=True);t.close()
    # 전부 실은 지면에 이름이 없다고 하지 않는다. 신뢰가 떨어진 이유인 편지를 말한다.
    t=browser.new_page(viewport={'width':390,'height':844},offline=True,reduced_motion='reduce')
    t.goto(Path('기자의 인생.html').resolve().as_uri())
    t.evaluate("""()=>{const run=careerRun(BOARDS).slice(0,9),d=(evening='')=>({evening,follow:false,rules:4})
      localStorage.setItem('press:reporter:1',JSON.stringify({keys:run.map(b=>b.week+'/'+b.slug+'/'+b.revision),heart:-1,evening:'',choices:['sales','story'],
        editions:[['BC','honest','',false,'senior',d()],['DF','honest','',false,'press',d()],['BE','honest','',false,'senior',d()],['CF','lens','알렉산드로스 대왕',false,'press',d('home')],
          ['DE','honest','',false,'senior',d()],['CE','lens','정약용',false,'press',d()],['DF','honest','',false,'politics',d('work')]]}))}""")
    t.reload()
    go=lambda k:t.locator(f'#career [data-job="{k}"]').first.click()
    go('phone');go('answer') if t.locator('[data-job="answer"]').count() else (go('next'),go('answer'))
    assert '제8호' in t.inner_text('.folio-top'),t.inner_text('.folio-top')
    go('B');go('F');arrows=lambda:[re.sub(r'.*?([↑↓→]+)$',r'\1',x) for x in t.locator('.forecast .cash-row span').all_inner_texts() if re.search('[↑↓→]',x)]
    before=arrows();t.locator('.helpers summary').click();go('call-press');go('promise');assert '인쇄 뒤 확인' in t.inner_text('.forecast') and arrows()==before,(before,arrows())
    go('print');line=t.inner_text('.street-art p');t.locator('.unfold summary').click()
    assert '빠진 이름　없음' in t.inner_text('.cutting') and '편지' in line and '이불' in line,line
    print('편지와 약속 비밀 passed',line,flush=True)
    browser.close()
