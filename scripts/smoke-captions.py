"""Four-party caption flow. Only the ASR callback and microphone are simulated. Requires Chrome, Python Playwright and built assets.
No production data, external ICE server, microphone, webcam or voice service.
"""
import asyncio
import os
from pathlib import Path
import secrets
import subprocess
import time
from playwright.async_api import async_playwright

ORIGIN = 'http://127.0.0.1:4296'
ROOT = Path(__file__).resolve().parent.parent
START = """
localStorage.setItem('aulaInterfaceLanguage','pt');
const RTC = window.RTCPeerConnection;
window.RTCPeerConnection = class extends RTC {
 constructor(options){super({...options,iceServers:[]});}
 setConfiguration(options){super.setConfiguration({...options,iceServers:[]});}
};
window.SpeechRecognition=window.webkitSpeechRecognition=undefined;
"""
async def run(browser, invite):
    errors=[]
    pages=[]
    pause=asyncio.Event()
    held=asyncio.Event()
    armed=False
    async def guard(route):
        target=route.request.url
        if not target.startswith(ORIGIN+'/'):
            await route.abort()
            return
        if target.endswith(('/asr','/soniox','/videovoice','/translate','/ice')):
            errors.append('unexpected external service request')
            await route.abort()
            return
        if armed and target.endswith('/transcript') and route.request.method=='POST':
            data=route.request.post_data_json
            if not data.get('payload',{}).get('ciphertext') or any(k in data for k in ['text','translations','rawText']): errors.append('clear text in transcript')
            held.set()
            await pause.wait()
        await route.continue_()
    for _ in range(4):
        c=await browser.new_context(viewport={'width':1240,'height':800},permissions=['microphone','camera'],service_workers='block')
        await c.route('**/*',guard)
        await c.add_init_script(START)
        p=await c.new_page()
        p.on('pageerror',lambda e:errors.append(str(e)[:100]))
        p.set_default_timeout(25000)
        pages.append(p)
    host=pages[0]
    await host.goto(ORIGIN,wait_until='domcontentloaded')
    await host.locator('[data-access="register"]:visible').first.click()
    await host.fill('#email','disposable@example.invalid')
    await host.fill('#password',secrets.token_hex(16))
    await host.fill('#inviteCode',invite)
    await host.click('#accessSubmit')
    await host.fill('#teacherDisplayName','Teacher')
    await host.fill('#roomTitle','Loopback')
    await host.select_option('#teacherLanguage','en')
    await host.select_option('#targetLanguage','zh')
    await host.click('#createForm .create-room')
    await host.wait_for_selector('#meeting',state='visible')
    await host.evaluate("""async()=>{state=await api('lesson',{captionsEnabled:true,captionsAudience:'all'}); renderState()}""")
    link=await host.input_value('#inviteLink')
    assert link.startswith(ORIGIN+'/')
    async def join(i,p):
        await p.goto(link,wait_until='domcontentloaded')
        await p.fill('#studentName','Student '+str(i))
        await p.click('#joinForm button.primary')
    await asyncio.gather(*(join(i,p) for i,p in enumerate(pages[1:],1)))
    for _ in range(3):
        await host.locator('#requestList .primary').first.click()
    async def all_wait(predicate):
        await asyncio.gather(*(p.wait_for_function(predicate,timeout=45000) for p in pages))
    await all_wait("""state.you.status==='accepted' && state.lesson.captionsEnabled && peers.size===3 &&
      [...peers.values()].every(p=>p.pc.connectionState==='connected')""")
    await all_wait("[...peers.values()].every(p=>p.captions?.readyState==='open')")
    async def arm(p):
        await p.evaluate("""async()=>{
          profile.speechProvider='soniox';profile.remoteTranslation=true;
          window.speechEngine={start:async(_,cfg)=>{window.fixture=cfg},stop:async()=>{},abort(){}};
          await document.getElementById('mic').click();
        }""")
        await p.wait_for_function('!!window.fixture')
    await asyncio.gather(*(arm(p) for p in pages))
    armed=True
    try:
        async def speech(p,i):
            await p.evaluate("""async i=>{
              const target=i===0?'zh':'en',text=i===0?'Good morning':'你好'+i;
              const translation=i===0?'早上好':'Hello '+i;
              fixture.preview({turn:'one',text,target,translation});
              await fixture.text(text,{turn:'one',target,translation:''});
              await fixture.text(i===0?'My second sentence':'再见'+i,{turn:'two',target,translation:i===0?'第二句':'Bye '+i});
            }""",i)
        await asyncio.gather(*(speech(p,i) for i,p in enumerate(pages)))
        await asyncio.wait_for(held.wait(),timeout=5)
        await all_wait("records.size===8")
        for p in pages:
            stats=await p.evaluate("""()=>[...records.values()].map(r=>[r.data.pending,r.data.provisional,r.translations[translationTarget(r.data.language)],r.data.liveTurnId])""")
            assert len(stats)==8 and all(row[0] and row[2] for row in stats),stats
            assert sum(1 for row in stats if row[1])==4
            assert len(set(row[3] for row in stats))==8
        print('Before acknowledgement: all 8 bilingual turns on each screen, including 4 exact recoveries')
    finally:
        pause.set()
    await all_wait("pendingWrites.size===0 && records.size===8 && [...records.values()].every(r=>!r.data.pending)")
    print('All persisted, no duplicates, encrypted bodies verified')
    assert not errors,errors
    await host.evaluate("""async()=>{state=await api('lesson',{captionsEnabled:true,captionsAudience:'teacher'});renderState()}""")
    await all_wait("state.lesson.captionsAudience==='teacher'")
    await pages[1].evaluate("""()=>fixture.text('私密句',{turn:'secret',target:'en',translation:'Reserved words'})""")
    await host.wait_for_function("[...records.values()].some(r=>r.data.text==='私密句')")
    await asyncio.sleep(1)
    for p in pages[1:]:
        assert not await p.evaluate("""()=>[...records.values()].some(r=>r.data.text==='私密句') || document.body.innerText.includes('Reserved words')""")
    print('Teacher-only mode: private fragment delivered exclusively to teacher')
async def main():
    invite=''.join(secrets.choice('0123456789') for _ in range(8))
    env={k:v for k,v in os.environ.items() if k.upper() in {
        'PATH','PATHEXT','SYSTEMROOT','WINDIR','HOME','USERPROFILE','TEMP','TMP','LOCALAPPDATA','APPDATA'}}
    env.update(PORT='4296',AULA_CLOUD_DATA_DIR='memory://',TEACHER_INVITE_CODE=invite)
    server=subprocess.Popen(['node','dev-cloud.mjs'],cwd=ROOT,env=env,stdout=subprocess.PIPE,
         creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    try:
        line=await asyncio.wait_for(asyncio.to_thread(server.stdout.readline),timeout=30)
        if b'http://localhost:4296' not in line or server.poll() is not None:
            raise RuntimeError('Unable to start private local test server')
        async with async_playwright() as w:
            browser=await w.chromium.launch(channel='chrome',headless=True,args=[
                '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--mute-audio',
                '--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling',
                '--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-networking'])
            try:
                await run(browser,invite)
            finally:
                await browser.close()
    finally:
        if server.poll() is None:
            server.terminate()
            server.wait(timeout=10)
        server.stdout.close()

if __name__=='__main__':
    asyncio.run(main())
