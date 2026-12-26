/* ChatGPT UI Customizer — shared rule definitions, no remote dependencies. */
(() => {
  'use strict';
  const standard = [
    {id:'primary:photo', label:'写真', names:['写真','Photos','Photo']},
    {id:'primary:file', label:'ファイル', names:['ファイル','Files','File']},
    {id:'primary:space', label:'Space のファイルを追加', names:['Space のファイルを追加','Add files from Space','Add Space files']},
    {id:'primary:image', label:'画像を作成', names:['画像を作成','Create image','Create an image']},
    {id:'primary:web', label:'ウェブ検索', names:['ウェブ検索','Web search','Search the web']},
    {id:'primary:research', label:'Deep Research', names:['Deep Research','Deep research'], plugin:'connector_openai_deep_research'},
    {id:'primary:camera', label:'カメラ', names:['カメラ','Camera']}
  ];
  const footer = {id:'other:search-hint', label:'プラグイン検索案内（試験的）', group:'other'};
  const base = standard.map(({id,label})=>({id,label,group:'primary'}));
  const defaults = {enabled:true, autoWeb:true, items:{}, hideNewPlugins:true, hideNewSkills:true};
  const normalize = s => String(s||'').replace(/\s+/g,' ').trim();
  function settings(raw) {
    const r = raw && typeof raw==='object' ? raw : {};
    const items = Object.create(null);
    for (const [id,v] of Object.entries(r.items || {})) {
      if (typeof v==='boolean' && /^(primary|plugin|skill|other):/.test(id)) items[id]=v;
    }
    return {enabled:r.enabled!==false, autoWeb:r.autoWeb!==false, items, hideNewPlugins:r.hideNewPlugins!==false, hideNewSkills:r.hideNewSkills!==false};
  }
  function shown(item,s) {
    // Photo and File remain on by default, but are individually configurable.
    if (Object.prototype.hasOwnProperty.call(s.items,item.id)) return s.items[item.id];
    if (item.group==='plugins') return !s.hideNewPlugins;
    if (item.group==='skills') return !s.hideNewSkills;
    return item.id==='primary:photo' || item.id==='primary:file';
  }
  function labelOf(row) {
    const content = row.querySelector(':scope > [data-menu-row-content="true"]');
    if (!content) return '';
    const labelRoot = [...content.children].find(e=>!e.hasAttribute('data-leading-icon-slot'));
    if (!labelRoot) return '';
    // Observed V2: second slot contains a title and optional description.
    const clone = labelRoot.cloneNode(true);
    clone.querySelectorAll('svg,style,[aria-hidden="true"]').forEach(e=>e.remove());
    let title = clone;
    while (title.firstElementChild && ![...title.childNodes].some(n=>n.nodeType===3 && normalize(n.textContent))) {
      title = title.firstElementChild;
    }
    return normalize(title.textContent).slice(0,200);
  }
  function classify(row,section) {
    const label=labelOf(row);
    if (!label) return null;
    const pid=row.getAttribute('data-plugin-impression-id');
    if (section==='chatgpt-primary') {
      const match=standard.find(x=>(x.plugin && x.plugin===pid)||x.names.includes(label));
      return match?{id:match.id,label,group:'primary'}:null;
    }
    if (section==='plugins') {
      if (label==='スケッチ'||label==='Sketch') return {id:'plugin:sketch',label,group:'plugins'};
      // Unknown controls without a plugin ID are deliberately left untouched.
      if (!pid) return null;
      return {id:'plugin:'+pid,label,group:'plugins'};
    }
    if (section==='skills') return {id:'skill:'+label,label,group:'skills'};
    return null;
  }
  globalThis.FxGPTUIRules={base,footer,defaults,settings,shown,labelOf,classify,normalize};
})();

/* A separate key per rule prevents two tabs or the legacy settings writer
   from overwriting one another. Rule values contain no captured text or URL. */
(() => {
  'use strict';
  const prefix='pick2:';
  const labels=['Codex','Work','アップグレード','新機能','おすすめ','案内','ボタン','リンク','メニュー項目','アプリ誘導','項目'];
  function valid(k,v) {
    return /^pick2:[0-9a-f]{64}$/.test(k) && v && typeof v.tag==='string' && v.tag.length>0
      && (v.path===undefined || (Array.isArray(v.path) && v.path.every(i=>Number.isSafeInteger(i)&&i>=0)
        && /^[0-9a-f]{64}$/.test(v.digest)))
      && labels.includes(v.label) && Number.isSafeInteger(v.time) && v.time>0
      && typeof v.enabled==='boolean' && typeof v.title==='string' && v.title.length<=48;
  }
  function list(db) {
    return Object.entries(db).filter(([k,v])=>valid(k,v)).sort((a,b)=>b[1].time-a[1].time);
  }
  globalThis.FxGPTPickRules={prefix,labels,valid,list};
})();
