from playwright.sync_api import BrowserContext as _C, Browser as _B  # makes a failing step stop after 6 seconds
def _w(f):
    def g(*a,**k):
        r=f(*a,**k); r.set_default_timeout(6000); return r
    return g
_C.new_page=_w(_C.new_page); _B.new_page=_w(_B.new_page)
import os,subprocess,time,json,re
from playwright.sync_api import sync_playwright
A=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S=A+'/tests/out'; U='http://localhost:8767/'
fails=0
def ok(n,c,x=''):
    global fails; fails+=not c; print('PASS' if c else 'FAIL',n,'' if c else x)
with sync_playwright() as p:
    b=p.webkit.launch()
    srv=subprocess.Popen(['python3','-m','http.server','8767','--bind','127.0.0.1','-d',A],stderr=subprocess.DEVNULL)
    import atexit; atexit.register(srv.kill); time.sleep(1)
    ctx=b.new_context(**{**p.devices['iPhone 15'],'viewport':{'width':440,'height':956}}); ctx.set_default_timeout(4000); pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    # A stand-in for the iOS keyboard: arrives late, and can also push the page up.
    pg.add_init_script('''(()=>{const v=new EventTarget();let H=0;v.scale=1;v.offsetTop=0;Object.defineProperty(v,'height',{get:()=>innerHeight-H});
      Object.defineProperty(window,'visualViewport',{value:v});window.kb=(h,o)=>{H=h;v.offsetTop=o;v.dispatchEvent(new Event('resize'))}})()''')
    pg.goto(U+'?app'); FULL=pg.evaluate('innerHeight')
    R=lambda s:pg.evaluate("s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.top,r.bottom]}",s)
    pg.locator('#firstBtn').click(); t=R('#title'); a=R('#app'); ok('new list: title on screen, room made before keyboard',t[0]>=0 and t[1]<a[1]<FULL*.6,(t,a))
    pg.evaluate('kb(336,0)'); pg.wait_for_timeout(450); t=R('#title'); ok('new list: title visible with keyboard',0<=t[0] and t[1]<FULL-336,t)
    pg.keyboard.type('Groceries'); pg.keyboard.press('Enter'); pg.wait_for_timeout(100)
    f=R('footer'); ok('text bar touches keyboard',abs(f[1]-(FULL-336))<1,(f,FULL-336)); f=R('#add'); ok('small even gap under field',8<=FULL-336-f[1]<=12,f)
    for i in range(12): pg.keyboard.type(f'Item {i}'); pg.keyboard.press('Enter')
    pg.wait_for_timeout(500); l=R('#active li:last-child'); f=R('footer'); ok('newest item sits above the bar',l[1]<=f[0]+1,(l,f)); ok('header still in place',0<=R('#title')[0]<60)
    pg.evaluate('kb(336,140)'); pg.wait_for_timeout(100); t=R('#title'); f=R('footer'); ok('if iOS still shifts, app follows',t[0]>=140 and abs(f[1]-(140+FULL-336))<1,(t,f)); pg.evaluate('kb(336,0)')
    pg.screenshot(path=S+'/kb.png')
    pg.evaluate('document.activeElement.blur()'); pg.evaluate('kb(0,0)'); pg.wait_for_timeout(900); a=R('#app'); ok('full height after closing',a[0]==0 and abs(a[1]-FULL)<1,a)
    H=lambda:[R(s) for s in ('#title','#count','#track','#homeBtn','#menuBtn')]; h0=H(); pg.locator('#plus').click(); h1=H(); f=R('footer'); ok('bar opens where keyboard will be',abs(f[1]-(FULL-336))<2,f); pg.evaluate('kb(336,0)'); pg.wait_for_timeout(100); ok('and does not jump',abs(R('footer')[1]-f[1])<1); ok('header identical with keyboard open',h0==h1==H(),(h0,h1,H())); pg.screenshot(path=S+'/kb.png')
    pg.evaluate('kb(600,0)'); pg.wait_for_timeout(50); ok('small space: count hides, title stays',not pg.locator('#count').is_visible() and R('#title')==h0[0]); pg.evaluate('kb(336,0)')
    pg.evaluate('document.activeElement.blur()'); pg.evaluate('kb(0,0)'); pg.wait_for_timeout(900)
    pg.locator('#scroll').evaluate('e=>e.scrollTop=9999'); pg.wait_for_timeout(100); pg.locator('#active .text').last.click(); l=R('#active li:last-child'); ok('editing a low item: visible above keyboard',l[1]<=FULL-336 and R('#title')[0]>=0,l)
    pg.evaluate('document.activeElement.blur()'); pg.wait_for_timeout(200)
    pg.locator('#plus').click(); pg.wait_for_timeout(1100); a=R('#app'); ok('no keyboard (Bluetooth): returns to full height',abs(a[1]-FULL)<1,a)
    ok('page has nothing to scroll',pg.evaluate("(()=>{window.scrollTo(0,62);document.documentElement.scrollTop=62;document.body.scrollTop=62;return [scrollY,document.documentElement.scrollTop,document.body.scrollTop,document.documentElement.scrollHeight-document.documentElement.clientHeight]})()")==[0,0,0,0])
    n=pg.locator('#active li').count(); sw=open(A+'/sw.js').read()
    pg.evaluate("document.activeElement.blur()"); pg.evaluate("window.mark=1; newVersion=true; useNewVersion()"); ok('update waits while a list is open',pg.evaluate('window.mark')==1)
    pg.locator('#homeBtn').click(); pg.wait_for_timeout(1200); ok('update applies on home, lists kept',pg.evaluate('window.mark')is None and pg.locator('#cards span').inner_text()==f'0/{n}',pg.locator('#cards span').all_inner_texts())
    ok('home shows version',pg.locator('#version').is_visible() and pg.locator('#version').inner_text()=='v'+re.search(r"VERSION = '(.*?)'",open(A+'/app.js').read())[1]); pg.screenshot(path=S+'/ver.png')
    ok('page never scrolled',pg.evaluate('scrollY')==0); ok('no page errors',not errs,errs); b.close()
print('FAILS',fails)
