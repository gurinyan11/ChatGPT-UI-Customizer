"""Real temporary Firefox extension; all site requests use a local HTML fixture."""
from playwright.sync_api import sync_playwright
import os,pathlib,tempfile,subprocess,socket,shutil,json
P=pathlib.Path(__file__).resolve().parents[1]
EXTPATH=pathlib.Path(os.environ.get('WEB_EXT_MODULE',P/'node_modules/web-ext')).resolve()
REMOTE=EXTPATH/'lib/firefox/remote.js'
fixture="""<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<style>body{margin:0;font:16px sans-serif}button,a,section{display:block;box-sizing:border-box;padding:10px;min-height:42px}section{background:#def}section button{display:inline-block}nav{padding:8px}</style>
<body><nav class="bg-token-main-surface-primary"><a class="text-token-text-primary" id="codex" href="/codex"><span>Codex</span></a><button id="work" data-testid="work-btn">Work</button></nav>
<main><div id="slot"><section data-testid="welcome-promo"><span id="ad">新機能を試してみる</span><button id="cta">今すぐ</button></section></div>
<div role="alert"><button id="warning">アップグレード</button></div>
<article data-message-author-role="user"><a id="chat" href="/codex">Codex</a></article>
<form><button id="formBtn">Work</button><textarea id="prompt-textarea">new feature</textarea></form>
<button data-testid="promo-limit" id="limit">容量上限です。アップグレード</button>
<div role="dialog" aria-modal="true"><button id="dialog">Codex</button></div>
<div id="other"></div></main>
<script>window.hit=0; for(const n of ['pointerdown','mousedown','touchstart','click'])document.addEventListener(n,e=>{e.preventDefault();window.hit++})</script>
</body></html>"""
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
 with socket.socket() as s:
  s.bind(('127.0.0.1',0));port=s.getsockname()[1]
 prefs={'devtools.debugger.remote-enabled':True,'devtools.debugger.prompt-connection':False,'devtools.chrome.enabled':True,'devtools.debugger.force-local':True}
 b=pw.firefox.launch_persistent_context(tmp,args=['--start-debugger-server',str(port)],firefox_user_prefs=prefs,viewport={'width':400,'height':820},has_touch=True,color_scheme='dark')
 b.set_default_timeout(3000)
 installer="""const {connect}=await import(process.argv[1]); const remote=await connect(+process.argv[2]);
 try {const res=await remote.installTemporaryAddon(process.argv[3],false);
 const addon=await remote.getInstalledAddon(res.addon.id);console.log(addon.manifestURL);} finally {remote.disconnect()}"""
 # Playwright cannot drive browser chrome. Relay test commands through a temporary
 # MV3 background page; never included in the packaged extension.
 addon=pathlib.Path(tmp)/'test-addon'
 shutil.copytree(P,addon,ignore=shutil.ignore_patterns('tests','*.md'))
 m=json.loads((addon/'manifest.json').read_text())
 m['background']={'scripts':['driver.js']}
 m['content_scripts'][0]['js'].append('probe.js')
 (addon/'manifest.json').write_text(json.dumps(m))
 (addon/'driver.js').write_text("""browser.runtime.onMessage.addListener(async(m,s)=>{
 if(m.cmd==='start'){
   const [tab]=await browser.tabs.query({active:true,currentWindow:true});
   return browser.tabs.sendMessage(tab.id,{type:'fxgpt-ui-pick-v2'});
 }
 if(m.cmd==='set')await browser.storage.local.set(m.arg);
 if(m.cmd==='remove')await browser.storage.local.remove(m.arg);
 return browser.storage.local.get(null);
 });""")
 (addon/'probe.js').write_text("""document.body.dataset.ready='yes';
 window.addEventListener('test-command',async()=>{
 try{document.body.dataset.result=JSON.stringify(await browser.runtime.sendMessage(JSON.parse(document.body.dataset.command)));}
 catch(e){document.body.dataset.result=JSON.stringify({error:String(e)})}
 });""")
 subprocess.check_output(['node','--input-type=module','-e',installer,REMOTE.as_uri(),str(port),str(addon)],text=True,timeout=15)
 print('Installed',b.browser.version)
 page=b.pages[0]
 page.route('**/*',lambda route:route.fulfill(body=fixture,content_type='text/html'))
 page.goto('https://chatgpt.com/')
 def cmd(command='start',arg=None):
  page.wait_for_selector('body[data-ready]',state="attached")
  page.evaluate("""m=>{delete document.body.dataset.result;document.body.dataset.command=JSON.stringify(m);window.dispatchEvent(new Event('test-command'))}""",{'cmd':command,'arg':arg})
  page.wait_for_selector('body[data-result]',state="attached")
  data=json.loads(page.locator('body').get_attribute('data-result'))
  assert 'error' not in data, data
  return data
 page.wait_for_timeout(200)
 assert cmd()["ok"]
 page.locator('[data-fxgpt-selection]').wait_for()
 def wait():page.wait_for_timeout(180)
 def tap(sel):page.locator(sel).tap();wait()
 def bar(x,y=783):page.touchscreen.tap(x,y);wait()
 def db():return cmd('get')
 def hidden(sel):return page.locator(sel).evaluate('e=>getComputedStyle(e).display==="none"')
 def count():return sum(k.startswith('pick2:') for k in db())
 # Simulate the photographed modal separately from the conversation tests.
 page.evaluate("""()=>{
 window.webHits=0;window.appHits=0;window.returned=0;
 window.dialogTest=(kind='normal')=>{
   document.querySelector('#sheet')?.remove();
   const s=document.createElement(kind==='native'?'dialog':'div');
   s.id='sheet';
   s.style.cssText='background:#333;color:white;position:fixed;bottom:0;left:0;width:350px;z-index:7777';
   if(kind!=='fixed' && kind!=='native')s.setAttribute('role','dialog');
   s.innerHTML='<h2>ChatGPT アプリで、できることを広げよう</h2><p>ChatGPT アプリで、自分にぴったりな回答をもっとすばやく得ましょう。</p><button id="open-app">アプリを開く</button><button id="continue-web"><span>ウェブ版で 続ける</span></button>';
   const web=s.querySelector('#continue-web');
   s.querySelector('#open-app').onclick=()=>window.appHits++;
   if(kind==='other')s.querySelector('h2').textContent='削除の確認';
   if(kind==='partial')s.querySelector('#open-app').remove();
   if(kind==='ambiguous')s.append(web.cloneNode(true));
   if(kind==='disabled')web.disabled=true;
   if(kind==='message')s.dataset.messageAuthorRole='assistant';
   if(kind==='hidden')s.hidden=true;
   if(kind==='picked')s.setAttribute('data-fxgpt-picked-v2','');
   if(kind==='locked'){
     const mask=document.createElement('div');mask.id='backdrop';
     mask.style.cssText='position:fixed;inset:0;z-index:55;background:#0008';
     document.body.append(mask);document.querySelector('main').inert=true;
     document.body.style.overflow='hidden';
   }
   web.onclick=()=>{
     window.webHits++;
     if(kind==='noHandler')return;
     if(kind==='locked'){
       document.querySelector('#backdrop').remove();document.querySelector('main').inert=false;
       document.body.style.overflow='';
     }
     if(kind==='native')s.close();
     s.remove();
   };
   document.body.append(s);
   if(kind==='native')s.showModal();
 };
 }""")
 def mount(kind):
  page.evaluate('k=>dialogTest(k)',kind);page.wait_for_timeout(330)
 def hits(n):
  assert page.evaluate('[webHits,appHits]')==[n,0],(n,page.evaluate('[webHits,appHits]'))
 mount('normal');hits(1);assert not page.locator('#sheet').count()
 assert count()==0
 page.keyboard.press('Escape')
 for k in ['other','partial','ambiguous','message','hidden','disabled']:
  mount(k);hits(1)
 page.evaluate("document.querySelector('#continue-web').disabled=false")
 page.wait_for_timeout(330);hits(2)
 mount('fixed');hits(3)
 mount('native');hits(4)
 mount('picked');hits(5)
 mount('noHandler');hits(6)
 page.evaluate("document.querySelector('#sheet h2').append(' ')")
 page.wait_for_timeout(400);hits(6)
 print('PASS: only native web action, picker active, other dialogs, message, duplicates, hidden/disabled, fixed and HTML dialog, existing hide, no loop')
 cmd('set',{'settings':{'enabled':True,'autoWeb':False}});wait()
 mount('normal');hits(6)
 cmd('set',{'settings':{'enabled':False,'autoWeb':True}});wait();wait();hits(6)
 cmd('set',{'settings':{'enabled':True}});wait();wait();hits(7)
 mount('partial');hits(7)
 page.evaluate("""()=>{const b=document.createElement('button');b.textContent='アプリを開く';document.querySelector('#sheet').append(b)}""")
 page.wait_for_timeout(350);hits(8)
 mount('locked');hits(9)
 assert page.evaluate("!document.querySelector('#backdrop')&&!document.querySelector('main').inert&&!document.body.style.overflow")
 page.evaluate("""()=>{window.hit=0;document.body.style.minHeight='2600px';document.querySelector('#cta').addEventListener('click',()=>window.returned++)}""")
 tap('#cta');assert page.evaluate('window.hit')>0
 page.mouse.move(250,420);page.mouse.wheel(0,600);page.wait_for_timeout(350)
 assert page.evaluate('scrollY')>0
 print('PASS: per-feature and master switches, late insertion, backdrop removed, tap and scroll work')
 page.reload();wait();wait();assert cmd()['ok'];wait()
 tap('#codex span')
 assert hidden('#codex') and count()==1,db()
 tap('#work')
 assert hidden('#work') and count()==2
 assert page.url=='https://chatgpt.com/' and page.evaluate('window.hit')==0
 bar(200)
 assert not hidden('#work') and count()==1
 print('PASS: install, messaging, tap suppression, consecutive taps, undo')
 for target in ['#chat','#formBtn','#warning','#limit','#dialog','#prompt-textarea']:
  tap(target)
  assert hidden(target),target
 assert page.evaluate('window.hit')==0 and count()==7,db()
 print('PASS: conversation, form, alert, quota, modal, textarea')
 bar(70)
 tap('#ad')
 assert not hidden('#ad')
 bar(200,744)
 bar(70,744)
 bar(200,744)
 bar(332,744)
 assert hidden('section') and count()==8,db()
 bar(330)
 assert not page.locator('[data-fxgpt-selection]').count()
 tap('#work')
 assert page.evaluate('window.hit')>0
 print('PASS: range, hide, exit, native events restored')
 page.reload();wait();wait()
 for sel in ['#chat','#formBtn','#warning','#limit','#dialog','#prompt-textarea','#codex','section']:
  assert hidden(sel),sel
 page.evaluate("""()=>{const slot=document.querySelector('#slot');slot.innerHTML='<p>new</p>'+slot.innerHTML.replace(' data-fxgpt-picked-v2=""','')}""")
 wait();assert hidden('section')
 print('PASS: reload, remount after position change')
 page.evaluate("""()=>{document.querySelector('#other').innerHTML='<button id="a">同じ</button><button id="b">同じ</button>'}""")
 assert cmd()['ok']
 tap('#b')
 assert not hidden('#a') and hidden('#b')
 tap('#a')
 assert hidden('#a') and hidden('#b')
 bar(200)
 assert not hidden('#a') and hidden('#b')
 page.keyboard.press('Escape')
 assert not page.locator('[data-fxgpt-selection]').count()
 cmd('set',{'pickPaused':True});wait()
 assert not hidden('#codex') and not cmd()['ok']
 cmd('set',{'pickPaused':False});wait()
 assert hidden('#codex') and not hidden('#a') and hidden('#b')
 print('PASS: exact duplicate selected independently, undo, escape, pause')
 key=next(k for k,r in db().items() if k.startswith('pick2:') and r['tag']=='a' and r['path'][0]==0)
 orig=db()[key]
 cmd('set',{key:{**orig,'enabled':False}});wait()
 assert not hidden('#codex') and hidden('#chat')
 cmd('set',{key:orig});wait()
 assert hidden('#codex')
 assert cmd()['ok']
 cmd('set',{'settings':{'enabled':False}});wait()
 assert not hidden('#codex') and not page.locator('[data-fxgpt-selection]').count()
 cmd('set',{'settings':{'enabled':True}});wait()
 assert hidden('#codex')
 assert '新機能を試してみる' not in str(db()) and '/codex' not in str(db())
 cmd('remove',[k for k in db() if k.startswith('pick2:')]);wait()
 assert not hidden('#codex') and not page.locator('[data-fxgpt-picked-v2]').count()
 print('PASS: individual rules, standard UI, no raw labels / links, removal')
 page.evaluate("""()=>{document.querySelector('main').innerHTML='<form data-testid="composer"><div id="live" role="status" aria-live="polite"></div><textarea id="prompt-textarea">Keep</textarea><button id="send" data-testid="send-button">送信</button></form>';
 window.mount=(key='foo')=>{
 const node=document.createElement('div');node.id='banner';
 node.innerHTML='<div><div id="label">ChatGPT はアプリでもっと快適</div><p id="copy">この会話をアプリで開けば、最初からやり直さずに追加の質問ができます。</p><a href="/c/'+key+'"><span>アプリを開く</span></a></div><button aria-label="閉じる"><svg width="18" height="18"></svg></button>';
 document.querySelector('#live').replaceChildren(node);
 };mount()}""")
 wait();assert not hidden('#banner')
 assert cmd()['ok']
 tap('#label')
 assert hidden('#label') and not hidden('#banner')
 bar(200);assert not hidden('#label')
 tap('#banner a span')
 assert hidden('#banner a') and page.url=='https://chatgpt.com/'
 bar(200)
 bar(70);tap('#label');bar(200,744);bar(200,744);bar(332,744)
 def checkhidden():
  assert hidden('#banner') and page.locator('#live button').first.is_hidden()
  assert page.locator('#prompt-textarea').is_visible() and page.locator('#send').is_visible()
  assert page.locator('#prompt-textarea').input_value()=='Keep'
 checkhidden()
 assert count()==1 and '/c/foo' not in str(db()) and '最初から' not in str(db())
 page.evaluate("mount('different')");wait();checkhidden()
 bar(200);assert not hidden('#banner')
 print('PASS: simulated app panel, exact title, link, manual range, remount, undo')
 tap('#label')
 for i in range(5):bar(200,744)
 bar(332,744)
 assert hidden('main') and not hidden('body')
 bar(200);assert not hidden('main')
 tap('#label')
 for i in range(6):bar(200,744)
 bar(332,744)
 assert hidden('body')
 bar(200);assert not hidden('body')
 bar(332)
 print('PASS: main/body can be hidden and undone using toolbar outside body')
 import hashlib
 def oldkey(s):return 'pick2:'+hashlib.sha256(s.encode()).hexdigest()
 legacy=oldkey('fxgpt-ui:open-app:ja:1')
 previous=oldkey(json.dumps([2,'nav','nav',None,None,[['a','','','','','','/codex']],'Codex'],separators=(',',':')))
 cmd('set',{legacy:dict(tag='div',label='アプリ誘導',title='',time=1,enabled=True),previous:dict(tag='a',label='Codex',title='',time=2,enabled=True)})
 wait();checkhidden();assert hidden('#codex')
 cmd('remove',[legacy,previous]);wait();assert not hidden('#banner') and not hidden('#codex')
 print('PASS: compatibility with previous opt-in rules')
 page.evaluate("""()=>{const body=document.createElement('article');body.id='large';body.hidden=true;
 body.innerHTML=('<div><a href="/codex">Codex</a></div>').repeat(20000);document.body.append(body)}""")
 assert cmd()['ok']
 tap('#codex span')
 assert hidden('#codex') and count()==1
 page.evaluate("document.querySelector('#large').lastElementChild.textContent='stream text'")
 wait();assert hidden('#codex')
 bar(200);assert not hidden('#codex')
 print('PASS: selection and undo with 40,000 extra elements')
 b.close()
