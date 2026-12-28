from playwright.sync_api import BrowserContext as _C, Browser as _B  # makes a failing step stop after 6 seconds
def _w(f):
    def g(*a,**k):
        r=f(*a,**k); r.set_default_timeout(6000); return r
    return g
_C.new_page=_w(_C.new_page); _B.new_page=_w(_B.new_page)
import os,subprocess,time,json,re
from playwright.sync_api import sync_playwright
A=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S=A+'/tests/out'; U='http://localhost:8770/'
fails=0
def ok(n,c,x=''):
    global fails; fails+=not c; print('PASS' if c else 'FAIL',n,'' if c else x)
from PIL import Image
with sync_playwright() as p:
    b=p.webkit.launch()
    srv=subprocess.Popen(['python3','-m','http.server','8770','--bind','127.0.0.1','-d',A],stderr=subprocess.DEVNULL)
    import atexit; atexit.register(srv.kill); time.sleep(1)
    ok('preview picture is the right size and light',Image.open(A+'/preview.jpg').size==(1200,630) and os.path.getsize(A+'/preview.jpg')<300000)
    ctx=b.new_context(**{**p.devices['iPhone 15'],'viewport':{'width':440,'height':956}}); pg=ctx.new_page(); errs=[]; bad=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('response',lambda r:r.status>=400 and bad.append(r.url))
    pg.goto(U); pg.wait_for_url('**/about.html'); ok('browser visitors get the homepage',pg.locator('h1').inner_text()=='The list that keeps up with you'); ok('no sideways scroll on phone',pg.evaluate('document.documentElement.scrollWidth')<=440,pg.evaluate('document.documentElement.scrollWidth'))
    pg.wait_for_timeout(500); pg.screenshot(path=S+'/h1.png'); fr=[f for f in pg.frames if 'demo' in f.url][0]
    ok('demo shows sample lists',fr.locator('#cards b').all_inner_texts()==['Groceries','Weekend trip','Party']); ok('finger over the phone scrolls the page',pg.evaluate("getComputedStyle(document.querySelector('iframe')).pointerEvents")=='none')
    pg.locator('#phone').scroll_into_view_if_needed(); fr.wait_for_function("!atHome&&list().items.some(i=>i.text==='Milk')",timeout=15000); ok('demo adds from a suggestion',True); pg.screenshot(path=S+'/h2.png'); y0=pg.evaluate('scrollY'); ok('a swipe comes before adding',fr.evaluate("list().items.filter(i=>i.doneAt).length")==3)
    fr.wait_for_function("list().items.every(i=>i.doneAt)",timeout=15000); pg.wait_for_timeout(900); pg.screenshot(path=S+'/h3.png'); ok('demo swipes everything done and cheers',fr.locator('#cheer').get_attribute('hidden') is None); ok('demo never moves or saves the page',pg.evaluate('scrollY')==y0 and pg.evaluate("localStorage.getItem('lists-app-v1')") is None)
    pg.screenshot(path=S+'/hfull.png',full_page=True)
    fr.wait_for_function('atHome',timeout=9000); fr.wait_for_function('!atHome',timeout=9000); ok('demo loops',True)
    pg.get_by_role('link',name='Try it in the browser').click(); pg.wait_for_url('**/?app'); pg.wait_for_timeout(300); ok('try it opens an empty app',pg.locator('#firstBtn').is_visible() and pg.locator('#cards button').count()==0)
    pg.evaluate('navigator.serviceWorker.ready.then(()=>1)'); pg.wait_for_timeout(400); pg.goto(U+'about.html'); ok('homepage still opens once the app is saved offline',pg.locator('#why article').count()==4); pg.goto(U); pg.wait_for_url('**/about.html'); ok('link still shows the homepage',True)
    pg.set_viewport_size({'width':320,'height':568}); ok('fits the smallest iPhone',pg.evaluate('document.documentElement.scrollWidth')<=320,pg.evaluate('document.documentElement.scrollWidth')); ok('no missing files',not bad,bad); ok('no page errors',not errs,errs)
    sa=b.new_context(viewport={'width':440,'height':956}).new_page(); sa.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true})"); sa.goto(U+'about.html'); sa.wait_for_url('**/?app'); ok('icon added from the homepage opens the app',sa.locator('#firstBtn').is_visible())
    dk=b.new_page(viewport={'width':1280,'height':800}); dk.goto(U); dk.wait_for_url('**/about.html'); dk.wait_for_timeout(500); dk.screenshot(path=S+'/d1.png',full_page=True); ok('QR first on computers',dk.locator('.qr').is_visible() and dk.locator('.qr').bounding_box()['y']<dk.locator('ol').bounding_box()['y'])
    nj=b.new_context(java_script_enabled=False).new_page(); nj.goto(U); ok('without JavaScript, points to the homepage',nj.get_by_role('link',name='See what it does').is_visible() and not nj.locator('#app').is_visible())
    f=[f for f in dk.frames if 'demo' in f.url][0]; dk.locator('#phone').scroll_into_view_if_needed(); q=dk.locator('#phone').bounding_box(); dk.mouse.click(q['x']+q['width']/2,q['y']+q['height']*.7); ok('visitor can take over the demo',f.locator('#finger').get_attribute('hidden') is not None)
    dk.goto(U+'?app'); dk.wait_for_timeout(300); dk.screenshot(path=S+'/d2.png'); b.close()
    def fit(f,w):
        m=Image.open(S+'/'+f).convert('RGB'); return m.resize((w,round(m.height*w/m.width)))
    ims=[fit('h1.png',330),fit('h2.png',330),fit('h3.png',330),fit('hfull.png',250),fit('d1.png',640)]; W=sum(i.width+10 for i in ims); o=Image.new('RGB',(W,max(i.height for i in ims)),'#888'); x=0
    for i in ims: o.paste(i,(x,0)); x+=i.width+10
    o.save(S+'/homepage.png')
print('FAILS',fails)
