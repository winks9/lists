from playwright.sync_api import BrowserContext as _C, Browser as _B  # makes a failing step stop after 6 seconds
def _w(f):
    def g(*a,**k):
        r=f(*a,**k); r.set_default_timeout(6000); return r
    return g
_C.new_page=_w(_C.new_page); _B.new_page=_w(_B.new_page)
import os,subprocess,time,json,re
from playwright.sync_api import sync_playwright
A=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S=A+'/tests/out'; U='http://localhost:8772/'
fails=0
def ok(n,c,x=''):
    global fails; fails+=not c; print('PASS' if c else 'FAIL',n,'' if c else x)
from PIL import Image
with sync_playwright() as p:
    b=p.webkit.launch()
    srv=subprocess.Popen(['python3','-m','http.server','8772','--bind','127.0.0.1','-d',A],stderr=subprocess.DEVNULL)
    import atexit; atexit.register(srv.kill); time.sleep(1)
    ctx=b.new_context(**{**p.devices['iPhone 15'],'viewport':{'width':440,'height':956},'user_agent':'Mozilla/5.0 (Linux; Android 15) AppleWebKit/605.1.15 Safari/604.1'}); ctx.set_default_timeout(4000); pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.add_init_script('''(()=>{const v=new EventTarget();let H=0;v.scale=1;v.offsetTop=0;Object.defineProperty(v,'height',{get:()=>innerHeight-H});
      Object.defineProperty(window,'visualViewport',{value:v});window.kb=(h,o)=>{H=h;v.offsetTop=o;v.dispatchEvent(new Event('resize'))}})()''')
    pg.goto(U+'?app'); pg.locator('#starters button').first.click(); pg.evaluate('kb(336,0)'); pg.wait_for_timeout(450)
    act=lambda:pg.locator('#active .text').all_inner_texts(); lab=lambda:pg.locator('#addBtn').get_attribute('aria-label'); foc=lambda:pg.evaluate('document.activeElement.id')=='add'; op=lambda c:pg.evaluate("c=>+getComputedStyle(document.querySelector('#addBtn '+c)).opacity",c)
    ok('empty field shows a tick',lab()=='Finish adding' and op('.tick')==1 and op('.plus')==0); pg.screenshot(path=S+'/b1.png')
    pg.keyboard.type('Milk'); pg.wait_for_timeout(350); ok('typing shows a plus',lab()=='Add' and op('.tick')==0 and op('.plus')==1); pg.screenshot(path=S+'/b2.png'); q0=pg.locator('#addBtn').bounding_box()
    pg.locator('#addBtn').tap(); ok('plus adds and keeps the keyboard',act()==['Milk'] and foc() and lab()=='Finish adding'); pg.locator('#addBtn').tap(); ok('quick double tap does not finish',foc() and act()==['Milk'])
    q=pg.locator('#addBtn').bounding_box(); ok('button never moves',q==q0,(q0,q)); pg.wait_for_timeout(450); pg.screenshot(path=S+'/b3.png')
    pg.locator('#addBtn').tap(); pg.evaluate('kb(0,0)'); pg.wait_for_timeout(1000); ok('tick closes keyboard and field',not foc() and not pg.locator('#add').is_visible() and pg.locator('#plus').is_visible() and pg.evaluate("!document.body.classList.contains('kb')") and act()==['Milk'])
    pg.locator('#plus').tap(); pg.keyboard.type('Eggs'); pg.keyboard.press('Enter'); ok('return adds and stays',act()==['Milk','Eggs'] and foc()); pg.wait_for_timeout(450); pg.keyboard.press('Enter'); pg.wait_for_timeout(200); ok('return on an empty field finishes',not pg.locator('#add').is_visible() and act()==['Milk','Eggs'])
    pg.locator('#plus').tap(); pg.keyboard.type('   '); ok('spaces count as empty',lab()=='Finish adding'); pg.locator('#addBtn').tap(); pg.wait_for_timeout(200); ok('spaces add nothing',not pg.locator('#add').is_visible() and act()==['Milk','Eggs'])
    pg.locator('#homeBtn').click(); pg.wait_for_timeout(450); pg.locator('#newBtn').click(); pg.keyboard.type('Two'); pg.keyboard.press('Enter'); pg.keyboard.type('mi'); pg.locator('#chips button').first.tap(); ok('suggestion keeps the keyboard, then tick',act()==['Milk'] and foc() and lab()=='Finish adding')
    ctx=b.new_context(**{**p.devices['iPhone 15'],'viewport':{'width':440,'height':956}}); ctx.set_default_timeout(4000); pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.add_init_script('''(()=>{const v=new EventTarget();let H=0;v.scale=1;v.offsetTop=0;Object.defineProperty(v,'height',{get:()=>innerHeight-H});
      Object.defineProperty(window,'visualViewport',{value:v});window.kb=(h,o)=>{H=h;v.offsetTop=o;v.dispatchEvent(new Event('resize'))}})()''')
    pg.goto(U+'?app'); pg.locator('#starters button').first.click(); pg.evaluate('kb(336,0)'); pg.wait_for_timeout(500); bw=lambda s:pg.locator(s).bounding_box()['width']; tab=lambda:pg.evaluate('title.tabIndex')
    ok('iPhone: empty field is full width, no button',bw('#add')==408 and pg.evaluate("getComputedStyle(addBtn).opacity")=='0',bw('#add')); ok('iPhone: arrows have nowhere to go',tab()==-1); pg.screenshot(path=S+'/b1.png')
    pg.keyboard.type('Milk'); pg.wait_for_timeout(400); ok('iPhone: plus slides in with text',bw('#addBtn')==52 and op('.plus')==1 and op('.tick')==0); pg.screenshot(path=S+'/b2.png')
    pg.locator('#addBtn').tap(); ok('iPhone: plus adds, keyboard stays',act()==['Milk'] and foc()); pg.wait_for_timeout(500); ok('iPhone: button leaves again',bw('#add')==408); pg.screenshot(path=S+'/b3.png')
    pg.evaluate("document.activeElement.blur()"); pg.evaluate('kb(0,0)'); pg.wait_for_timeout(1000); ok('iPhone: the iOS tick puts the field away',not pg.locator('#add').is_visible() and pg.locator('#plus').is_visible() and tab()==0)
    pg.locator('#plus').tap(); pg.keyboard.type('Eggs'); pg.keyboard.press('Enter'); pg.wait_for_timeout(450); pg.keyboard.press('Enter'); pg.wait_for_timeout(200); ok('iPhone: return on empty field finishes',act()==['Milk','Eggs'] and not pg.locator('#add').is_visible())
    pg.locator('#title').click(); ok('list name can still be edited',pg.evaluate('document.activeElement.id')=='title')
    ok('no page errors',not errs,errs); b.close()
    o=Image.new('RGB',(1340,250),'#888')
    for i in range(3): o.paste(Image.open(S+f'/b{i+1}.png').convert('RGB').resize((440,956)).crop((0,390,440,640)),(i*450,0))
    o.save(S+'/addbtn.png')
print('FAILS',fails)
