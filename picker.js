/* FxGPT1 · the tap decides what to hide. Matching is only for later renders. */
(() => {
  'use strict';
  const P=globalThis.FxGPTPickRules, norm=globalThis.FxGPTUIRules.normalize;
  const MARK='data-fxgpt-picked-v2';
  const ACTION='a,button,[role="button"],[role="link"],[role="menuitem"],[role="option"]';
  const fields=['role','aria-label','title','alt','data-testid','href'];
  const active=()=>db.settings?.enabled!==false && db.pickPaused!==true;
  let db={}, ready=false, rev=0, host=null, panel, frame, note, preview=false;
  let pick=[], pos=0, stack=[], writes=Promise.resolve(), refresh=0;
  const marked=new Set(), live=new Map(), saving=new Set(), pending=new Set();
  const enc=new TextEncoder();
  const digest=async s=>Array.from(new Uint8Array(
    await crypto.subtle.digest('SHA-256',enc.encode(s))
  ),n=>n.toString(16).padStart(2,'0')).join('');
  function pathOf(el){
    const path=[];
    for(let e=el;e && e!==document.body;e=e.parentElement){
      let i=0;
      for(let n=e.previousElementSibling;n;n=n.previousElementSibling)i++;
      path.push(i);
    }
    return path.reverse();
  }
  function locate(path){
    let e=document.body;
    for(const i of path){e=e?.children[i];if(!e)break;}
    return e;
  }
  function region(el){
    const zone=el.closest('nav,header,aside,footer,main,[role="navigation"],[role="menu"],[role="toolbar"]');
    return zone ? (zone.getAttribute('role')||zone.localName) : 'page';
  }
  // Bound work for large containers. Size never limits selection.
  function signature(el,legacy=false){
    const parent=el.parentElement;
    const walk=document.createTreeWalker(el,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
    let n=el, body='',meta=[],count=0;
    do{
      if(++count>90 || (n.nodeType===3 && n.length+body.length>520)){
        return JSON.stringify([3,'container',el.localName,el.getAttribute('role'),el.getAttribute('data-testid'),el.id]);
      }
      if(n.nodeType===3)body+=' '+n.data;
      else{
        const values=fields.map(k=>norm(n.getAttribute(k)?.slice(0,600)));
        // A card may link to a different conversation on every page.
        if(!legacy && n!==el)values[5]='';
        if(n===el||values.some(Boolean))meta.push([n.localName,...values]);
      }
    }while((n=walk.nextNode()));
    if(legacy)return JSON.stringify([2,region(el),parent.localName,parent.getAttribute('role'),
      parent.getAttribute('data-testid'),meta,norm(body)]);
    return JSON.stringify([3,parent.localName,meta,norm(body)]);
  }
  // Read existing pre-0.2.2 rules only. This code never chooses the tap target.
  function oldCard(el){
    if(el.childElementCount===1 || el.getElementsByTagName('*').item(100))return false;
    const s=el.textContent.normalize('NFKC').replace(/[\s\u200b-\u200f\ufeff]/g,'');
    return /^ChatGPTはアプリでもっと快適この会話をアプリで開けば、最初からやり直さずに追加の質問ができます。アプリを開く[×✕✖]?$/.test(s)
      && !!el.querySelector('button,a,[role=button],[role=link]');
  }
  function mark(el){
    if(!el.hasAttribute(MARK))el.setAttribute(MARK,'');
    marked.add(el);
  }
  function show(el){if(marked.delete(el))el.removeAttribute(MARK);}
  function reveal(){for(const el of marked)show(el);}
  function reconcile(){
    if(!active())return reveal();
    const wanted=new Set(saving);
    for(const [k,el] of live){
      if(!el.isConnected || (!db[k]?.enabled && !saving.has(el)))live.delete(k);
      else wanted.add(el);
    }
    for(const el of marked)if(!wanted.has(el))show(el);
    for(const el of wanted)mark(el);
  }
  let entries=[],epoch=0;
  function missing(){return entries.filter(([k])=>!live.has(k));}
  // Reuse the precise position first. Only search newly mounted branches for
  // unmapped rules. Never rescan a long conversation for every streamed token.
  async function match(version,roots,ancestors){
    const cache=new Map();
    function hash(el,legacy){
      const s=signature(el,legacy);
      if(!cache.has(s))cache.set(s,digest(s));
      return cache.get(s);
    }
    for(const [key,rule] of missing()){
      if(version!==epoch)return;
      const legacy=!rule.path, oldBanner=legacy && rule.label==='アプリ誘導';
      const matches=async el=>{
        if(!el || !el.isConnected)return false;
        if(oldBanner)return oldCard(el);
        if(el.localName!==rule.tag)return false;
        if(rule.parent && el.parentElement?.localName!==rule.parent)return false;
        return (await hash(el,legacy))===(legacy?key.slice(P.prefix.length):rule.digest);
      };
      let hit=null;
      if(!legacy){
        const el=locate(rule.path);
        if(await matches(el))hit=el;
      }
      if(!hit && !rule.positionOnly){
        const query=oldBanner?'div,section,aside,li,span,[role=banner],[role=status],[role=alert]':CSS.escape(rule.tag);
        const candidates=new Set();
        for(const root of roots){
          if(!root.isConnected)continue;
          if(root.matches(query))candidates.add(root);
          for(const e of root.querySelectorAll(query))candidates.add(e);
        }
        for(const n of ancestors)if(n.matches(query))candidates.add(n);
        const list=[...candidates];
        for(let i=0;i<list.length;i+=80){
          if(version!==epoch || live.has(key))break;
          const chunk=list.slice(i,i+80);
          const found=await Promise.all(chunk.map(matches));
          const at=found.indexOf(true);
          if(at>=0){hit=chunk[at];break;}
          if(cache.size>500)cache.clear();
        }
      }
      if(version!==epoch)return;
      if(hit?.isConnected && !live.has(key)){
        live.set(key,hit);
        mark(hit);
      }
    }
  }
  const changed=new Set();
  function scan(){
    refresh=0;
    const roots=[...pending],ancestors=[...changed];
    pending.clear();changed.clear();
    reconcile();
    if(!missing().length)return;
    void match(epoch,roots,ancestors).catch(()=>{});
  }
  const watch=new MutationObserver(records=>{
    reconcile();
    if(!missing().length)return;
    for(const r of records){
      for(const n of r.addedNodes)if(n.nodeType===1)pending.add(n);
      const t=r.target.nodeType===1?r.target:r.target.parentElement;
      for(let n=t;n && n!==document.documentElement;n=n.parentElement)changed.add(n);
    }
    if(!refresh)refresh=requestAnimationFrame(scan);
  });
  function rebuild(){
    epoch++;
    if(refresh)cancelAnimationFrame(refresh);
    refresh=0;
    watch.disconnect();pending.clear();changed.clear();
    entries=active()?P.list(db).filter(([,r])=>r.enabled):[];
    const enabled=new Set(entries.map(([k])=>k));
    for(const k of live.keys())if(!enabled.has(k))live.delete(k);
    reconcile();
    if(!entries.length)return;
    watch.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:fields});
    pending.add(document.body);scan();
  }
  function tell(msg){if(host)note.textContent=msg;}
  function hint(){tell(preview?'枠を確認して「隠す」を押します':'隠したい箇所をタップ');}
  function buttons(){
    if(!host)return;
    panel.querySelector('#undo').disabled=!stack.length;
    panel.querySelector('#mode').setAttribute('aria-pressed',String(preview));
    panel.querySelector('#range').hidden=!preview;
    panel.querySelector('#less').disabled=!pick.length||pos===0;
    panel.querySelector('#more').disabled=pos>=pick.length-1;
    panel.querySelector('#hide').disabled=!pick.length;
  }
  function clearPick(){
    pick=[];pos=0;
    if(frame)frame.hidden=true;
    buttons();
  }
  function draw(){
    const item=pick[pos];
    if(!item||!host)return;
    if(!item.el.isConnected){
      clearPick();tell('表示が変わりました。もう一度選んでください。');return;
    }
    const r=item.el.getBoundingClientRect();
    Object.assign(frame.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
    frame.hidden=false;
    tell(item.label+' · 範囲 '+(pos+1)+' / '+pick.length);
    buttons();
  }
  function queue(job){
    writes=writes.then(job).catch(()=>{tell('保存できませんでした。設定を確認してください。');buttons();});
  }
  function commit(item){
    const el=item.el;
    clearPick();
    if(!el.isConnected)return;
    const session=host, path=pathOf(el), value=signature(el), parent=el.parentElement?.localName;
    // The hide takes effect in this click, before hashing or storage.
    saving.add(el);mark(el);
    queue(async()=>{
      try{
        const hash=await digest(value);
        const key=P.prefix+await digest(JSON.stringify([3,hash,path]));
        // Disambiguate repeated siblings without refusing either selection.
        const positionOnly=value.startsWith('[3,"container",') || el.parentElement?.childElementCount>256 ||
          Array.from(el.parentElement?.children||[]).some(
          n=>n!==el && n.localName===el.localName && signature(n)===value);
        const old=db[key];
        const rule={tag:el.localName,parent:positionOnly?null:parent,path,digest:hash,positionOnly,time:Date.now(),
          label:item.label,enabled:true,title:old?.title||''};
        if(active())live.set(key,el);
        try{await browser.storage.local.set({[key]:rule});}
        catch(err){live.delete(key);throw err;}
        if(host===session){
          stack.push({key,old,time:rule.time});buttons();
          tell(item.label+'を非表示にしました');
        }
      }finally{
        saving.delete(el);
        if(!active() || ![...live.values()].includes(el))show(el);
      }
    });
  }
  function undo(){
    queue(async()=>{
      const last=stack.at(-1);
      if(!last)return;
      const current=(await browser.storage.local.get(last.key))[last.key];
      if(current?.time===last.time){
        if(last.old)await browser.storage.local.set({[last.key]:last.old});
        else await browser.storage.local.remove(last.key);
      }
      stack.pop();clearPick();tell('直前の操作を取り消しました');
    });
  }
  function select(target){
    clearPick();
    if(!(target instanceof Element))return;
    if(target===document.documentElement)target=document.body;
    for(let e=target;e && e!==document.documentElement;e=e.parentElement){
      const label=e.matches('a,[role=link]')?'リンク':e.matches(ACTION)?'ボタン':'項目';
      pick.push({el:e,label});
    }
    if(!pick.length)return;
    // A tap on a glyph inside a button selects the button. Range mode can
    // always step back down to that glyph, or up through every parent.
    pos=Math.max(0,pick.findIndex(item=>item.el.matches(ACTION)));
    if(preview)draw();else commit(pick[pos]);
  }

  const events=['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend',
    'click','auxclick','contextmenu','dblclick','submit','dragstart'];
  function intercept(e){
    if(!host||e.composedPath().includes(host))return;
    if(globalThis.FxGPTWebPrompt?.isOwnClick(e))return;
    if(!host.isConnected){stop();return;}
    e.stopImmediatePropagation();
    // Let native scrolling generate/cancel a tap. Do not act on touchend.
    if(!['touchstart','touchend','pointerdown','pointerup'].includes(e.type))e.preventDefault();
    if(e.type==='click' && e.isTrusted && e.button===0){select(e.target);}
  }
  function key(e){
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();stop();}
    else if(e.target!==host && ['Enter',' '].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();}
  }
  function stop(){
    if(!host)return;
    for(const t of events)window.removeEventListener(t,intercept,true);
    window.removeEventListener('keydown',key,true);
    window.removeEventListener('scroll',draw,true);
    window.removeEventListener('resize',draw,true);
    clearPick();stack=[];host.remove();host=panel=frame=note=null;
  }
  window.addEventListener('pagehide',stop);
  function start(){
    if(host)return;
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
    preview=false;
    host=document.createElement('div');
    host.setAttribute('data-fxgpt-selection','');
    host.style.cssText='all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important';
    panel=host.attachShadow({mode:'closed'});
    function add(tag,parent,id,text,handler){
      const e=document.createElement(tag);e.id=id;
      if(text)e.textContent=text;
      if(handler){e.type='button';e.addEventListener('click',event=>{
        event.stopPropagation();if(event.isTrusted){handler();}
      });}
      parent.append(e);return e;
    }
    add('style',panel,'style',`
      *{box-sizing:border-box}
      [hidden]{display:none!important}
      #frame{position:fixed;pointer-events:none;outline:3px solid #21d9a4;outline-offset:1px;
        border-radius:7px;background:#11bd8b25;box-shadow:0 0 0 100vmax #0004}
      #bar{position:fixed;bottom:0;left:0;right:0;max-width:540px;margin:auto;
        padding:8px 10px calc(8px + env(safe-area-inset-bottom));font:14px/1.4 system-ui,sans-serif;
        background:#f9fafb;color:#172624;pointer-events:auto;border-radius:15px 15px 0 0;
        box-shadow:0 0 0 1px #80808077,0 -5px 20px #0002}
      #bar.top{top:0;bottom:auto;border-radius:0 0 15px 15px;padding:8px 10px}
      #msg{display:flex;align-items:center;min-height:36px;padding-left:4px;gap:6px}
      #note{flex:1;font-size:13px}
      #main,#range{display:flex;gap:6px;margin-top:5px}
      button{font:inherit;font-weight:600;flex:1;min-height:44px;color:inherit;
        background:#e4eae8;border:none;border-radius:9px;padding:5px 3px;cursor:pointer}
      #move{flex:none;min-width:50px;min-height:36px;font-size:12px}
      #done,#hide,[aria-pressed=true]{background:#146653;color:white}
      :disabled{opacity:.42}
      @media(prefers-color-scheme:dark){
        #bar{background:#1d2224;color:#f4f7f6}button{background:#353c3d}
        #done,#hide,[aria-pressed=true]{background:#83dbc2;color:#0c3226}}
    `);
    for(const t of events)panel.addEventListener(t,e=>e.stopPropagation());
    frame=add('div',panel,'frame');frame.hidden=true;
    const bar=add('div',panel,'bar'),msg=add('div',bar,'msg');
    note=add('span',msg,'note');note.setAttribute('role','status');
    const move=add('button',msg,'move','上へ',()=>{
      move.textContent=bar.classList.toggle('top')?'下へ':'上へ';
    });
    const range=add('div',bar,'range');
    add('button',range,'less','狭く',()=>{pos--;draw();});
    add('button',range,'more','広く',()=>{pos++;draw();});
    add('button',range,'hide','隠す',()=>{if(pick[pos])commit(pick[pos]);});
    const main=add('div',bar,'main');
    add('button',main,'mode','範囲調整',()=>{preview=!preview;clearPick();hint();});
    add('button',main,'undo','取り消し',undo);
    add('button',main,'done','終了',stop);
    document.documentElement.append(host);
    for(const t of events)window.addEventListener(t,intercept,{capture:true,passive:false});
    window.addEventListener('keydown',key,true);
    window.addEventListener('scroll',draw,true);
    window.addEventListener('resize',draw,true);
    hint();buttons();
  }
  browser.runtime.onMessage.addListener((msg,sender)=>{
    if(msg?.type!=='fxgpt-ui-pick-v2' || sender.id!==browser.runtime.id)return;
    const ok=ready && active();
    if(ok)start();
    return Promise.resolve({ok});
  });
  browser.storage.onChanged.addListener((changes,area)=>{
    if(area!=='local')return;
    const relevant=Object.keys(changes).filter(k=>k==='settings'||k==='pickPaused'||k.startsWith(P.prefix));
    if(!relevant.length)return;
    rev++;
    for(const k of relevant){
      if(changes[k].newValue===undefined)delete db[k];else db[k]=changes[k].newValue;
    }
    if(!active())stop();
    if(ready)rebuild();
  });
  async function load(){
    const v=rev,data=await browser.storage.local.get(null);
    if(v!==rev)return load();
    db=data;ready=true;rebuild();
  }
  void load().catch(()=>{stop();reveal();});
})();
