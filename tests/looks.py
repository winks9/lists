from playwright.sync_api import BrowserContext as _C, Browser as _B  # makes a failing step stop after 6 seconds
def _w(f):
    def g(*a,**k):
        r=f(*a,**k); r.set_default_timeout(6000); return r
    return g
_C.new_page=_w(_C.new_page); _B.new_page=_w(_B.new_page)
import os,subprocess,time,json,re
from playwright.sync_api import sync_playwright
A=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S=A+'/tests/out'; U='http://localhost:8766/'
fails=0
def ok(n,c,x=''):
    global fails; fails+=not c; print('PASS' if c else 'FAIL',n,'' if c else x)
with sync_playwright() as p:
    b=p.webkit.launch()
    srv=subprocess.Popen(['python3','-m','http.server','8766','--bind','127.0.0.1','-d',A],stderr=subprocess.DEVNULL)
    import atexit; atexit.register(srv.kill); time.sleep(1)
    dk=b.new_page(viewport={'width':1280,'height':800}); dk.goto(U+'?app')
    dk.evaluate("localStorage.setItem('lists-app-v1',JSON.stringify({lists:[['Groceries',5,2],['Hardware store',3,0],['Party',4,4],['Costco',12,7],['Camping trip',0,0]].map(([name,n,d],c)=>({id:'l'+c,name,color:c,items:Array.from({length:n},(_,i)=>({id:c+'-'+i,text:'Item '+(i+1),doneAt:i<d?1:0}))}))}))"); dk.reload(); dk.wait_for_timeout(300); dk.screenshot(path=S+'/desk.png')
    dk.locator('#cards button').nth(3).click(); dk.wait_for_timeout(500); dk.locator('#plus').click(); dk.keyboard.type('Last one'); dk.keyboard.press('Enter'); dk.wait_for_timeout(100)
    f=dk.locator('footer').bounding_box(); q=dk.locator('#active li').last.bounding_box(); ok('new item not hidden by add bar',q['y']+q['height']<=f['y']+1,(q,f)); dk.screenshot(path=S+'/desk2.png'); 
    ph=b.new_page(viewport={'width':393,'height':760}); ph.set_default_timeout(4000); ph.goto(U+'?app')
    names=['Milk','Eggs','Bananas','Spinach','Olive oil']
    ph.evaluate("n=>localStorage.setItem('lists-app-v1',JSON.stringify({lists:[0,1,2,3,4,5].map(c=>({id:'l'+c,name:['Groceries','Hardware','Party','Costco','Camping','Pool'][c],color:c,items:n.map((t,i)=>({id:c+'-'+i,text:t,doneAt:i>3?1:0}))}))}))",names); ph.reload()
    for c in range(6):
        ph.locator('#cards button').nth(c).click(); ph.wait_for_timeout(430)
        if c in (0,3,2):
            sel='#active .row'
            r=ph.locator(sel).nth(4 if c==2 else 1).bounding_box(); y=r['y']+26; x0,x1=(300,120) if c==0 else (70,260)
            ph.mouse.move(x0,y); ph.mouse.down(); ph.mouse.move(x1,y,steps=8); ph.wait_for_timeout(220)
            li=ph.locator('li.armed'); w=float(li.evaluate("e=>parseFloat(getComputedStyle(e,'::after').width)")); ok(f'action fills only the gap ({c})',abs(w-(abs(x1-x0)-12))<1,w)
        ph.screenshot(path=f'{S}/c{c}.png')
        if c in (0,3,2): ph.mouse.move(x0,y,steps=4); ph.mouse.up(); ph.wait_for_timeout(260)
        ph.locator('#homeBtn').click(); ph.wait_for_timeout(380)
    ph.locator('#cards button').first.click(); ph.wait_for_timeout(430)
    r=ph.locator('#active .row').nth(1).bounding_box(); y=r['y']+26; W=r['width']
    from PIL import Image
    crops=[]
    for a,sg in ((70,1),(320,-1)):
        ph.mouse.move(a,y); ph.mouse.down()
        for f in (.12,.25,.38,.42):
            ph.mouse.move(a+sg*W*f,y,steps=4); ph.wait_for_timeout(330); armed=ph.locator('li.armed').count()
            ok(f'{int(f*100)}% swipe {"triggers" if f>.4 else "waits"}',armed==(f>.4)); ph.screenshot(path=S+'/x.png',clip={'x':0,'y':y-32,'width':393,'height':64}); crops.append(Image.open(S+'/x.png').convert('RGB'))
        ph.mouse.move(a,y,steps=4); ph.mouse.up(); ph.wait_for_timeout(300)
    ph.locator('#homeBtn').click(); ph.wait_for_timeout(420); r=ph.locator('#cards button').nth(1).bounding_box(); y=r['y']+30; W=r['width']; seen=[]
    ph.mouse.move(340,y); ph.mouse.down()
    for f in (.1,.25,.38,.42):
        ph.mouse.move(340-W*f,y,steps=4); ph.wait_for_timeout(330); seen.append(ph.locator('.slot.to-delete').evaluate("e=>{const c=getComputedStyle(e,'::before');return [c.right,+c.opacity]}"))
        ph.screenshot(path=S+'/x.png',clip={'x':0,'y':y-32,'width':393,'height':64}); crops.append(Image.open(S+'/x.png').convert('RGB'))
    ok('icon stays put',len({a for a,_ in seen})==1,seen); ok('icon hidden, then fades in, then full',seen[0][1]==0 and 0<seen[1][1]<seen[2][1]<1 and seen[3][1]==1,seen)
    ph.mouse.move(340,y,steps=4); ph.mouse.up(); ph.wait_for_timeout(300); ph.locator('#cards button').first.click(); ph.wait_for_timeout(430)
    o=Image.new('RGB',(393*3+40,74*4),'#888')
    for i,m in enumerate(crops): o.paste(m,((i//4)*413,(i%4)*74))
    o.save(S+'/stages.png')
    ph.evaluate("removeItem(list().items[1].id)"); ph.wait_for_timeout(1500); ph.screenshot(path=S+'/undo2.png')
    t=ph.locator('#toast').bounding_box(); pl=ph.locator('#plus').bounding_box(); ok('message clears the plus',t['y']+t['height']<=pl['y'],(t,pl))
    ph.evaluate("(l=>{l.items[0].text='Extra virgin cold pressed olive oil from the good shop';render();removeItem(l.items[0].id)})(list())"); ph.wait_for_timeout(500); t=ph.locator('#toast').bounding_box(); ok('long names fit',t['x']>=13 and t['x']+t['width']<=380,t); ph.screenshot(path=S+'/undo3.png')
    ph.mouse.move(150,t['y']+20); ph.mouse.down(); ph.mouse.move(150,t['y']+70,steps=4); ph.mouse.up(); ph.wait_for_timeout(350); ok('flick dismisses',not ph.locator('#toast').is_visible())
    ph.locator('#homeBtn').click(); ph.wait_for_timeout(420)
    bx=lambda:ph.locator('#cards button').nth(1).bounding_box(); r=bx(); y=r['y']+30; sh=lambda:ph.locator('.slot').nth(1).evaluate("e=>getComputedStyle(e).boxShadow"); s0=sh(); xs=[]
    ph.mouse.move(330,y); ph.mouse.down(); ph.wait_for_timeout(60); ok('card does not shrink on touch',bx()==r,bx())
    for d in range(4,121,4): ph.mouse.move(330-d,y); xs.append(r['x']-bx()['x'])
    st=[b-a for a,b in zip(xs,xs[1:])]; ok('card follows finger with no jump or lag',max(st)<=4.5 and min(st)>=0 and abs(xs[-1]-108)<1,xs); ok('glow unchanged while swiping',sh()==s0)
    for d in (60,20,0,-20,0,20): ph.mouse.move(330-d,y)
    ok('no flicker crossing zero',ph.locator('.slot.to-delete').count()==1 and bx()['x']<=r['x']); ph.mouse.up(); ph.wait_for_timeout(520); ok('eases back clean',bx()==r and ph.locator('.to-delete').count()==0)
    ph.mouse.move(100,y); ph.mouse.down(); ph.mouse.move(260,y,steps=8); ph.mouse.up(); ph.wait_for_timeout(450); ok('right swipe on a card does nothing',not ph.locator('#view').is_visible() and bx()==r)
    ph.locator('#cards button').first.click(); ph.wait_for_timeout(430)
    ph.evaluate("askDelete(list())"); ph.wait_for_timeout(900); fr=[]
    clip={'x':96,'y':225,'width':200,'height':130}
    def snap(): ph.screenshot(path=S+'/x.png',clip=clip); fr.append(Image.open(S+'/x.png').convert('RGB'))
    for i in range(7): snap(); ph.wait_for_timeout(430)
    d=ph.locator('#askYes').bounding_box(); ph.mouse.move(d['x']+40,d['y']+20); ph.mouse.down(); ph.wait_for_timeout(130); snap()
    ok('trembles while Delete is pressed',ph.evaluate("getComputedStyle(document.querySelector('#peek .body')).animationName")=='tremble')
    ph.mouse.move(20,20); ph.mouse.up(); ph.wait_for_timeout(100)
    ok('bag moves between frames',len({f.tobytes() for f in fr})>=7)
    o=Image.new('RGB',(830,270),'#888')
    for i,m in enumerate(fr): o.paste(m,((i%4)*210,(i//4)*140))
    o.save(S+'/bag.png'); b.close()
print('FAILS',fails)
