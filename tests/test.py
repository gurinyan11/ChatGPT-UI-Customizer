from playwright.sync_api import sync_playwright
from pathlib import Path
from html import escape
import os
P=Path(__file__).resolve().parents[1]
# Synthetic fixture derived from the captured V2 row markup and V3 hierarchy.
primary=[('写真','',''),('ファイル','',''),('Space のファイルを追加','自分のファイルを閲覧・検索',''),('画像を作成','何でも視覚化',''),('ウェブ検索','リアルタイムのニュースや情報を検索',''),('Deep Research','詳細レポートを取得','connector_openai_deep_research'),('カメラ','','')]
plugins=[('スケッチ','画像を描いて添付',''),('Airtable','Add structured data to ChatGPT','plugin-airtable'),('Gmail','Read and manage Gmail','plugin-gmail'),('MacroDroid Macro Builder','Build a macro by describing it','plugin-macro'),('Google Drive','Drive, Docs, Sheets or Slides','plugin-drive'),('GitHub','Triage PRs','plugin-github'),('Template Creator','Create reusable templates','plugin-template')]
skills=[('skill-creator','Guide','')]
def row(n,d,p):
    return f'<button data-list-navigation-item="true" {f"data-plugin-impression-id={escape(p)}" if p else ""}><div data-menu-row-content="true"><span data-leading-icon-slot="menu"><svg width="20" height="20"><style>svg{{color:red}}</style></svg></span><span><span><span>{escape(n)}</span>{f"<span>{escape(d)}</span>" if d else ""}</span></span></div></button>'
