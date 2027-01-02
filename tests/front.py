"""첫 화면의 신문을 실제로 문질러 본다. 손가락, 마우스, 톡 누르기, 키보드로 지난주 이름을 찾고 게임으로 이어지는지 확인한다."""
import subprocess,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright

GAPS=['나폴레옹','에이브러햄 링컨','줄리어스 시저','찰스 다윈','카를 마르크스']
INK="""i=>{const c=document.querySelectorAll('.rub-gap canvas')[i],d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let k=0;k<d.length;k+=4)if(d[k]<150)n++;return n/(d.length/4)}"""
url=Path('기자의 인생.html').resolve().as_uri()

def finger(t,points,wait=9):
    """손가락 하나를 대고 points를 따라 움직였다가 뗀다."""
    c=t.context.new_cdp_session(t);send=lambda kind,p:c.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':p[0],'y':p[1]}] if p else []})
    send('touchStart',points[0])
    for p in points[1:]:send('touchMove',p);t.wait_for_timeout(wait)
    send('touchEnd',None);t.wait_for_timeout(60)
def rows(b,n=3):
    """빈자리 하나를 가로로 n번 오가는 길"""
    out=[]
    for k in range(n):
        line=[(b['x']+4+(b['width']-8)*i/12,b['y']+b['height']*(k+.5)/n) for i in range(13)];out+=line if k%2==0 else line[::-1]
    return out
def button(t):
    b=t.locator('.cover-call .gold');box=b.bounding_box();return b.inner_text().replace('→','').strip(),box['y']+box['height']
gap=lambda t,name:t.locator('.rub-gap').nth(GAPS.index(name))
go=lambda t,k:t.locator(f'#career [data-job="{k}"]:visible').first.click()

