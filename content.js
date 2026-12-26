(() => {
  'use strict';
  const R=globalThis.FxGPTUIRules;
  const MARK='data-fxgpt-ui-customizer-hidden';
  const PLUS='button[data-composer-navigation-target="add-context"][aria-expanded="true"]';
  const OVERLAY='[data-composer-overlay-floating-ui="true"]';
  const SCROLL='[data-mention-list-scroll-area]';
  const SECTION='[data-mention-section-id]';
  const ROW='button[data-list-navigation-item="true"]';
  let prefs=R.settings(null), loaded=false, frame=0, currentRoot=null, keyboardBypass=false;
  let catalogJSON=null, pendingCatalog=null, savingCatalog=false;
  const marked=new Set();
  function clear() {
    for(const e of marked) e.removeAttribute(MARK);
    marked.clear();
  }
  function reconcile(desired) {
    for(const e of marked) if(!desired.has(e)) e.removeAttribute(MARK);
    for(const e of desired) if(!marked.has(e)) e.setAttribute(MARK,'');
    marked.clear();
    for(const e of desired) marked.add(e);
  }
  function visible(e) {
    return e.isConnected && e.getClientRects().length>0 && !e.closest('[hidden],[inert],[aria-hidden="true"]') && getComputedStyle(e).visibility!=='hidden';
  }
  async function flushCatalog() {
    if(savingCatalog) return;
    savingCatalog=true;
    try {
      while(pendingCatalog) {
        const next=pendingCatalog; pendingCatalog=null;
        const stored=(await browser.storage.local.get('catalog')).catalog;
        if(JSON.stringify(stored)!==JSON.stringify(next)) await browser.storage.local.set({catalog:next});
      }
    } catch(e) {catalogJSON=null; console.warn('[ChatGPT UI Customizer] catalog:',e);}
    finally {savingCatalog=false;}
  }
  function publishCatalog(items) {
    const next=items.map(({id,label,group})=>({id,label,group}));
    const json=JSON.stringify(next);
    if(json===catalogJSON) return;
    catalogJSON=json; pendingCatalog=next; void flushCatalog();
  }
  function footerCandidates(root,scroll) {
    // Footer parent is not yet captured; only a unique, non-interactive exact-text leaf is eligible.
    const labels=new Set(['入力してプラグインを検索','Type to search plugins']);
    return [...root.querySelectorAll('div,span,p')].filter(e=>
      e.children.length===0 && labels.has(R.normalize(e.textContent)) &&
      !e.closest(`${ROW},${SECTION},button,a,input,textarea,[role="alert"],[role="status"],[role="button"],[contenteditable="true"]`) &&
      (scroll.contains(e)||root.contains(e)));
  }
  function apply() {
    if(!loaded) return;
    if(document.querySelectorAll(PLUS).length!==1) {
      clear(); currentRoot=null; keyboardBypass=false; return;
    }
    const roots=[...document.querySelectorAll(OVERLAY)].filter(e=>visible(e)&&e.querySelector(`${SCROLL} [data-mention-section-id="chatgpt-primary"]`));
    if(roots.length!==1) {clear();currentRoot=null;return;}
    const root=roots[0];
    if(root!==currentRoot){clear();currentRoot=root;}
    const scrolls=[...root.querySelectorAll(SCROLL)].filter(e=>e.querySelector('[data-mention-section-id="chatgpt-primary"]'));
    if(scrolls.length!==1){clear();return;}
    const scroll=scrolls[0];
    const entries=[];const groups=[];
    for(const section of scroll.querySelectorAll(SECTION)) {
      const sid=section.getAttribute('data-mention-section-id');
      if(!['chatgpt-primary','plugins','skills'].includes(sid))continue;
      const containers=[...section.children].filter(e=>e.hasAttribute('data-mention-section-items'));
      if(containers.length!==1)continue;
      const container=containers[0];
      const rows=[...container.children].filter(e=>e.matches(ROW));
      const known=rows.map(row=>({row,item:R.classify(row,sid)}));
      entries.push(...known.filter(x=>x.item));
      groups.push({section,sid,container,rows,known});
    }
    const ids=entries.map(x=>x.item.id);
    // Positive identification of both attachment entries prevents affecting @ search or a redesigned menu.
    if(ids.filter(id=>id==='primary:photo').length!==1||ids.filter(id=>id==='primary:file').length!==1||new Set(ids).size!==ids.length){clear();return;}
    const hints=footerCandidates(root,scroll);
    publishCatalog([...entries.map(x=>x.item),...(hints.length===1?[R.footer]:[])]);
    if(!prefs.enabled||keyboardBypass){clear();return;}
    const desired=new Set(entries.filter(x=>!R.shown(x.item,prefs)).map(x=>x.row));
    for(const g of groups){
      // Collapse only the exact V3 structure with no extra children or unknown controls.
      if(g.sid!=='chatgpt-primary'&&g.rows.length&&g.section.children.length===1&&g.container.children.length===g.rows.length&&g.known.every(x=>x.item&&desired.has(x.row)))desired.add(g.section);
    }
    if(hints.length===1&&!R.shown(R.footer,prefs))desired.add(hints[0]);
    reconcile(desired);
  }
  function schedule() {
    if(frame||!loaded)return;
    frame=requestAnimationFrame(()=>{frame=0;try{apply();}catch(e){clear();console.warn('[ChatGPT UI Customizer]',e);}});
  }
  const observer=new MutationObserver(records=>{
    if(currentRoot||marked.size||records.some(r=>r.type==='attributes'&&r.target.matches?.('button[data-composer-navigation-target="add-context"]'))||document.querySelector(PLUS))schedule();
  });
  // React may still navigate hidden items with its internal keyboard index.
  // Reveal the native menu before navigation/activation, without blocking native events.
  window.addEventListener('keydown',e=>{
    if(!prefs.enabled||!currentRoot||!document.querySelector(PLUS))return;
    if(['ArrowUp','ArrowDown','Home','End','Tab','Enter',' '].includes(e.key)){
      keyboardBypass=true;clear();
    }
  },true);
  browser.storage.onChanged.addListener((changes,area)=>{
    if(area!=='local'||!changes.settings)return;
    prefs=R.settings(changes.settings.newValue);loaded=true;
    if(!prefs.enabled)clear();
    schedule();
  });
  browser.storage.local.get('settings').then(data=>{
    if(!loaded)prefs=R.settings(data.settings);
    loaded=true;
    observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-expanded']});
    schedule();
  }).catch(e=>console.warn('[ChatGPT UI Customizer] settings:',e));
})();