def section(s,rows):return f'<div data-mention-section-id="{s}"><div data-mention-section-items="true">'+''.join(row(*r) for r in rows)+'</div></div>'
menu='<div data-composer-overlay-floating-ui="true"><div><div data-mention-list-scroll-area>'+section('chatgpt-primary',primary)+section('plugins',plugins)+section('skills',skills)+'<div>入力してプラグインを検索</div></div></div></div>'
mock='''window.db={};window.listeners=[];window.browser={storage:{local:{get:async k=>k===null?structuredClone(db):Object.fromEntries((Array.isArray(k)?k:[k]).map(x=>[x,db[x]])),set:async obj=>{let c={};for(let [k,v] of Object.entries(obj)){c[k]={oldValue:db[k],newValue:structuredClone(v)};db[k]=structuredClone(v)};for(let f of listeners)f(c,'local')}},onChanged:{addListener:f=>listeners.push(f)}}};'''
with sync_playwright() as p:
 b=p.firefox.launch(); page=b.new_page(viewport={'width':480,'height':900}); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content('<button data-composer-navigation-target="add-context" aria-expanded="false">+</button><div id="container"></div><div id="foreign" role="menu"><button data-list-navigation-item="true">Foreign menu</button></div><div role="alert" id="warning">Important warning</div>');page.evaluate(mock);page.add_style_tag(path=str(P/'content.css'));page.add_script_tag(path=str(P/'rules.js'));page.add_script_tag(path=str(P/'content.js'))
 def wait(): page.wait_for_timeout(120)
 def openmenu(): page.evaluate('(m)=>{document.querySelector("[data-composer-navigation-target]").setAttribute("aria-expanded","true");document.querySelector("#container").innerHTML=m}',menu);wait()
 def closemenu():page.evaluate('()=>{document.querySelector("[data-composer-navigation-target]").setAttribute("aria-expanded","false");document.querySelector("#container").replaceChildren()}');wait()
 def visible():return page.locator('[data-composer-overlay-floating-ui] button:visible').count()
 def setprefs(prefs):page.evaluate('(s)=>browser.storage.local.set({settings:s})',prefs);wait()
 openmenu();assert visible()==2,visible();assert page.locator('text=入力してプラグインを検索').is_hidden();assert page.locator('#warning').is_visible();assert page.locator('#foreign').is_visible();assert len(page.evaluate('db.catalog'))==16
 closemenu();openmenu();assert visible()==2
 setprefs({'enabled':False});assert visible()==15;assert page.locator('text=入力してプラグインを検索').is_visible()
 setprefs({'enabled':True,'items':{'plugin:plugin-gmail':True,'primary:camera':True}});assert visible()==4
 page.evaluate('(html)=>document.querySelector(\'[data-mention-section-id="plugins"] > div\').insertAdjacentHTML("beforeend",html)',row('New plugin','description','new-id'));wait();assert visible()==4;assert any(i['id']=='plugin:new-id' for i in page.evaluate('db.catalog'))
 page.evaluate('(html)=>document.querySelector(\'[data-mention-section-id="chatgpt-primary"] > div\').insertAdjacentHTML("beforeend",html)',row('新機能・警告','',''));wait();assert visible()==5
 page.keyboard.press('ArrowDown');wait();assert visible()==17;closemenu();openmenu();assert visible()==4
 setprefs({'enabled':True,'items':{'primary:photo':False,'primary:file':False}});assert visible()==0
 closemenu();openmenu();page.evaluate('()=>document.querySelector(\'[data-mention-section-id="chatgpt-primary"] button\').remove()');wait();assert visible()==14 # fail open on unknown structure
 assert not errors,errors
 print('PASS: default, reopen, restore, individual settings, dynamic discovery, unknown feature, keyboard bypass, fail-open, warning/foreign menu preservation')
 # popup mock and settings events
 page2=b.new_page(viewport={'width':400,'height':900});page2.on('pageerror',lambda e:errors.append(str(e)))
 page2.set_content((P/'popup.html').read_text().replace('<script src="rules.js" defer></script><script src="popup.js" defer></script>','').replace('<link rel="stylesheet" href="popup.css">',''))
 page2.evaluate(mock);page2.evaluate("""()=>{browser.storage.local.remove=async k=>{delete db[k];for(let f of listeners)f({[k]:{}},'local')}}""");page2.evaluate('(catalog)=>{db.catalog=catalog}',page.evaluate('db.catalog'));page2.add_style_tag(path=str(P/'popup.css'));page2.add_script_tag(path=str(P/'rules.js'));page2.add_script_tag(path=str(P/'popup.js'));page2.wait_for_timeout(100)
 assert page2.locator('#autoWeb').is_checked()
 page2.locator('#autoWeb').uncheck();page2.wait_for_timeout(100)
 assert not page2.evaluate('db.settings.autoWeb')
 assert page2.locator('#enabled').is_checked();page2.locator('#plusPanel summary').click();assert page2.get_by_label('写真',exact=True).is_checked();page2.get_by_label('カメラ',exact=True).check();page2.wait_for_timeout(100);assert page2.evaluate('db.settings.items["primary:camera"]') is True
 page2.locator('#restore').click();page2.wait_for_timeout(100);assert not page2.locator('#enabled').is_checked();assert page2.locator('#options').evaluate('(e)=>e.disabled');page2.locator('#reset').click();page2.wait_for_timeout(100);assert page2.locator('#enabled').is_checked();assert not page2.get_by_label('カメラ',exact=True).is_checked();assert not errors,errors
 page2.locator('#plusPanel summary').click()
 assert not page2.locator('#autoWeb').is_checked()
 print('PASS: autoWeb defaults on, switch persists through plus menu reset')
 page2.emulate_media(color_scheme='dark')
 tid='pick2:'+'d'*64
 page2.evaluate("""key=>browser.storage.local.set({[key]:{tag:'a',label:'Work',time:1728888880000,enabled:true,title:''}})""",tid)
 page2.locator('#history summary').click()
 page2.locator('#entries input[type=text]').fill('サイドバーの Work')
 page2.get_by_role('button',name='保存',exact=True).click()
 assert page2.evaluate('key=>db[key].title',tid)=='サイドバーの Work'
 page2.locator('#entries input[type=checkbox]').uncheck()
 assert page2.evaluate('key=>db[key].enabled',tid) is False
 page2.locator('#pause').check()
 assert page2.locator('#start').is_disabled()
 page2.locator('#pause').uncheck()
 page2.get_by_role('button',name='削除',exact=True).click()
 page2.get_by_role('button',name='削除する').click()
 assert not page2.locator('#entries article').count()
 page2.locator('#start').click()
 assert '再読み込み' in page2.locator('#status').text_content()
 assert not errors,errors
 print('PASS: rename, disable, pause, delete, disconnected tab message')
 print('PASS: popup initial state, individual save, restore, reset; dark theme rendered')
 b.close()
