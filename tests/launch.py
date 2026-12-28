from playwright.sync_api import BrowserContext as _C, Browser as _B  # makes a failing step stop after 6 seconds
def _w(f):
    def g(*a,**k):
        r=f(*a,**k); r.set_default_timeout(6000); return r
    return g
_C.new_page=_w(_C.new_page); _B.new_page=_w(_B.new_page)
import os,subprocess,time,json,re
from playwright.sync_api import sync_playwright
A=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S=A+'/tests/out'; U='http://localhost:8769/'
fails=0
def ok(n,c,x=''):
    global fails; fails+=not c; print('PASS' if c else 'FAIL',n,'' if c else x)
with sync_playwright() as p:
    b=p.webkit.launch()
    srv=subprocess.Popen(['python3','-m','http.server','8769','--bind','127.0.0.1','-d',A],stderr=subprocess.DEVNULL)
    import atexit; atexit.register(srv.kill); time.sleep(1)
    ctx=b.new_context(**{**p.devices['iPhone 15'],'viewport':{'width':440,'height':956}}); ctx.set_default_timeout(5000); pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.add_init_script("""Object.defineProperty(navigator,'standalone',{get:()=>true});window.L={on:0,asked:0};Object.defineProperty(navigator,'wakeLock',{value:{request:async()=>{L.on++;L.asked++;const t=new EventTarget();t.release=async()=>{L.on--;t.dispatchEvent(new Event('release'))};return t}}})""")
    pg.goto(U); ok('Home Screen app opens the app, not the homepage',pg.url==U and pg.locator('#firstBtn').is_visible()); pg.wait_for_timeout(300); pg.screenshot(path=S+'/m1.png')
    pg.evaluate("localStorage.setItem('lists-app-v1',JSON.stringify({lists:[['Groceries',5,2],['Hardware store',3,0],['Party',4,4],['Costco',12,7],['Camping trip',0,0],['Pool',3,1]].map(([name,n,d],c)=>({id:'l'+c,name,color:c,items:Array.from({length:n},(_,i)=>({id:c+'-'+i,text:'Item '+(i+1),doneAt:i<d?1:0}))}))}))"); pg.reload(); pg.wait_for_timeout(300); pg.screenshot(path=S+'/m2.png')
    names=lambda:pg.locator('#cards b').all_inner_texts(); mid=lambda l:(lambda r:(r['x']+r['width']/2,r['y']+r['height']/2))(l.bounding_box())
    x,y=mid(pg.locator('#cards .grip').first); x3,y3=mid(pg.locator('#cards .grip').nth(2)); pg.mouse.move(x,y); pg.mouse.down(); pg.mouse.move(x,y+10); pg.mouse.move(x,y3+8,steps=10); pg.wait_for_timeout(250); pg.screenshot(path=S+'/m3.png'); pg.mouse.up(); pg.wait_for_timeout(300)
    ok('drag reorders lists',names()[:4]==['Hardware store','Party','Groceries','Costco'],names()); ok('dropping does not open the list',not pg.locator('#view').is_visible()); pg.reload(); ok('list order is saved',names()[2]=='Groceries')
    pg.locator('#cards button').first.focus(); pg.keyboard.press('ArrowDown'); ok('arrow keys move a list',names()[:2]==['Party','Hardware store'],names())
    x,y=mid(pg.locator('#cards .grip').first); pg.mouse.move(x,y); pg.mouse.down(); pg.mouse.move(x-250,y,steps=8); pg.mouse.up(); pg.wait_for_timeout(700); ok('sideways from the handle still deletes',pg.locator('#ask').is_visible()); pg.locator('#askNo').click(); pg.wait_for_timeout(700)
    ok('screen can sleep on home',pg.evaluate('L.on')==0); pg.locator('#cards button').nth(2).click(position={'x':80,'y':30}); pg.wait_for_timeout(500); ok('open list keeps screen on',pg.evaluate('L.on')==1,pg.evaluate('L')); ok('chip counts done items',pg.locator('#clearDone').inner_text()=='Clear 2 done')
    pg.locator('#active .check').nth(3).click(); ok('chip count updates, one lock only',pg.locator('#clearDone').inner_text()=='Clear 3 done' and pg.evaluate('L.on')==1); pg.wait_for_timeout(900); pg.locator('#menuBtn').click(); pg.wait_for_timeout(350); pg.screenshot(path=S+'/m4.png'); pg.locator('#backdrop').click(position={'x':20,'y':500})
    pg.evaluate('letSleep()'); ok('sleeps after idle',pg.evaluate('L.on')==0); pg.locator('#active .check').nth(3).click(); pg.wait_for_timeout(100); ok('a touch wakes it again',pg.evaluate('L.on')==1); pg.locator('#homeBtn').click(); pg.wait_for_timeout(400); ok('lock released on home',pg.evaluate('L.on')==0)
    ok('no page errors',not errs,errs); b.close()
print('FAILS',fails)
