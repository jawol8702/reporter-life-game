"""책상의 단추를 아무 순서로나 눌러도 화면이 멈추지 않고 끝내 인쇄되는지 본다. 씨앗을 고정해 같은 순서를 되풀이한다."""
from pathlib import Path
from playwright.sync_api import sync_playwright

LIFE="""n=>{const run=careerRun(BOARDS),full=run,rec=[],E=[],P=['BD','CE','DF','BE','CD','AF','EF','BC'];
 for(let i=0;i<n;i++){for(let k=0;k<2*P.length;k++){const p=P[(i*3+k)%P.length],e=[p,i%4===3&&k<P.length?'lens':'honest','',false,i%2&&i<17?'senior':'',{evening:i&&i%3===0?'home':'',follow:false,rules:10}],r=lifeIssue(full,rec,...e);
  if(r){e[2]=r.saved;rec.push(r);E.push(e);break}}}
 if(E.length!==n)throw Error('저장본을 만들지 못했다');
 localStorage.setItem('press:reporter:1',JSON.stringify({keys:run.slice(0,9).map(b=>b.week+'/'+b.slug+'/'+b.revision),editions:E,heart:-1,choices:Array(Math.floor(n/3)).fill('base'),evening:n&&n%3===0?'home':'',seen:[]}))}"""
PRESS="""async seed=>{let s=seed;const rnd=()=>(s=s*16807%2147483647)/2147483647,wait=ms=>new Promise(r=>setTimeout(r,ms)),log=[];
 const q=k=>document.querySelector(`#career [data-job="${k}"]:not(:disabled)`);
 for(const k of ['phone','next','answer']){q(k)?.click();await wait(15)}
 if(!q('A'))return {log:['책상에 닿지 못함'],printed:-1};
 for(let i=0;i<60;i++){
  const sel=document.querySelector('#rescue');
  if(sel&&rnd()<.15){sel.selectedIndex=Math.floor(rnd()*sel.options.length);sel.dispatchEvent(new Event('change',{bubbles:true}));log.push('rescue')}
  const open=document.querySelector('dialog[open]'),a=[...document.querySelectorAll('#career [data-job]:not(:disabled)')].filter(e=>!['exit','print','audio','to-copy','to-print'].includes(e.dataset.job)&&(!open||e.closest('dialog')));
  const e=a[Math.floor(rnd()*a.length)];log.push(e.dataset.job);e.click();await wait(3)}
 q('hangup')?.click();await wait(10);
 const pair=()=>document.querySelectorAll('.wire.placed').length;
 // 마감이 다 되어도 본 조합으로 돌아가면 언제나 인쇄할 수 있어야 한다.
 if(pair()<2){const back=document.querySelector('#career [data-job^="swap-"]');if(back)back.click();else for(const w of document.querySelectorAll('.wire:enabled:not(.placed)'))if(pair()<2){document.querySelector(`#career [data-job="${w.dataset.job}"]`).click()}}
 await wait(15);q('print')?.click();await wait(350);
 return {log,printed:JSON.parse(localStorage.getItem('press:reporter:1')).editions.length}}"""

with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome')
    for width,height,issues in ((390,844,range(18)),(1280,800,range(2,18,3))):
        t=browser.new_page(viewport={'width':width,'height':height},offline=True,reduced_motion='reduce');errors=[]
        t.on('pageerror',lambda e:errors.append(str(e)));t.goto(Path('기자의 인생.html').resolve().as_uri())
        for n in issues:
            t.evaluate(LIFE,n);t.reload();r=t.evaluate(PRESS,1000*width+n*77+1)
            assert not errors and r['printed']==n+1,(width,f'제{n+1}호',errors[:1],r['printed'],r['log'][-12:])
        print(width,len(issues),'개 호 마구 누르기 passed',flush=True);t.close()
    browser.close()
