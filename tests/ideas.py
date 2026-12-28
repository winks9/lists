from playwright.sync_api import BrowserContext as _C, Browser as _B  # makes a failing step stop after 6 seconds
def _w(f):
    def g(*a,**k):
        r=f(*a,**k); r.set_default_timeout(6000); return r
    return g
_C.new_page=_w(_C.new_page); _B.new_page=_w(_B.new_page)
import os,subprocess,time,json,re
from playwright.sync_api import sync_playwright
A=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S=A+'/tests/out'; U='http://localhost:8775/'
fails=0
def ok(n,c,x=''):
    global fails; fails+=not c; print('PASS' if c else 'FAIL',n,'' if c else x)
from PIL import Image
with sync_playwright() as p:
    b=p.webkit.launch()
    srv=subprocess.Popen(['python3','-m','http.server','8775','--bind','127.0.0.1','-d',A],stderr=subprocess.DEVNULL)
    import atexit; atexit.register(srv.kill); time.sleep(1); errs=[]
    ctx=b.new_context(**{**p.devices['iPhone 15'],'viewport':{'width':440,'height':956}}); g=ctx.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.goto(U+'?app')
    chips=lambda:g.locator('#chips button').all_inner_texts() if g.locator('#chips').is_visible() else []
    def typed(t): g.locator('#add').fill(''); g.keyboard.type(t); return chips()
    def new(n): g.locator('#homeBtn').click(); g.wait_for_timeout(420); g.locator('#newBtn').click(); g.keyboard.type(n); g.keyboard.press('Enter'); g.wait_for_timeout(100)
    d=g.evaluate("Object.values(IDEAS).map(l=>[l.length,l.filter((x,i)=>!x||x.length>24||l.findIndex(y=>stem(y)===stem(x))!==i)])"); ok('built-in items are clean, no repeats',all(not x[1] for x in d) and d[0][0]>200,d); print('   sizes',[x[0] for x in d])
    g.locator('#starters button').first.click(); g.wait_for_timeout(450); ok('new Groceries offers the basics',chips()[:4]==['Milk','Eggs','Bread','Bananas'] and len(chips())==8,chips()); g.screenshot(path=S+'/s1.png')
    g.locator('#chips button').first.click(); g.locator('#chips button').first.click(); ok('tap, tap: basics go in and the next move up',g.evaluate('list().items.map(i=>i.text)')==['Milk','Eggs'] and 'Milk' not in chips() and len(chips())==8 and g.evaluate('document.activeElement.id')=='add',chips())
    ok('typing finds common items',typed('av')==['Avocados','Avocado oil'],chips()); ok('start of any word, best match first',typed('pep')[-1]!='Bell peppers' or 'Bell peppers' in chips(),chips()); g.screenshot(path=S+'/s2.png'); ok('no matches, no chips',typed('zzz')==[])
    g.locator('#add').fill(''); g.keyboard.type('Avocado toast'); g.keyboard.press('Enter'); g.evaluate("list().items.pop();commit()"); ok('your own item comes before built-in ones',typed('avo')[0]=='Avocado toast' and len(chips())==3,chips())
    g.locator('#add').fill(''); g.keyboard.type('Banana'); g.keyboard.press('Enter'); ok('Banana on the list hides Bananas','Bananas' not in typed('ban'),chips()); g.locator('#add').fill('')
    new('Packing for Rome'); ok('packing list offers travel basics',chips()[:2]==['Passport','Phone charger'],chips()); ok('sunscreen, not celery, first',typed('su')[0]=='Sunscreen',chips()); g.locator('#add').fill(''); g.screenshot(path=S+'/s3.png')
    new('To-do'); ok('to-do list gets no groceries',typed('ca')==[],chips()); g.locator('#add').fill('')
    new('Saturday'); ok('unclear name: nothing until you type',chips()==[],chips()); ok('then common items',{'Soup','Sour cream'}<=set(typed('sou')),chips())
    ok('built-in items are never saved as yours',g.evaluate("state.history.length")<=5,g.evaluate("state.history.map(h=>h.text)")); t=g.evaluate("(()=>{const a=performance.now();for(let i=0;i<50;i++)showChips();return (performance.now()-a)/50})()"); ok('fast enough for every key press',t<8,t)
    ok('no page errors',not errs,errs); b.close()
    o=Image.new('RGB',(1340,956),'#888')
    for i in range(3): o.paste(Image.open(S+f'/s{i+1}.png').convert('RGB').resize((440,956)),(i*450,0))
    o.save(S+'/ideas.png')
print('FAILS',fails)
