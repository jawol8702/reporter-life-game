"""움직임: 종이 끌어 놓기, 교체 제한, 윤전기 장면과 건너뛰기, 연출 전 저장, 숫자 공개, 효과음 크기를 확인한다."""
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=Path('기자의 인생.html').resolve().as_uri()
LOUD="""async kind=>{const ctx=new OfflineAudioContext(1,44100*4,44100);playSound(ctx,ctx.destination,kind,2.4)
  return (await ctx.startRendering()).getChannelData(0).reduce((a,x)=>Math.max(a,Math.abs(x)),0)}"""
# 18호를 마치고 은퇴 직전인 저장본. 7호에 광고를 한 번 받았다.
SEED="""()=>{const run=careerRun(BOARDS).slice(0,9),rec=[],full=run.concat(run),P=['AB','AC','AD','AE','AF','BC','BD','BE','BF','CD','CE','CF','DE','DF','EF'];
 for(let i=0;i<18;i++){let b=null,a=null;for(const p of P)for(const [pol,ad] of [['honest',false],['lens',false],['honest',i===6]]){const e=[p,pol,'',ad,i?'senior':'',{evening:i&&i%3===0?'home':'',follow:false,rules:7}],r=lifeIssue(full,rec,...e);if(!r)continue;const v=r.delta+r.trust+(r.ad?500:0)+(pol==='lens'&&i%4===1?60:0);if(b===null||v>b){b=v;a=[e,r]}}
  a[0][2]=a[1].saved;rec.push(a[1]);(window.E??=[]).push(a[0])}
 localStorage.setItem('press:reporter:1',JSON.stringify({keys:run.map(b=>b.week+'/'+b.slug+'/'+b.revision),editions:E,heart:-1,choices:Array(6).fill('base'),evening:''}))}"""
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome')
    def desk(**kw):
        t=b.new_page(offline=True,**kw);t.set_default_timeout(5000);t.errors=[]
        t.on('pageerror',lambda e:t.errors.append(str(e)));t.goto(URL)
        t.go=lambda k:t.locator(f'#career [data-job="{k}"]').first.click()
        t.saved=lambda:t.evaluate("JSON.parse(localStorage.getItem('press:reporter:1')||'{\"editions\":[]}').editions.length")
        t.placed=lambda:''.join(sorted(t.locator('.wire.placed').evaluate_all('a=>a.map(x=>x.dataset.job)')))
        t.go('phone');t.go('answer');return t
    t=desk(viewport={'width':1280,'height':800})
    def drag(letter,target):
        a=t.locator(f'.wire[data-job="{letter}"]').bounding_box();z=t.locator(target).first.bounding_box()
        t.mouse.move(a['x']+60,a['y']+30);t.mouse.down()
        t.mouse.move(a['x']+100,a['y']+40,steps=3);assert t.locator('.flying-paper').count()>=1
        t.mouse.move(z['x']+z['width']/2,z['y']+z['height']/2,steps=8);t.wait_for_timeout(60);t.mouse.up()
    drag('B','[data-job="slot0"]');assert t.placed()=='B'
    drag('C','.galley');assert t.placed()=='BC','조판대 어디에 놓아도 된다'
    drag('D','.wires h2');assert t.placed()=='BC','엉뚱한 곳에 놓으면 되돌아간다'
    drag('E','[data-job="slot1"]');assert t.placed()=='BE','놓은 칸의 원고를 바꾼다'
    drag('F','[data-job="slot1"]');assert t.placed()=='BF'
    t.wait_for_timeout(700);assert not t.locator('.flying-paper').count()
    assert not t.locator('.wire:not(.placed):enabled').count(),'끌어 놓아도 세 조합까지다'
    t.go('print');assert t.locator('.printing-now canvas').is_visible()
    assert t.saved()==1,'연출이 시작되기 전에 발행을 저장한다'
    t.keyboard.press('Enter');t.wait_for_timeout(200);assert t.saved()==1
    t.locator('.newsstand').wait_for();assert not t.locator('.printing-now').count()
    t.wait_for_timeout(1700);shown=t.inner_text('.newsstand .cash-row')
    t.go('next');t.go('answer');cash=t.inner_text('.folio-top [data-job="why-coin"]').strip()
    assert cash.endswith('만') and shown.strip().startswith(cash),(shown,cash)
    t.go('C');t.go('D');t.go('print');t.wait_for_timeout(500);t.locator('.printing-now').click()
    t.locator('.newsstand').wait_for(timeout=600);assert t.saved()==2,'눌러서 건너뛴다'
    assert not t.errors,t.errors;print('PC 끌어 놓기와 건너뛰기 passed',flush=True);t.close()
    t=desk(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    t.locator('[data-job="B"]').first.tap();t.locator('[data-job="D"]').first.tap();assert t.placed()=='BD'
    t.locator('[data-job="print"]').tap();t.locator('.front-sheet h2').wait_for()
    t.locator('.newsstand').wait_for(timeout=6000);assert t.saved()==1 and not t.errors,t.errors
    assert t.evaluate("document.documentElement.scrollWidth<=innerWidth")
    print('휴대폰 누르기와 전체 연출 passed',flush=True);t.close()
    for size,calm in (((390,844),None),((1280,800),None),((390,844),'reduce')):
        t=b.new_page(viewport={'width':size[0],'height':size[1]},offline=True,reduced_motion=calm);t.set_default_timeout(8000);errs=[]
        t.on('pageerror',lambda e:errs.append(str(e)));t.goto(URL);t.evaluate(SEED);t.reload()
        go=lambda k:t.locator(f'#career [data-job="{k}"]').first.click()
        go('phone')
        if calm:
            for _ in range(3):go('rewind')
        else:
            go('rewind');assert t.locator('.lamp-sheet').count()==18
            t.locator('.lamp-voice.on').wait_for();assert t.inner_text('.lamp-age')=='65세' and '“' in t.inner_text('.lamp-voice')
            voice=t.locator('.lamp-voice').bounding_box();assert voice['y']+voice['height']<=size[1],voice
            if size[0]==1280:
                t.wait_for_function("document.querySelector('.lamp-age').textContent==='37세'&&document.querySelector('.lamp-voice.on')",timeout=12000)
                t.keyboard.press('Escape')
            else:t.locator('.lamp-skip').click()
        assert not t.locator('.lantern').count() and t.locator('.keep-cut').count()==3
        assert ['18','7','1']==[x.split('제')[1].split('호')[0] for x in t.locator('.keep-cut').all_inner_texts()]
        go('remember-6');assert '은퇴' in t.inner_text('#career') and not errs,errs;t.close()
    print('은퇴 주마등 passed',flush=True)
    t=desk(viewport={'width':390,'height':844},reduced_motion='reduce')
    t.go('B');assert not t.locator('.flying-paper').count()
    t.go('D');t.go('print');assert t.locator('.newsstand').is_visible() and not t.locator('.printing-now').count()
    loud={k:round(t.evaluate(LOUD,k),2) for k in ('phone','paper','lift','drop','print','whoosh','slam','tick','rewind')}
    assert all(.004<v<.8 for v in loud.values()),loud
    assert loud['slam']>loud['paper'] and not t.errors
    print('움직임 줄이기 passed, 최대 음량',loud,flush=True)
    b.close()
