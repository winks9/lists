from playwright.sync_api import BrowserContext as _C, Browser as _B  # makes a failing step stop after 6 seconds
def _w(f):
    def g(*a,**k):
        r=f(*a,**k); r.set_default_timeout(6000); return r
    return g
_C.new_page=_w(_C.new_page); _B.new_page=_w(_B.new_page)
import os,subprocess,time,json,re
from playwright.sync_api import sync_playwright
A=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S=A+'/tests/out'; U='http://localhost:8773/'
fails=0
def ok(n,c,x=''):
    global fails; fails+=not c; print('PASS' if c else 'FAIL',n,'' if c else x)
import shutil
with sync_playwright() as p:
    b=p.webkit.launch()
    site=S+'/site'; shutil.rmtree(site,ignore_errors=True); shutil.copytree(A,site,ignore=shutil.ignore_patterns('tests','.git'))
    srv=subprocess.Popen(['python3','-m','http.server','8773','--bind','127.0.0.1','-d',site],stderr=subprocess.DEVNULL)
    import atexit; atexit.register(srv.kill); time.sleep(1); errs=[]
    def fresh(open_=True):
        c=b.new_context(**p.devices['iPhone 15']); g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.goto(U+'?app')
        if open_: g.locator('#starters button').first.click()
        return g
    items=lambda g:g.evaluate("list()?list().items.map(i=>i.text+(i.doneAt?'*':'')):null"); names=lambda g:g.evaluate("state.lists.map(l=>l.name)")
    saved=lambda g:g.evaluate("JSON.parse(localStorage.getItem('lists-app-v1')).lists.map(l=>l.name)")
    def put(g,*a):
        for x in a: g.keyboard.type(x); g.keyboard.press('Enter')
    g=fresh(); g.keyboard.type('Milk'); g.evaluate('document.activeElement.blur()'); g.wait_for_timeout(200); ok('iOS tick adds what was typed',items(g)==['Milk'] and not g.locator('#add').is_visible(),items(g))
    g=fresh(); g.keyboard.type('Eggs'); g.locator('#homeBtn').click(); g.wait_for_timeout(500); g.locator('#cards button').first.click(); g.wait_for_timeout(450); ok('leaving the list adds it too, once',items(g)==['Eggs'],items(g))
    g=fresh(); g.keyboard.type('mil'); g.evaluate("document.hasFocus=()=>false;document.activeElement.blur()"); g.wait_for_timeout(200); ok('switching apps keeps it waiting',items(g)==[] and g.locator('#add').input_value()=='mil',items(g))
    g=fresh(); put(g,'A'); g.keyboard.type('bee'); g.locator('#active .text').first.click(); g.wait_for_timeout(200); ok('editing another item is not interrupted',g.evaluate('document.activeElement.isContentEditable') and g.locator('#add').input_value()=='bee')
    g=fresh(); g.keyboard.type('gone'); g.keyboard.press('Escape'); g.wait_for_timeout(200); ok('Escape still discards',items(g)==[])
    g=fresh(); put(g,'Milk','Eggs'); g.evaluate('toggle(list().items[0].id)'); g.keyboard.type('mil'); ok('checked item is suggested',g.locator('#chips button').all_inner_texts()==['Milk']); g.keyboard.type('k'); g.keyboard.press('Enter'); ok('re-adding unchecks in place and glows',items(g)==['Milk','Eggs'] and g.locator('li.fresh').inner_text()=='Milk',items(g))
    put(g,'EGGS'); ok('already waiting: just glows',items(g)==['Milk','Eggs'] and g.locator('li.fresh').inner_text()=='Eggs' and g.locator('#add').input_value()=='',items(g))
    g=fresh(); put(g,'A','B','C','D'); g.evaluate('for(const i of [1,2,0])removeItem(list().items[i].id)'); ok('quick deletes are counted',g.locator('#toast span').inner_text()=='3 deleted' and items(g)==['C'],items(g)); g.locator('#toast button').click(); ok('one undo restores all in order',items(g)==['A','B','C','D'],items(g))
    g.evaluate('removeItem(list().items[0].id)'); ok('a later delete starts afresh',g.locator('#toast span').inner_text()=='A deleted'); g.locator('#toast button').click(); ok('and undoes alone',items(g)==['A','B','C','D'])
    two="state.lists.push(newList('Second',1));goHome()"
    g=fresh(); g.evaluate(two); g.wait_for_timeout(500); g.evaluate("askDelete(state.lists[0]);askYes.click()"); ok('list deletion is saved at once',saved(g)==['Second'],saved(g)); g.locator('#cards button').nth(1).click(); g.wait_for_timeout(1000); ok('opening another list meanwhile stays open',not g.evaluate('atHome') and g.locator('#title').input_value()=='Second')
    g.locator('#toast button').click(); g.locator('#homeBtn').click(); g.wait_for_timeout(500); ok('deleted list can still be undone from there',g.locator('#cards b').all_inner_texts()==['Groceries','Second'])
    g.evaluate("askDelete(state.lists[1]);askYes.click()"); g.wait_for_timeout(120); g.locator('#toast button').click(); g.wait_for_timeout(900); ok('undo during the animation',g.locator('#cards b').all_inner_texts()==['Groceries','Second'] and saved(g)==['Groceries','Second'])
    g.evaluate("window.mark=1;hideToast()"); g.wait_for_timeout(300); g.evaluate("touching=true;newVersion=true;useNewVersion()"); g.wait_for_timeout(300); ok('no update under a finger',g.evaluate('window.mark')==1); g.evaluate('touching=false;saveCards()'); g.wait_for_timeout(700); ok('update follows the drag',g.evaluate('window.mark') is None)
    g=fresh(); g.evaluate("(l=>{state.lists=[l];state.current=l.id;atHome=false;commit();toast('Imported 1 list',()=>{state.lists=[]})})(newList('Imported',2))"); g.locator('#toast button').click(); g.wait_for_timeout(500); ok('undoing a restore from inside goes home',g.locator('#firstBtn').is_visible() and not g.locator('#view').is_visible())
    g=fresh(); put(g,'A','B'); g.evaluate("Storage.prototype.setItem=()=>{throw 1};removeItem(list().items[0].id)"); ok('save warning is not covered',g.locator('#toast span').inner_text().startswith("Couldn't save") and g.locator('#toast button').is_visible())
    g=fresh(); put(g,'Tea'); g.keyboard.press('Escape'); g.locator('#active .text').first.click(); g.keyboard.type(' bags'); g.evaluate("Object.defineProperty(document,'hidden',{get:()=>true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); ok('switching apps saves a rename',g.evaluate("JSON.parse(localStorage.getItem('lists-app-v1')).lists[0].items[0].text")=='Tea bags')
    # Updates: always one whole version, never a mixture
    v=re.search(r"VERSION = '(.*?)'",open(A+'/app.js').read())[1]; W='9.9.9'
    def swap(*fs):
        for f in fs: t=open(site+'/'+f).read(); assert v in t,f; open(site+'/'+f,'w').write(t.replace(v,W))
    ok('version matches in every file',all(open(A+'/'+f).read().count(v)==1 for f in ('app.js','sw.js','style.css','index.html')))
    g=fresh(False); g.evaluate("navigator.serviceWorker.ready.then(()=>1)"); g.reload(); ver=lambda:(g.locator('#version').inner_text(),g.locator('meta[name=version]').get_attribute('content'))
    swap('index.html'); g.reload(); g.reload(); ok('half-published release is not picked up',ver()==('v'+v,v),ver())
    swap('sw.js'); g.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update()).catch(()=>{})"); g.wait_for_timeout(700); g.reload(); ok('incomplete release is refused',ver()==('v'+v,v),ver())
    swap('app.js','style.css'); g.evaluate("window.mark=1;navigator.serviceWorker.getRegistration().then(r=>r.update()).catch(()=>{})"); g.wait_for_timeout(1500); ok('complete release installs and shows itself',ver()==('v'+W,W) and g.evaluate('window.mark') is None,ver())
    srv.kill(); srv.wait(); g.reload(); ok('and opens offline',ver()==('v'+W,W))
    ok('no page errors',not errs,errs); b.close()
print('FAILS',fails)
