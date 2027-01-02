"""Local four-party media smoke. Requires Chrome, Python Playwright and built assets.
No production data, external ICE server, microphone, webcam or voice service.
"""
import asyncio
import os
from pathlib import Path
import secrets
import subprocess
import time
from playwright.async_api import async_playwright

ORIGIN = 'http://127.0.0.1:4298'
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
STATS = """async () => Promise.all([...peers.values()].map(async ({pc,member})=>{
 const values=[...(await pc.getStats()).values()];
 const incoming=values.filter(v=>v.type==='inbound-rtp');
 const total=(mid,field)=>incoming.filter(r=>r.mid===pc.getTransceivers()[mid]?.mid)
  .reduce((n,item)=>n+(item[field]||0),0);
 return {source:member.name,audio:total(0,'packetsReceived'),video:total(1,'framesDecoded')};
}))"""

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
        if armed and target.endswith('/media') and route.request.method=='POST':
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
    await host.click('#createForm .create-room')
    await host.wait_for_selector('#meeting',state='visible')
    await host.evaluate("""async()=>{state=await api('lesson',{captionsEnabled:false,captionsAudience:'all'}); renderState()}""")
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
    await all_wait("""state.you.status==='accepted' && !state.lesson.captionsEnabled && peers.size===3 &&
      [...peers.values()].every(p=>p.pc.connectionState==='connected')""")
    print('Approved 3 requests, 4 participants, 6 mesh connections',flush=True)
    await asyncio.gather(*(p.click('#mic') for p in pages))
    await all_wait("!!audioStream && audioStream.getAudioTracks()[0].enabled")
    for p in pages:
        await p.click('#camera')
    await all_wait("!!cameraStream && [...peers.values()].every(p=>p.member.media?.camera && p.member.media?.microphone)")
    async def sample():
        batches=await asyncio.gather(*(p.evaluate(STATS) for p in pages))
        return {(i,m['source']):m for i,batch in enumerate(batches) for m in batch}
    async def progression(before):
        for i in range(16):
            await asyncio.sleep(.7)
            after=await sample()
            if len(after)==12 and after.keys()==before.keys() and all(
                m['audio']>before[k]['audio'] and m['video']>before[k]['video']
                for k,m in after.items()):
                return after
        raise AssertionError(('Expected decoded frames and audio packets on all 12 paths',after))
    await progression(await sample())
    print('Audio packets and decoded video advancing on 12/12 receiving paths',flush=True)
    await host.wait_for_function("lastMedia && JSON.parse(lastMedia).microphone===true")
    armed=True
    try:
        await host.click('#mic')
        await host.wait_for_function("!audioStream && !document.querySelector('#mic').disabled")
        await asyncio.wait_for(held.wait(),timeout=6)
        await asyncio.sleep(.35)
        start=time.perf_counter()
        await host.click('#mic')
        await host.wait_for_function("audioStream?.getAudioTracks()[0]?.readyState==='live' && !document.querySelector('#mic').disabled")
        elapsed=round((time.perf_counter()-start)*1000)
        # Wait for media to resume before acknowledging the outstanding mute POST.
        await asyncio.sleep(.45)
        await progression(await sample())
        print('Mic control live after',elapsed,'ms. Media advancing with pending status request.',flush=True)
    finally:
        armed=False
        pause.set()
    await all_wait("[...peers.values()].every(p=>p.member.media?.microphone)")
    await host.click('#mic')
    await host.wait_for_function("!audioStream")
    await all_wait("[...peers.values()].every(p=>p.member.role!=='teacher'||!p.member.media?.microphone)")
    assert all(await asyncio.gather(*(p.evaluate("!!audioStream") for p in pages[1:])))
    await host.click('#mic')
    await all_wait("[...peers.values()].every(p=>p.member.media?.microphone)")
    await progression(await sample())
    if errors:
        raise AssertionError(errors[:4])
    print('Second mute/unmute and recovery checked. No page errors or external voice calls.',flush=True)

async def main():
    invite=''.join(secrets.choice('0123456789') for _ in range(8))
    env={k:v for k,v in os.environ.items() if k.upper() in {
        'PATH','PATHEXT','SYSTEMROOT','WINDIR','HOME','USERPROFILE','TEMP','TMP','LOCALAPPDATA','APPDATA'}}
    env.update(PORT='4298',AULA_CLOUD_DATA_DIR='memory://',TEACHER_INVITE_CODE=invite)
    server=subprocess.Popen(['node','dev-cloud.mjs'],cwd=ROOT,env=env,stdout=subprocess.PIPE,
         creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    try:
        line=await asyncio.wait_for(asyncio.to_thread(server.stdout.readline),timeout=30)
        if b'http://localhost:4298' not in line or server.poll() is not None:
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