server=subprocess.Popen([sys.executable,'-m','http.server','8097','--bind','127.0.0.1','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome');errors=[]
        def visit(width,height,address=url,**kind):
            t=browser.new_context(viewport={'width':width,'height':height},**kind).new_page();t.set_default_timeout(5000);t.on('pageerror',lambda e:errors.append(str(e)))
            t.clock.set_fixed_time('2027-01-01T12:00:00+09:00');t.goto(address);return t

        # 휴대폰: 열자마자 첫 빈자리만 반쯤 드러나 있고, 신문 전체가 한눈에 보인다
        t=visit(390,844,has_touch=True,is_mobile=True);t.wait_for_timeout(1500)
        assert t.locator('.rub-names li').count()==17 and t.locator('.rub-gap').count()==5 and '인류 역사상 가장 영향력' in t.inner_text('.rub-paper')
        assert '빈자리를 문질러' in t.inner_text('.rub-hint') and '다섯 이름이 사라졌다' in t.inner_text('.rub-paper h2')
        # 한 줄로 무엇을 하는 곳인지, 언제 다시 오면 되는지 적혀 있다
        assert 'AI' in t.inner_text('.lure') and '게임' in t.inner_text('.lure') and '다음 신문은 1월 3일' in t.inner_text('.rub-paper'),t.inner_text('.life-cover')
        assert t.evaluate("document.fonts.check('20px \"Song Myung\"','공자')&&document.fonts.check('20px \"Black Han Sans\"','기자')"),'글꼴이 게임에 들어 있다'
        assert .05<t.evaluate(INK,0)<.35 and max(t.evaluate(INK,i) for i in range(1,5))==0,[t.evaluate(INK,i) for i in range(5)]
        paper=t.locator('.rub-paper').bounding_box();assert paper['y']+paper['height']<=844 and t.locator('#ask-name').bounding_box()['y']>paper['y']+paper['height'],paper
        assert not t.locator('.odds,.vanish').count() and all(n not in t.inner_text('.rub-paper') for n in GAPS),'이름과 숫자를 먼저 알려 주지 않는다'
        assert t.locator('.rub-names a[href*="genrank.com/ko-kr/e/"]').count()==12 and '출처: GenRank.com' in t.inner_text('.rub-paper')
        # 손가락으로 두세 번 오가면 이름이 드러나고, 전화가 화면 안에서 울린다
        finger(t,rows(gap(t,'찰스 다윈').bounding_box()));t.wait_for_timeout(200)
        name,bottom=button(t);say=t.inner_text('.cover-call');assert name=='찰스 다윈 다시 싣기' and bottom<=844,(name,bottom)
        assert 'Claude 1곳' in say and '12월 20일' in say and '27일 0곳' in say and '네 자리' in t.inner_text('.rub-hint'),say
        assert '찰스 다윈' in gap(t,'찰스 다윈').get_attribute('aria-label') and t.locator('.rub-gap.found').count()==1
        # 찾은 자리에서 바로 할 일: 돌아오는지 지켜보기, 발표에 쓸 문장 복사
        t.evaluate("navigator.clipboard.writeText=x=>{window.copied=x;return Promise.resolve()}")
        go(t,'cite-gone');t.wait_for_timeout(80);said=t.evaluate('window.copied');assert '찰스 다윈' in said and '12월 20일 1곳, 12월 27일 0곳' in said and '출처: GenRank.com' in said,said
        go(t,'keep-gone');assert '찰스 다윈' in t.inner_text('.notebook') and '1월 3일' in t.inner_text('.notebook') and t.locator('.rub-gap.found').count()==1
        assert t.locator('.notebook').bounding_box()['y']<t.locator('#ask-name').bounding_box()['y']
        # 손을 떼지 않고 다음 빈자리까지 지나가도 둘 다 드러난다
        finger(t,rows(gap(t,'에이브러햄 링컨').bounding_box())+rows(gap(t,'줄리어스 시저').bounding_box()),6);assert t.locator('.rub-gap.found').count()==3,t.inner_text('.rub-hint')
        # 빠르게 문지른 직후에 톡 눌러도 놓치지 않는다(Chrome은 이때 클릭을 보내지 않을 때가 있다)
        gap(t,'나폴레옹').tap();t.wait_for_timeout(1300);assert t.locator('.rub-gap.found').count()==4,'문지른 직후의 톡 누르기'
        # 게임에 다녀와도 찾은 이름은 남는다
        t.locator('.cover-call .gold').click();go(t,'exit');assert t.locator('.rub-gap.found').count()==4
        gap(t,'카를 마르크스').tap();t.wait_for_timeout(1500)
        odds=t.evaluate("()=>LIFE.next[1][1].toLocaleString('ko-KR')+'번중'+LIFE.next[1][0].toLocaleString('ko-KR')+'번사라졌다'");say=t.inner_text('.cover-call');assert t.locator('.rub-gap.found').count()==5 and odds in say.replace(' ','').replace('\xa0','') and '한 곳만' in say,say
        assert '2026-12-13' in say and '2026-12-27' in say
        assert t.locator('.cover-call .comparison-source a[href*="/q/"]').count()==3
        # 찾은 이름을 다시 누르면 그 이름으로 바뀌고, 그 이름이 걸린 한 판과 본게임으로 이어진다
        assert 'Claude 1곳' in say and '27일 0곳' in say and '전체' in say,say
        gap(t,'나폴레옹').tap();assert 'Gemini 1곳' in t.inner_text('.cover-call')
        gap(t,'찰스 다윈').tap();assert button(t)[0]=='찰스 다윈 다시 싣기';t.locator('.cover-call .gold').click()
        assert '찰스 다윈' in t.inner_text('.extra h2') and '인류 역사상' in t.inner_text('.extra') and t.locator('.extra .want').count()==1
        color=t.locator('.extra .want').evaluate('e=>getComputedStyle(e).backgroundColor')
        go(t,'x-C');assert t.locator('.extra .want').evaluate('e=>getComputedStyle(e).backgroundColor')==color
        go(t,'x-D');assert not t.locator('.extra .byline').count()
        go(t,'extra-print');assert '실었다' in t.inner_text('.extra.done')
        report=t.inner_text('.extra .byline')
        assert '5명 중 내 호외에 남은 5명' in report and all(name in report for name in GAPS),report
        assert t.locator('.extra .gold').evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight')
        go(t,'phone');assert t.locator('.call-scene').count()
        # 시작한 인생이 있으면 이어하기가 첫 화면에 보인다
        go(t,'exit');cont=t.locator('.cover-call [data-job="phone"]');assert '내 인생 이어하기' in cont.inner_text() and cont.bounding_box()['y']+44<=844
        t.close();print('휴대폰 손가락 passed',flush=True)

        # 활자 위에서 밀면 화면이 내려가고, 빈자리에서 밀면 화면은 그대로다
        t=visit(390,520,has_touch=True,is_mobile=True);t.wait_for_timeout(300);b=t.locator('.rub-names li').first.bounding_box();finger(t,[(b['x']+8,b['y']+20-14*i) for i in range(12)]);t.wait_for_timeout(300);down=t.evaluate('scrollY');assert down>60,down
        b=gap(t,'에이브러햄 링컨').bounding_box();finger(t,[(b['x']+30,b['y']+34-3*i) for i in range(10)]);t.wait_for_timeout(200);assert t.evaluate('scrollY')==down;t.close()
        # 작은 화면에서도 첫 빈자리와 안내가 보이고, 톡 누르면 연필이 대신 문지른다
        t=visit(320,640,has_touch=True,is_mobile=True);t.wait_for_timeout(300);assert gap(t,'나폴레옹').bounding_box()['y']+44<=640 and t.evaluate('document.documentElement.scrollWidth<=innerWidth')
        gap(t,'나폴레옹').tap();t.wait_for_timeout(1400);name,bottom=button(t);assert name=='나폴레옹 다시 싣기' and bottom<=640 and 'Gemini 1곳' in t.inner_text('.cover-call'),(name,bottom)
        # 창 폭이 바뀌어도 찾은 이름은 남는다
        t.set_viewport_size({'width':390,'height':700});t.wait_for_timeout(200);assert t.locator('.rub-gap.found').count()==1 and t.evaluate(INK,0)>.4
        t.set_viewport_size({'width':320,'height':640});t.locator('.cover-call .gold').click()
        go(t,'x-E');go(t,'x-F');go(t,'extra-print')
        assert '놓쳤다' in t.inner_text('.extra.done') and '5명 중 내 호외에 남은 0명' in t.inner_text('.extra .byline')
        assert t.locator('.extra .dateline a').evaluate('e=>e.getClientRects().length===1'),'출처와 측정일은 한 줄로 읽힌다'
        assert t.locator('.extra .gold').evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight')
        t.evaluate('scrollTo(0,200)');go(t,'extra-again');assert t.evaluate('scrollY')==0
        t.close()
        print('작은 화면 passed',flush=True)

        # 전화가 떠도 키보드로 다음 빈자리를 고르는 동안 초점이 가려지지 않는다.
        t=visit(320,640,reduced_motion='reduce')
        for name in GAPS:
            gap(t,name).press('Enter')
            assert t.evaluate("""() => {
              const b=document.activeElement.getBoundingClientRect()
              return b.top>=0 && b.bottom<=document.querySelector('.cover-call').getBoundingClientRect().top
            }"""),name
        t.close()

        # 넓은 화면: 마우스로 문지르고, Enter로도 드러난다
        t=visit(1280,800);t.wait_for_timeout(300);path=rows(gap(t,'카를 마르크스').bounding_box());t.mouse.move(*path[0]);t.mouse.down()
        for q in path:t.mouse.move(*q)
        t.mouse.up();assert button(t)[0]=='카를 마르크스 다시 싣기'
        gap(t,'줄리어스 시저').focus();t.keyboard.press('Enter');t.wait_for_timeout(1900);assert button(t)[0]=='줄리어스 시저 다시 싣기' and t.evaluate("document.activeElement.classList.contains('rub-gap')")
        assert t.evaluate('document.documentElement.scrollWidth<=innerWidth');t.close()
        # ‘동작 줄이기’에서는 기다리지 않고 드러난다. 문지르지 않고도 시작할 수 있다
        t=visit(390,844,reduced_motion='reduce');assert .05<t.evaluate(INK,0)<.35;gap(t,'찰스 다윈').click();assert button(t)[0]=='찰스 다윈 다시 싣기';t.close()
        t=visit(390,844);t.get_by_role('button',name='문지르지 않고 시작하기').click();assert t.locator('.call-scene').count();t.close()
        print('마우스와 키보드 passed',flush=True)

        # 다시 온 날: 지켜보던 이름이 돌아오면 첫 화면이 먼저 알려 준다
        t=visit(390,844);t.evaluate("localStorage.setItem('press:watch',JSON.stringify([{item:'박정희',slug:'historical-best-general',name:'박정희 전 대통령',week:'2026-12-20',by:0}]))");item=t.evaluate("BOARDS.flatMap(b=>b.pages.flatMap(p=>p.items)).find(x=>x.name==='박정희 전 대통령').slug");t.evaluate("i=>localStorage.setItem('press:watch',JSON.stringify([{item:i,slug:'historical-best-general',name:'박정희 전 대통령',week:'2026-12-20',by:0}]))",item);t.reload()
        assert '돌아왔다' in t.inner_text('.notebook') and '0곳' in t.inner_text('.notebook'),t.inner_text('.notebook');t.close()
        # 배포 주소: 이름이 든 주소는 그 이름의 1면을 바로 보여 주고, 글로 먼저 뜨는 표지에도 사라진 이름이 있다
        for _ in range(20):
            try:t=visit(390,844,'http://127.0.0.1:8097/?name=%EC%A0%95%EC%A3%BC%EC%98%81');break
            except Exception:time.sleep(.2)
        t.locator('.special h3').wait_for();box=t.locator('.special h3').bounding_box();assert 0<=box['y']<700,box;t.close()
        t=visit(390,844,'http://127.0.0.1:8097/',java_script_enabled=False);text=t.inner_text('#opening-note .torn');assert '다섯 이름이 사라졌다' in text and all(n in text for n in GAPS+['무함마드','Claude','Gemini']) and '12월 20일' in text and '12월 27일' in text and '출처: GenRank.com' in text and '알 수 없습니다' in text,text
        assert t.locator('#opening-note .torn a[href*="/e/"]').count()==17 and t.locator('#opening-note .torn').bounding_box()['y']<t.locator('#first-name').bounding_box()['y']
        assert t.locator('#opening-note a[href*="/e/"]').count()>=69;t.close()
        assert not errors,errors
        print('배포 주소 passed',flush=True);browser.close()
finally:server.kill()
