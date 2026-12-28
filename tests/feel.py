from playwright.sync_api import BrowserContext as _C, Browser as _B  # makes a failing step stop after 6 seconds
def _w(f):
    def g(*a,**k):
        r=f(*a,**k); r.set_default_timeout(6000); return r
    return g
_C.new_page=_w(_C.new_page); _B.new_page=_w(_B.new_page)
import os,subprocess,time,json,re
from playwright.sync_api import sync_playwright
A=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S=A+'/tests/out'; U='http://localhost:8774/'
fails=0
def ok(n,c,x=''):
    global fails; fails+=not c; print('PASS' if c else 'FAIL',n,'' if c else x)
from PIL import Image
with sync_playwright() as p:
    b=p.webkit.launch()
    srv=subprocess.Popen(['python3','-m','http.server','8774','--bind','127.0.0.1','-d',A],stderr=subprocess.DEVNULL)
    import atexit; atexit.register(srv.kill); time.sleep(1); errs=[]
    ctx=b.new_context(**{**p.devices['iPhone 15'],'viewport':{'width':440,'height':956},'service_workers':'block'}); ctx.route('**/items.js',lambda r:r.fulfill(content_type='text/javascript',body='const IDEAS={food:[],trip:[]}')); g=ctx.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.goto(U+'?app')
    def put(*a):
        for x in a: g.keyboard.type(x); g.keyboard.press('Enter')
    items=lambda:g.evaluate("list().items.map(i=>i.text+(i.doneAt?'*':''))"); chips=lambda:g.locator('#chips button').all_inner_texts() if g.locator('#chips').is_visible() else []
    top=lambda s,i:g.locator(s).nth(i).evaluate('e=>e.getBoundingClientRect().top'); shot=lambda n:g.screenshot(path=S+f'/f{n}.png')
    g.locator('#starters button').first.click(); put('One','Two','Three','Four','Five'); g.keyboard.press('Escape'); g.wait_for_timeout(700)
    # Reordering glides
    r=g.locator('#active .grip').nth(0).bounding_box(); x,y=r['x']+20,r['y']+28; t1=top('#active li',1); g.mouse.move(x,y); g.mouse.down(); g.mouse.move(x,y+8); g.mouse.move(x,y+64); a=g.evaluate("[...active.children].map(e=>[e.innerText,new DOMMatrix(getComputedStyle(e).transform).m42])"); ok('neighbor starts from where it was',a[0][0]=='Two' and 20<a[0][1]<=58,a)
    g.wait_for_timeout(300); ok('then settles',abs(g.evaluate("new DOMMatrix(getComputedStyle(active.children[0]).transform).m42"))<.5)
    seq=[]
    for d in list(range(50,220,6))+list(range(220,120,-6)): g.mouse.move(x,y+d); seq.append(g.evaluate("[...active.children].map(e=>e.innerText).join()"))
    flips=sum(a!=b for a,b in zip(seq,seq[1:])); ok('no flicker while neighbors slide',flips<=5,flips); shot(1)
    lifted=g.locator('li.drag').evaluate('e=>e.getBoundingClientRect().top'); g.mouse.up(); q=g.locator('li.land').evaluate('e=>e.getBoundingClientRect().top'); order=items(); ok('dropped row starts where it was let go',abs(q-lifted)<12,(lifted,q)); ok('order saved at once',g.evaluate("JSON.parse(localStorage.getItem('lists-app-v1')).lists[0].items.map(i=>i.text)")==order and order!=['One','Two','Three','Four','Five'],order)
    g.wait_for_timeout(400); ok('landing cleans up',g.locator('.land,.landing,.drag').count()==0 and items()==order)
    # Finished list
    for i in range(5): g.locator('#active .check').nth(i).click()
    g.wait_for_timeout(3000); e=g.locator('#empty').bounding_box(); c=g.locator('#clearDone').bounding_box(); u=g.locator('#again').bounding_box(); ok('message, then both chips on one line',e['y']<c['y']==u['y'] and c['x']+c['width']<u['x'] and u['x']+u['width']<=424,(e,c,u)); shot(2)
    g.locator('#again').click(); ok('use again unchecks everything',not any(i.endswith('*') for i in items()) and not g.locator('#again').is_visible()); g.locator('#toast button').click(); ok('and can be undone',all(i.endswith('*') for i in items())); g.wait_for_timeout(300)
    # Menu
    g.locator('#menuBtn').click(); g.wait_for_timeout(300); g.locator('#backdrop').click(position={'x':20,'y':500}); ok('menu fades instead of vanishing',g.locator('#menu').get_attribute('hidden') is None); g.wait_for_timeout(250); ok('then is gone',g.locator('#menu').get_attribute('hidden') is not None)
    g.locator('#menuBtn').click(); g.evaluate('menu(false);menu(true)'); g.wait_for_timeout(350); ok('reopening mid-close keeps it open',g.locator('#menu').is_visible() and not g.locator('#menu').evaluate('e=>e.inert')); g.locator('#backdrop').click(position={'x':20,'y':500}); g.wait_for_timeout(200)
    # Quantities and suggestions
    g.locator('#homeBtn').click(); g.wait_for_timeout(450); g.locator('#newBtn').click(); put('Food','Eggs x2','2x Milk','7 Up'); ok('amounts are kept on items',items()==['Eggs x2','2x Milk','7 Up'],items()); ok('but not in suggestions',set(g.evaluate("state.history.slice(0,3).map(h=>h.text)"))=={'Eggs','Milk','7 Up'})
    put('eggs'); ok('plain name keeps a waiting amount',items()[0]=='Eggs x2'); put('Eggs x3'); ok('new amount replaces it',items()[0]=='Eggs x3' and len(items())==3,items()); g.evaluate('toggle(list().items[0].id)'); put('Eggs'); ok('back without the old amount once done',items()[0]=='Eggs',items())
    g.locator('#homeBtn').click(); g.wait_for_timeout(450); g.locator('#newBtn').click(); put('Trip','Passport','Mittens'); g.evaluate("state.history.forEach(h=>h.n=h.text=='Passport'?9:3);list().items=[];commit()"); g.evaluate('showChips()'); ok("this list's own items come first",set(chips()[:2])=={'Passport','Mittens'},chips())
    g.keyboard.type('mi'); ok('while typing too',chips()[:2]==['Mittens','Milk'],chips()); g.locator('#add').fill(''); g.keyboard.press('Escape'); g.wait_for_timeout(200)
    # Coming back
    g.reload(); g.wait_for_timeout(300); ok('reopens the list in use',g.locator('#view').is_visible() and g.locator('#title').input_value()=='Trip'); g.locator('#homeBtn').click(); g.wait_for_timeout(500); ok('home works from there',g.locator('#cards button').count()==3 and not g.locator('#view').is_visible()); shot(3); g.reload(); ok('stays home if left at home',not g.locator('#view').is_visible())
    g.locator('#cards button').nth(1).click(); g.wait_for_timeout(450); g.evaluate("(()=>{const d=JSON.parse(localStorage.getItem('lists-app-v1'));d.seen-=4*3600000;localStorage.setItem('lists-app-v1',JSON.stringify(d))})()"); g.evaluate("Storage.prototype.setItem=()=>{}"); g.reload(); ok('after a few hours, starts at home',not g.locator('#view').is_visible())
    # Old data still loads
    g.evaluate("localStorage.setItem('lists-app-v1',JSON.stringify({lists:[{id:'a',name:'Old',color:0,items:[{id:'1',text:'Eggs',doneAt:0}]}],history:[{text:'Eggs x2',n:2,t:5},{text:'eggs',n:3,t:4},{text:'Tea',n:1,t:1}]}))"); g.reload(); ok('older history is merged',g.evaluate("state.history.map(h=>[h.text,h.n,Object.keys(h.in)])")==[['Eggs',5,['a']],['Tea',1,[]]],g.evaluate('state.history'))
    # Slim header
    g.evaluate("list().name='A very long shopping list name for the whole weekend';for(let i=0;i<30;i++)list().items.push({id:'x'+i,text:'Item '+i,doneAt:0});commit()"); g.locator('#cards button').first.click(); g.wait_for_timeout(450); g.evaluate("document.getElementById('scroll').scrollTop=300"); g.wait_for_timeout(450); w=g.evaluate("[title,title.parentNode,mini,menuBtn].map(e=>{const r=e.getBoundingClientRect();return [r.left,r.right]})"); ok('long name fills the slim header, clear of the count',abs(w[0][1]-w[1][1])<2 and w[1][1]<=w[2][0]+1 and w[2][1]<=w[3][0]+1,w); shot(4)
    ok('default text size unchanged',g.evaluate("getComputedStyle(document.querySelector('.text')).fontSize")=='18px'); g.evaluate("document.documentElement.style.fontSize='24px'"); ok('larger Text Size enlarges items',g.evaluate("parseFloat(getComputedStyle(document.querySelector('.text')).fontSize)")>25)
    ok('no page errors',not errs,errs); b.close()
    o=Image.new('RGB',(1790,956),'#888')
    for i in range(4): o.paste(Image.open(S+f'/f{i+1}.png').convert('RGB').resize((440,956)),(i*450,0))
    o.save(S+'/feel.png')
print('FAILS',fails)
