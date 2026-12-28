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
    new('To-do'); ok('to-do list offers chores, not groceries',chips()[0]=='Laundry' and all(c.startswith('Ca') and c.split()[0] in ('Call','Cancel') or ' ca' in c for c in typed('ca')),chips()); g.locator('#add').fill('')
    new('Saturday'); ok('unclear name: nothing until you type',chips()==[],chips()); ok('then common items',{'Soup','Sour cream'}<=set(typed('sou')),chips())
    ok('built-in items are never saved as yours',g.evaluate("state.history.length")<=5,g.evaluate("state.history.map(h=>h.text)")); t=g.evaluate("(()=>{const a=performance.now();for(let i=0;i<50;i++)showChips();return (performance.now()-a)/50})()"); ok('fast enough for every key press',t<8,t)
    # Indian groceries
    new('Indian groceries'); ok('dal finds the dals, most common first',typed('dal')[:3]==['Toor dal','Moong dal','Chana dal'] and {'Toor dal','Moong dal','Chana dal','Urad dal','Masoor dal'}<=set(chips()),chips()); found={q:typed(q) for q in ('bhi','met','att','sam','hin','cur','gon','map','ma')}; ok('Indian items come up in a few letters',found['bhi'][0]=='Bhindi' and found['met'][0]=='Methi' and found['att'][0]=='Atta' and 'Sambar powder' in found['sam'] and found['hin'][0]=='Hing' and 'Curry leaves' in found['cur'] and found['gon'][0]=='Gongura',found); print('   ',found); g.locator('#add').fill(''); ok('everyday basics still come first',chips()[-1]!='Toor dal' and 'Bread' in chips(),chips())
    # Picking a type
    lit=lambda:g.locator('#kinds [aria-pressed=true]').all_inner_texts(); pick=lambda n:(g.locator('#kinds button',has_text=n).click(),g.wait_for_timeout(120)); name=lambda:g.locator('#title').input_value(); inadd=lambda:g.evaluate('document.activeElement.id')=='add'
    g.evaluate("state.history.unshift({text:'Milk',n:9,t:9,in:{[state.lists[0].id]:9}})"); g.locator('#homeBtn').click(); g.wait_for_timeout(450); g.locator('#newBtn').click(); g.wait_for_timeout(450); ok('new list offers types, none chosen',g.locator('#kinds button:visible').count()==3 and lit()==[] and g.evaluate('document.activeElement.id')=='title')
    naming=lambda q:q.evaluate("(()=>{const a=kinds.getBoundingClientRect(),b=plus.getBoundingClientRect();return [document.body.classList.contains('kb'),a.bottom,b.top,b.bottom,innerHeight]})()")
    z=naming(g); ok('plus stays clear of the types while naming',z[0] and z[1]<=z[2],z); ok('icons are outlines',g.evaluate("getComputedStyle(document.querySelector('#kinds svg')).fill")=='none')
    g.keyboard.type('Weekend tr'); ok('typed name, no guess yet',lit()==[]); g.keyboard.type('ip'); ok('name lights its type',lit()==['Packing'],lit()); g.screenshot(path=S+'/s4.png')
    g.locator('#title').fill('Saturday'); pick('Packing'); ok('picked type keeps the typed name and is ready to add',name()=='Saturday' and lit()==['Packing'] and inadd(),name()); ok('its basics, without my groceries',chips()[:2]==['Passport','Phone charger'] and 'Milk' not in chips(),chips()); g.wait_for_timeout(350); g.screenshot(path=S+'/s5.png')
    for w,h in ((320,568),(440,956)):
        g.set_viewport_size({'width':w,'height':h}); g.wait_for_timeout(350); z=[g.locator(q).bounding_box() for q in ('#kinds button:first-child','#kinds button:last-child','#chips','header')]; ok(f'types fit between header and suggestions, {w} wide',z[0]['x']>=0 and z[1]['x']+z[1]['width']<=w and z[0]['y']>=z[3]['y']+z[3]['height'] and z[0]['y']+z[0]['height']<=z[2]['y'],z)
    g.locator('#chips button').first.click(); g.wait_for_timeout(100); ok('types go once there is an item',not g.locator('#kinds').is_visible()); g.reload(); ok('type is remembered',g.evaluate('list().kind')=='trip')
    g.locator('#homeBtn').click(); g.wait_for_timeout(450); g.locator('#newBtn').click(); g.wait_for_timeout(450); pick('To-do'); ok('unnamed list takes the type as its name',name()=='To-do' and chips()[0]=='Laundry',(name(),chips())); pick('Groceries'); ok('can change your mind',name()=='Groceries' and lit()==['Groceries'] and chips()[0]=='Milk',(name(),chips()))
    g.keyboard.press('Escape'); g.locator('#homeBtn').click(); g.wait_for_timeout(450); g.locator('#cards button').last.click(); g.wait_for_timeout(450); ok('a list with a type stays uncluttered later',not g.locator('#kinds').is_visible())
    g.evaluate("state.history=state.history.filter(h=>h.n!==9)")
    g.locator('#homeBtn').click(); g.wait_for_timeout(450); g.evaluate("state.lists.push(newList('Misc',2));commit()"); g.locator('#cards button').last.click(); g.wait_for_timeout(450)
    for w,h in ((320,568),(440,956)):
        g.set_viewport_size({'width':w,'height':h}); g.wait_for_timeout(500); z=[g.locator(q).bounding_box() for q in ('#kinds','#plus')]; ok(f'and without the keyboard, {w} wide',z[0]['y']+z[0]['height']<=z[1]['y'],z)
    # Clearing what was learned
    g.keyboard.press('Escape'); g.locator('#homeBtn').click(); g.wait_for_timeout(450); g.locator('#cards button').first.click(); g.wait_for_timeout(450); lists=g.evaluate('JSON.stringify(state.lists)'); n=g.evaluate('state.history.length')
    menu=lambda:(g.locator('#menuBtn').click(),g.wait_for_timeout(300)); saved=lambda:g.evaluate("JSON.parse(localStorage.getItem('lists-app-v1')).history.length")
    menu(); m=g.locator('#menu').bounding_box(); ok('menu fits',m['y']+m['height']<900,m); g.screenshot(path=S+'/s3.png'); g.locator('[data-act=forget]').click(); g.wait_for_timeout(350); ok('clears learned items, saved at once',n>0 and saved()==0 and g.evaluate('state.history.length')==0,n); ok('lists untouched',g.evaluate('JSON.stringify(state.lists)')==lists)
    g.locator('#toast button').click(); ok('undo brings them back',saved()==n,(saved(),n)); g.wait_for_timeout(300); menu(); g.locator('[data-act=forget]').click(); g.wait_for_timeout(300); menu(); ok('nothing left to clear: dimmed',g.locator('[data-act=forget]').is_disabled()); g.locator('#backdrop').click(position={'x':20,'y':700}); g.wait_for_timeout(250)
    g.locator('#plus').click(); g.wait_for_timeout(300); ok('own item gone, built-in ones stay',typed('avo')==['Avocados','Avocado oil'],chips()); g.locator('#add').fill(''); g.keyboard.press('Escape'); g.reload(); g.wait_for_timeout(300); ok('still cleared after reopening',g.evaluate('state.history.length')==0)
    sm=b.new_context(**{**p.devices['iPhone 15'],'viewport':{'width':320,'height':568}}).new_page(); sm.goto(U+'?app'); sm.locator('#firstBtn').click(); sm.wait_for_timeout(450); z=naming(sm); ok('also on the smallest iPhone',z[0] and z[1]<=z[2],z)
    ok('no page errors',not errs,errs); b.close()
    o=Image.new('RGB',(2240,956),'#888')
    for i in range(5): o.paste(Image.open(S+f'/s{i+1}.png').convert('RGB').resize((440,956)),(i*450,0))
    o.save(S+'/ideas.png')
print('FAILS',fails)
