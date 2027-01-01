"""배경음악: 첫 조작 뒤 시작, 소리 끄기와 저장, 장면별 곡 전환, 음량과 찌그러짐을 Chrome에서 확인한다."""
from pathlib import Path
import base64,sys
from playwright.sync_api import sync_playwright
out=Path('work/check');out.mkdir(exist_ok=True,parents=True)
RENDER="""async ([mood,bars])=>{
  let total=0;for(let n=0;n<bars;n++){const b=musicBar(mood,n);total+=b.beat*b.beats}
  const ctx=new OfflineAudioContext(1,Math.ceil((total+1)*44100),44100),gain=ctx.createGain()
  gain.gain.value=.9;gain.connect(ctx.destination)
  let at=.05;for(let n=0;n<bars;n++)at+=playBar(ctx,gain,mood,n,at)
  const data=(await ctx.startRendering()).getChannelData(0),pcm=new Int16Array(data.length)
  let peak=0,sum=0;data.forEach((x,i)=>{peak=Math.max(peak,Math.abs(x));sum+=x*x;pcm[i]=Math.max(-1,Math.min(1,x))*32767})
  let raw='';const bytes=new Uint8Array(pcm.buffer);for(let i=0;i<bytes.length;i+=32768)raw+=String.fromCharCode(...bytes.subarray(i,i+32768))
  return {peak,rms:Math.sqrt(sum/data.length),seconds:data.length/44100,pcm:btoa(raw)}}"""
SPY="""window.made=0;const old=AudioContext.prototype.createOscillator;
  AudioContext.prototype.createOscillator=function(){window.made++;window.ctx=this;return old.call(this)}"""
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome')
    t=b.new_page(viewport={'width':390,'height':844},offline=True,reduced_motion='reduce');t.set_default_timeout(4000)
    errors=[];t.on('pageerror',lambda e:errors.append(str(e)))
    t.add_init_script(SPY);t.goto(Path('기자의 인생.html').resolve().as_uri())
    go=lambda k:t.locator(f'#career [data-job="{k}"]').first.click()
    made=lambda:t.evaluate('window.made')
    assert made()==0,'누르기 전에는 소리가 없어야 한다'
    go('phone');t.wait_for_timeout(300);first=made();assert first>10,first
    t.wait_for_timeout(3500);assert made()>first,'다음 마디가 이어져야 한다'
    go('audio');t.wait_for_timeout(100);quiet=made();t.wait_for_timeout(3500)
    assert made()==quiet,'끈 뒤에는 음표를 만들지 않는다'
    t.reload();assert t.locator('[data-job="audio"]').inner_text()=='소리 켜기','끈 상태는 다시 열어도 유지한다'
    go('phone');t.wait_for_timeout(300);assert made()==0
    go('audio');t.wait_for_timeout(300);assert made()>10
    go('answer');note=lambda:t.inner_text('.style-note')
    assert '사실만' in note()
    go('C');go('D');go('type');assert '정기구독' in note()
    go('lens');assert '빠진 이름' in note();t.screenshot(path=out/'style-note-390.png')
    # 새 조합의 시계 소리가 예약된 300ms 안에 퍼즐로 나간다.
    t.evaluate("""() => {
        document.querySelector('#career [data-job="A"]').click()
        location.hash='?puzzle'
    }""")
    t.locator('.game-launch').wait_for()
    left=made();t.wait_for_timeout(3500)
    assert made()==left,'뒤늦은 시계 소리로 퍼즐에서 음악이 다시 시작되지 않는다'
    for mood,bars in (('desk',16),('night',8),('end',8)):
        r=t.evaluate(RENDER,[mood,bars])
        assert .05<r['peak']<.6 and .01<r['rms']<.12,(mood,r['peak'],r['rms'])
        print(mood,f"{r['seconds']:.0f}초 최대 {r['peak']:.2f} 평균 {r['rms']:.3f}",flush=True)
        if len(sys.argv)>1:
            import wave
            with wave.open(str(Path(sys.argv[1])/f'{mood}.wav'),'wb') as w:w.setparams((1,2,44100,0,'NONE',''));w.writeframes(base64.b64decode(r['pcm']))
    assert not errors,errors
    b.close()
