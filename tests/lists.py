from playwright.sync_api import BrowserContext as _C, Browser as _B  # makes a failing step stop after 6 seconds
def _w(f):
    def g(*a,**k):
        r=f(*a,**k); r.set_default_timeout(6000); return r
    return g
_C.new_page=_w(_C.new_page); _B.new_page=_w(_B.new_page)
import os,subprocess,time,json,re
from playwright.sync_api import sync_playwright
A=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S=A+'/tests/out'; U='http://localhost:8768/'
fails=0
def ok(n,c,x=''):
    global fails; fails+=not c; print('PASS' if c else 'FAIL',n,'' if c else x)
with sync_playwright() as p:
    b=p.webkit.launch()
    srv=subprocess.Popen(['python3','-m','http.server','8768','--bind','127.0.0.1','-d',A],stderr=subprocess.DEVNULL)
    import atexit; atexit.register(srv.kill); time.sleep(1)
    ctx=b.new_context(**{**p.devices['iPhone 15'],'viewport':{'width':440,'height':956},'service_workers':'block'}); ctx.route('**/items.js',lambda r:r.fulfill(content_type='text/javascript',body='const IDEAS={food:[],trip:[]}')); ctx.set_default_timeout(4000); pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(U+'?app'); act=lambda:pg.locator('#active .text').all_inner_texts(); chips=lambda:pg.locator('#chips button').all_inner_texts() if pg.locator('#chips').is_visible() else []
    def new(n):
        pg.locator('#firstBtn' if pg.locator('#firstBtn').is_visible() else '#newBtn').click(); pg.keyboard.type(n); pg.keyboard.press('Enter'); pg.wait_for_timeout(450)
    def put(*a):
        for x in a: pg.keyboard.type(x); pg.keyboard.press('Enter')
    def home(): pg.locator('#homeBtn').click(); pg.wait_for_timeout(420)
    box=lambda s:pg.locator(s).bounding_box(); pg.wait_for_timeout(300); pg.screenshot(path=S+'/n1.png')
    H=pg.evaluate('innerHeight'); f=box('#firstBtn'); r=box('#restore'); s=box('#starters'); ok('welcome centered, restore at the bottom',abs(f['x']+f['width']/2-220)<1 and r['y']+r['height']>H-70 and f['y']+f['height']<s['y']<r['y'] and s['x']>=16 and s['x']+s['width']<=424,(f,s,r))
    ok('welcome needs no scrolling',pg.evaluate('home.scrollHeight<=home.clientHeight')); ok('no old wording',pg.get_by_text('first list').count()==0)
    pg.locator('#starters button',has_text='Packing').click(); ok('starter opens named and ready to type',pg.locator('#title').input_value()=='Packing' and pg.evaluate('document.activeElement.id')=='add'); pg.keyboard.type('Socks'); pg.keyboard.press('Enter'); ok('first item goes in',act()==['Socks']); pg.wait_for_timeout(450); pg.screenshot(path=S+'/n2.png')
    home(); ok('one list, welcome gone',pg.locator('#cards button').count()==1 and not pg.locator('#first').is_visible() and pg.locator('#newBtn').is_visible())
    pg.set_viewport_size({'width':320,'height':568}); pg.evaluate('localStorage.clear()'); pg.evaluate("Object.defineProperty(Storage.prototype,'setItem',{value(){}})"); pg.reload(); pg.wait_for_timeout(200); s=box('#starters'); ok('fits the smallest iPhone',pg.locator('#first').is_visible() and s['x']>=0 and s['x']+s['width']<=320 and pg.evaluate('home.scrollWidth<=home.clientWidth'),s)
    pg.set_viewport_size({'width':440,'height':956}); pg.wait_for_timeout(200)
    new('Week 1'); put('Milk','Oat milk','Mild salsa','Eggs','Bred'); ok('nothing suggested that is already on the list',chips()==[])
    pg.keyboard.press('Escape'); pg.locator('#active .text').nth(4).click(); pg.keyboard.press('Backspace'); pg.keyboard.type('ad'); pg.keyboard.press('Enter'); pg.wait_for_timeout(1000); home()
    new('Week 2'); ok('no usuals until used twice',chips()==[]); pg.keyboard.type('mi'); ok('suggests matches, word starts too',set(chips())=={'Milk','Mild salsa','Oat milk'} and chips()[-1]=='Oat milk',chips())
    pg.locator('#chips button',has_text=re.compile('^Milk$')).click()
    ok('chip adds in one tap, stays ready',act()==['Milk'] and pg.locator('#add').input_value()=='' and pg.evaluate("document.activeElement.id")=='add',act())
    pg.keyboard.type('bre'); ok('typo forgotten after rename',chips()==['Brea d'.replace(' ','')] or chips()==['Bread'],chips()); pg.locator('#add').fill(''); put('eggs'); home()
    new('Week 3'); ok('usuals offered before typing',set(x.lower() for x in chips())=={'milk','eggs'},chips()); home(); pg.reload(); pg.locator('#cards button').nth(2).click(); pg.wait_for_timeout(450); pg.locator('#plus').click(); ok('suggestions survive restart',len(chips())==2,chips())
    pg.keyboard.type('<b>x</b>'); pg.keyboard.press('Enter'); ok('text is never treated as code',act()==['<b>x</b>'] and pg.locator('#active b').count()==0)
    put('Rice','Beans','Limes','Coffee'); pg.wait_for_timeout(500); f=pg.locator('footer').bounding_box(); q=pg.locator('#active li').last.bounding_box(); ok('new item clears the chips',q['y']+q['height']<=f['y']+1,(q,f))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(1100); pg.locator('#active .check').nth(1).click(); pg.wait_for_timeout(230); pg.wait_for_timeout(1)
    ok('no cheer until all done',pg.locator('#cheer').get_attribute('hidden') is not None)
    for i in (0,2,3): pg.locator('#active .check').nth(i).click()
    pg.locator('#active .check').nth(4).click(); pg.wait_for_timeout(850); pg.screenshot(path=S+'/n3.png'); ok('cheers when all done',pg.locator('#cheer').get_attribute('hidden') is None and pg.locator('#cheer i').count()==44)
    pg.wait_for_timeout(2300); ok('cheer cleans up',pg.locator('#cheer').get_attribute('hidden') is not None and pg.locator('#cheer i').count()==0)
    home(); pg.locator('#cards button').nth(2).click(); pg.wait_for_timeout(450); ok('no cheer on reopening',pg.locator('#cheer').get_attribute('hidden') is not None)
    pg.locator('#active .check').nth(0).click(); pg.locator('#clearDone').click(); pg.wait_for_timeout(230); pg.screenshot(path=S+'/n4.png'); pg.wait_for_timeout(700); ok('clear folds away only done items',act()==['<b>x</b>'],act())
    pg.get_by_role('button',name='Undo').click(); ok('undo clear brings all back in order',act()==['<b>x</b>','Rice','Beans','Limes','Coffee'],act())
    home(); new('Long'); put(*[f'Thing {i}' for i in range(22)]); ok('no header change while typing',pg.locator('.slim').count()==0); ok('new item added at the end',act()[-1]=='Thing 21')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(1200); hh=lambda:pg.locator('header').bounding_box()['height']; sc=lambda y:pg.locator('#scroll').evaluate('(e,y)=>{e.scrollTop=y}',y)
    sc(0); pg.wait_for_timeout(400); big=hh(); sc(300); pg.wait_for_timeout(400); small=hh(); ok('header slims on scroll',big-small>50,(big,small)); ok('slim shows count',pg.locator('#mini').inner_text()=='0/22' and pg.evaluate("getComputedStyle(mini).opacity")=='1')
    m=pg.evaluate("(()=>{const r=document.createRange();r.selectNodeContents(mini);const a=r.getBoundingClientRect(),b=menuBtn.getBoundingClientRect();return [a.right,b.left,a.left]})()"); ok('count sits beside menu',m[0]<=m[1]+1 and m[2]>300,m); pg.screenshot(path=S+'/n4.png')
    pg.locator('#menuBtn').click(); ok('menu opens from slim header',pg.locator('#menu').is_visible()); pg.locator('#backdrop').click(position={'x':20,'y':300}); pg.wait_for_timeout(350)
    pg.locator('#plus').click(); pg.wait_for_timeout(300); ok('slim header stays put when keyboard opens',hh()==small); pg.keyboard.press('Escape'); pg.wait_for_timeout(1200)
    sc(0); pg.wait_for_timeout(400); ok('full header returns at top',hh()==big); home(); new('Short'); put('a','b','c','d','e','f','g','h','i','j','k','l','m'); pg.keyboard.press('Escape'); pg.wait_for_timeout(1200)
    flips=pg.evaluate("new Promise(r=>{let n=0;new MutationObserver(m=>n+=m.length).observe(view,{attributes:true,attributeFilter:['class']});scroll.scrollTop=9999;setTimeout(()=>r(n),900)})".replace('scroll.scrollTop',"document.getElementById('scroll').scrollTop")); ok('no flicker on borderline lists',flips<=1,flips)
    ok('no page errors',not errs,errs); b.close()
print('FAILS',fails)
