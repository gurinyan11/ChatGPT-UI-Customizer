/* Select only the pictured app prompt's native web action.
   ChatGPT retains ownership of focus, inert, scroll lock and the backdrop. */
(() => {
  'use strict';
  const controls='button,a,[role="button"],[role="link"]';
  const dialogs='dialog,[role="dialog"],[aria-modal="true"],[data-radix-dialog-content],[data-vaul-drawer]';
  const excluded='[data-message-author-role],[data-turn-id],[data-turn],article,.markdown,pre,code,[contenteditable="true"],[role="alertdialog"]';
  const closed='[hidden],[inert],[aria-hidden="true"],[data-state="closed"],dialog:not([open])';
  const trim=s=>(s||'').normalize('NFKC').replace(/[\s\u200b-\u200f\ufeff]/g,'').toLowerCase();
  const title='chatgptアプリで、できることを広げよう';
  const open='アプリを開く', web='ウェブ版で続ける';
  const label=e=>{
    const text=trim(e.textContent);
    return text===web||text===open ? text : (trim(e.getAttribute('aria-label'))||text);
  };
  let clicking=null,enabled=false,loaded=false,frame=0;
  const candidates=new Set(),clicked=new Set(),queued=new Map();
  // A running picker intercepts page clicks. Allow only this synchronous action.
  globalThis.FxGPTWebPrompt={isOwnClick:e=>e.type==='click'&&!e.isTrusted&&e.target===clicking};

  function active(el){
    if(!el.isConnected || el.closest(closed) || el.matches(':disabled,[aria-disabled="true"]'))return false;
    // Older manual rules may have hidden the panel while leaving the mask up.
    return !!el.closest('[data-fxgpt-picked-v2]') ||
      (el.getClientRects().length>0 && getComputedStyle(el).visibility==='visible');
  }
  function findPanel(btn){
    const dialog=btn.closest(dialogs);
    if(dialog)return dialog;
    // Some mobile bottom sheets use only a fixed container and a backdrop.
    for(let e=btn.parentElement;e && e!==document.body;e=e.parentElement){
      if(getComputedStyle(e).position==='fixed')return e;
    }
    return null;
  }
  function matches(btn){
    if(!(btn instanceof HTMLElement)||btn.closest(excluded)||label(btn)!==web||!active(btn))return false;
    if(btn.closest('form')||btn.hasAttribute('form')||btn.hasAttribute('download'))return false;
    const link=btn.closest('a[href]');
    if(link && !['','#'].includes(link.getAttribute('href')))return false;
    const panel=findPanel(btn);
    if(!panel || panel.getElementsByTagName('*').item(240))return false;
    const copy=trim(panel.textContent);
    if(!copy.includes(title) && !trim(panel.getAttribute('aria-label')).includes(title))return false;
    const actions=[...panel.querySelectorAll(controls)].filter(e=>
      (!e.closest(dialogs)||e.closest(dialogs)===panel) && !e.closest(excluded) && active(e));
    return actions.filter(e=>label(e)===web).length===1 && actions.some(e=>label(e)===open);
  }
  function check(){
    frame=0;
    for(const btn of clicked)if(!active(btn)||label(btn)!==web)clicked.delete(btn);
    for(const btn of candidates){
      if(!btn.isConnected||clicked.has(btn)||queued.has(btn)||!matches(btn))continue;
      // Allow React to attach the event handler and finish rendering the sheet.
      queued.set(btn,setTimeout(()=>{
        queued.delete(btn);
        if(!enabled||document.hidden||!matches(btn))return;
        clicked.add(btn);
        clicking=btn;
        try{btn.click();}finally{clicking=null;}
      },100));
    }
    candidates.clear();
  }
  function schedule(){
    if(!frame && (candidates.size||clicked.size))frame=requestAnimationFrame(check);
  }
  function consider(btn){
    if(!btn.closest(excluded)&&label(btn)===web)candidates.add(btn);
  }
  function collect(root){
    if(!root || root.closest(excluded))return;
    if(root.matches(controls))consider(root);
    for(const e of root.querySelectorAll(controls))consider(e);
  }
  const observer=new MutationObserver(records=>{
    const roots=new Set();
    for(const r of records){
      const el=r.target.nodeType===1?r.target:r.target.parentElement;
      if(!el||el.closest(excluded))continue;
      const panel=el.closest(dialogs);
      if(panel)roots.add(panel);
      else{
        if(r.type==='attributes' && el!==document.body && el!==document.documentElement)roots.add(el);
        const action=el.closest(controls);
        if(action)consider(action);
        for(const n of r.addedNodes)if(n.nodeType===1)roots.add(n);
        // A title or primary action may be inserted after the secondary button.
        if(el!==document.body && el!==document.documentElement && (r.type==='characterData'||r.addedNodes.length)){
          const inserted=r.type==='characterData'?[r.target]:r.addedNodes;
          for(const node of inserted){
            if(node.nodeType===1 && node.getElementsByTagName('*').item(240))continue;
            if(!/アプリ|ウェブ版|広げよう/.test(node.textContent||''))continue;
            const sheet=getComputedStyle(el).position==='fixed'?el:findPanel(el);
            if(sheet)roots.add(sheet);
            break;
          }
        }
      }
    }
    for(const root of roots)collect(root);
    schedule();
  });
  function rescan(){
    if(!enabled||document.hidden)return;
    collect(document.body);schedule();
  }
  function sync(raw){
    loaded=true;
    const prefs=globalThis.FxGPTUIRules.settings(raw);
    const next=prefs.enabled && prefs.autoWeb;
    if(enabled===next)return;
    enabled=next;
    if(!enabled){
      observer.disconnect();
      if(frame)cancelAnimationFrame(frame);
      frame=0;
      for(const timeout of queued.values())clearTimeout(timeout);
      queued.clear();candidates.clear();clicked.clear();
      return;
    }
    observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,
      attributeFilter:['aria-label','role','aria-modal','hidden','aria-hidden','inert','open','data-state','disabled','aria-disabled']});
    rescan();
  }
  document.addEventListener('visibilitychange',rescan);
  window.addEventListener('pageshow',rescan);
  browser.storage.onChanged.addListener((change,area)=>{
    if(area==='local' && change.settings)sync(change.settings.newValue);
  });
  browser.storage.local.get('settings').then(db=>{if(!loaded)sync(db.settings);}).catch(()=>{});
})();
