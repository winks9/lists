from playwright.sync_api import BrowserContext as _C, Browser as _B  # makes a failing step stop after 6 seconds
def _w(f):
    def g(*a,**k):
        r=f(*a,**k); r.set_default_timeout(6000); return r
    return g
_C.new_page=_w(_C.new_page); _B.new_page=_w(_B.new_page)
import os,subprocess,time,json,re
from playwright.sync_api import sync_playwright
A=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S=A+'/tests/out'; U='http://localhost:8771/'
fails=0
def ok(n,c,x=''):
    global fails; fails+=not c; print('PASS' if c else 'FAIL',n,'' if c else x)
from PIL import Image
with sync_playwright() as p:
    b=p.webkit.launch()
    srv=subprocess.Popen(['python3','-m','http.server','8771','--bind','127.0.0.1','-d',A],stderr=subprocess.DEVNULL)
    import atexit; atexit.register(srv.kill); time.sleep(1)
    base='Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) '; errs=[]; shots=[]
    for name,ua,cls in (('new Safari',base+'Version/26.1 Mobile/15E148 Safari/604.1','dots'),('older Safari',base+'Version/18.5 Mobile/15E148 Safari/604.1','share'),('Instagram',base+'Mobile/15E148 Instagram 390.0','elsewhere'),('Chrome',base+'CriOS/140.0 Mobile/15E148 Safari/604.1','elsewhere')):
        for w,hh in ((440,800),(320,454)):
            ctx=b.new_context(**{**p.devices['iPhone 15'],'viewport':{'width':w,'height':hh},'user_agent':ua}); pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.goto(U+'about.html'); pg.locator('.go .main').scroll_into_view_if_needed(); pg.wait_for_timeout(700); y=pg.evaluate('scrollY')
            pg.get_by_role('link',name='Get Tote').click(); pg.wait_for_timeout(600); d=pg.locator('#install'); q=pg.locator('.sheet').bounding_box()
            ok(f'{name} {w}: right card, fits, page stays put',d.get_attribute('class')==cls and pg.locator('.sheet').is_visible() and q['y']>=40 and q['y']+q['height']<=hh and q['x']>=0 and q['x']+q['width']<=w and pg.evaluate('scrollY')==y,(d.get_attribute('class'),q))
            ok(f'{name} {w}: no ring on close button',pg.evaluate('document.activeElement.className')=='sheet'); ok(f'{name} {w}: right steps',pg.locator('.step:visible').count()=={'dots':3,'share':2,'elsewhere':0}[cls] and pg.locator('.copy').is_visible()==(cls=='elsewhere') and pg.locator('.arrow').is_visible()==(cls!='elsewhere'))
            if w==440: pg.screenshot(path=S+f'/i{len(shots)}.png'); shots.append(f'/i{len(shots)}.png')
            if cls=='elsewhere': pg.locator('.copy').click(); pg.wait_for_timeout(100); ok(f'{name} {w}: link copied or shown',pg.locator('.copy').inner_text() in ('Copied. Now paste it in Safari','winks9.github.io/lists/'),pg.locator('.copy').inner_text())
            pg.locator('.close').click(); ok(f'{name} {w}: closes',not pg.locator('.sheet').is_visible()); ctx.close()
    ctx=b.new_context(**p.devices['iPhone 15']); pg=ctx.new_page(); pg.goto(U+'?app'); pg.locator('#hint a').click(); pg.wait_for_url('**/about.html#install'); pg.wait_for_timeout(500); ok('app hint opens the card',pg.locator('.sheet').is_visible()); pg.mouse.click(10,pg.viewport_size['height']-10); ok('tapping outside closes it',not pg.locator('.sheet').is_visible())
    dk=b.new_page(viewport={'width':1280,'height':800}); dk.goto(U+'about.html'); dk.get_by_role('link',name='Get Tote').click(); dk.wait_for_timeout(900); ok('computers scroll to the steps and QR',not dk.locator('.sheet').is_visible() and dk.evaluate('scrollY')>500)
    ok('no page errors',not errs,errs); b.close()
    o=Image.new('RGB',(1350,800),'#888')
    for i in range(3): o.paste(Image.open(S+shots[i]).convert('RGB').resize((440,800)),(i*450,0))
    o.save(S+'/install.png')
print('FAILS',fails)
