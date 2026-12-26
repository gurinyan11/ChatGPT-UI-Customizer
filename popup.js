(() => {
  'use strict';
  const R=globalThis.FxGPTUIRules,$=id=>document.getElementById(id);
  let prefs=R.settings(null), catalog=[], busy=false, paused=false, db={};
  const headings={primary:'標準機能',plugins:'プラグイン',skills:'スキル',other:'その他'};
  function render(){
    $('enabled').checked=prefs.enabled;
    $('autoWeb').checked=prefs.autoWeb;$('autoWeb').disabled=busy||!prefs.enabled;
    $('options').disabled=busy||!prefs.enabled;
    $('enabled').disabled=busy;$('restore').disabled=busy||!prefs.enabled;$('reset').disabled=busy;
    $('hideNewPlugins').checked=prefs.hideNewPlugins;$('hideNewSkills').checked=prefs.hideNewSkills;
    const items=new Map(R.base.map(i=>[i.id,i]));
    for(const i of catalog){if(i&&typeof i.id==='string'&&typeof i.label==='string'&&Object.hasOwn(headings,i.group))items.set(i.id,i);}
    items.set(R.footer.id,R.footer);
    $('groups').replaceChildren();
    for(const [group,heading] of Object.entries(headings)){
      const entries=[...items.values()].filter(i=>i.group===group);
      const section=document.createElement('section'),h=document.createElement('h2');h.textContent=heading;section.append(h);
      if(!entries.length){const p=document.createElement('p');p.className='note';p.textContent='未検出：ChatGPTで＋メニューを開いてください。';section.append(p);}
      for(const item of entries){
        const label=document.createElement('label'),span=document.createElement('span'),input=document.createElement('input');
        label.className='item';span.textContent=item.label;input.type='checkbox';input.checked=R.shown(item,prefs);
        input.addEventListener('change',()=>{const next=input.checked;void save(s=>{s.items[item.id]=next;});});
        label.append(span,input);section.append(label);
      }
      $('groups').append(section);
    }
    renderPicker();
    $('status').className='';
    $('status').textContent=prefs.enabled?'有効 · 設定は自動保存':'無効 · 標準UI';
  }
  async function save(change){
    if(busy)return;busy=true;render();
    try{const data=await browser.storage.local.get('settings');const next=R.settings(data.settings);change(next);await browser.storage.local.set({settings:next});prefs=next;}
    catch(e){busy=false;render();$('status').textContent='保存に失敗しました。再度操作してください。';return;}
    busy=false;render();
  }
  $('enabled').addEventListener('change',e=>{const value=e.target.checked;void save(s=>s.enabled=value);});
  $('restore').addEventListener('click',()=>void save(s=>s.enabled=false));
  $('reset').addEventListener('click',()=>void save(s=>Object.assign(s,R.settings(null),{autoWeb:s.autoWeb})));
  for(const key of ['autoWeb','hideNewPlugins','hideNewSkills'])$(key).addEventListener('change',e=>{const value=e.target.checked;void save(s=>s[key]=value);});
  const P=globalThis.FxGPTPickRules;
  function error(msg){$('status').className='error';$('status').textContent=msg;}
  function el(tag,text){
    const node=document.createElement(tag);
    if(text)node.textContent=text;
    return node;
  }
  async function changeRule(key,change){
    try{
      if(!change){await browser.storage.local.remove(key);return;}
      const current=(await browser.storage.local.get(key))[key];
      if(P.valid(key,current))await browser.storage.local.set({[key]:{...current,...change}});
    }catch{render();error('ルールの変更を保存できませんでした。');}
  }
  function renderPicker(){
    $('pause').checked=paused;
    $('pause').disabled=busy||!prefs.enabled;
    $('start').disabled=busy||!prefs.enabled||paused;
    const entries=P.list(db);
    $('count').textContent=entries.length+' 件';
    $('entries').replaceChildren();
    for(const [key,rule] of entries){
      const card=el('article'), label=el('label'), name=el('span',rule.title||rule.label);
      label.className='item';
      name.append(el('time',new Date(rule.time).toLocaleString('ja-JP')+' · '+rule.tag));
      const toggle=el('input'); toggle.type='checkbox';toggle.checked=rule.enabled;
      toggle.onchange=()=>void changeRule(key,{enabled:toggle.checked});
      label.append(name,toggle);
      const tools=el('div');tools.className='tools';
      const title=el('input');title.type='text';title.maxLength=48;title.value=rule.title;
      title.placeholder='名前を付ける';title.setAttribute('aria-label',rule.label+'の名前');
      const update=el('button','保存'),remove=el('button','削除');
      update.onclick=()=>void changeRule(key,{title:title.value.trim()});
      title.onkeydown=e=>{if(e.key==='Enter')update.click();};
      remove.onclick=()=>{
        if(remove.dataset.confirm){void changeRule(key,null);return;}
        remove.dataset.confirm='yes';remove.textContent='削除する';
        setTimeout(()=>{delete remove.dataset.confirm;remove.textContent='削除';},3500);
      };
      tools.append(title,update,remove);card.append(label,tools);$('entries').append(card);
    }
  }
  $('pause').onchange=async()=>{
    try{await browser.storage.local.set({pickPaused:$('pause').checked});}
    catch{render();error('設定を保存できませんでした。');}
  };
  $('start').onclick=async()=>{
    $('start').disabled=true;
    try{
      const [tab]=await browser.tabs.query({active:true,currentWindow:true});
      const res=await browser.tabs.sendMessage(tab.id,{type:'fxgpt-ui-pick-v2'});
      if(!res?.ok)throw Error();
      window.close();
    }catch{
      renderPicker();error('ChatGPT のタブで開いてください。更新直後はページを再読み込みしてください。');
    }
  };
  function sync(){
    prefs=R.settings(db.settings);paused=db.pickPaused===true;
    catalog=Array.isArray(db.catalog)?db.catalog:[];render();
  }
  let rev=0;
  browser.storage.onChanged.addListener((c,area)=>{
    if(area!=='local')return;
    rev++;
    for(const [k,d] of Object.entries(c)){
      if(d.newValue===undefined)delete db[k];else db[k]=d.newValue;
    }
    sync();
  });
  async function init(){
    try{
      const v=rev,data=await browser.storage.local.get(null);
      if(v!==rev)return init();
      db=data;sync();
    }catch{error('設定を読み込めませんでした。');}
  }
  void init();
})();
