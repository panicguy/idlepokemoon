// ==UserScript==
// @name         Poke Moon AutoPokelog by time Rebosteio
// @namespace    https://github.com/panicguy/idlepokemoon
// @version      0.3.0
// @description  Completa o Pokelog usando abates e metas reais da Pokédex, alterna hunts liberadas e retorna à hunt inicial.
// @match        https://idlepokemoon.com.br/play*
// @run-at       document-idle
// @grant        none
// @sandbox      raw
// ==/UserScript==
(() => {
'use strict';if(window.__rebosteioCounterRankers||window.__ipmAutoPokelog)return;window.__rebosteioCounterRankers=true;window.__ipmAutoPokelog=true;
  // BEGIN SHARED MOON DOCK — embedded in each standalone userscript.
  function moonDock() {
    if (window.__kjdMoonDockV2) return window.__kjdMoonDockV2;
    const entries = new Map();
    let dock = document.getElementById('kjd-moon-dock');
    if (!dock) {
      dock = document.createElement('nav'); dock.id = 'kjd-moon-dock';
      dock.setAttribute('aria-label', 'Automações Poke Moon'); document.body.appendChild(dock);
    }
    if (!document.getElementById('kjd-moon-dock-style')) {
      const css = document.createElement('style'); css.id = 'kjd-moon-dock-style';
      css.textContent = '#kjd-moon-dock{position:fixed;left:8px;top:50%;transform:translateY(-50%);z-index:2147483646;display:flex;flex-direction:column;gap:6px;padding:7px 5px;border:2px solid #785a28;border-radius:10px;background:#14100add;backdrop-filter:blur(4px);max-height:calc(100vh - 16px);overflow-y:auto;box-sizing:border-box}#kjd-moon-dock button{width:36px;height:36px;flex-shrink:0;display:flex;align-items:center;justify-content:center;padding:2px;border:1px solid transparent;border-radius:8px;background:transparent;cursor:pointer;font:23px system-ui;color:#ffe2a0}#kjd-moon-dock button:hover{background:#ffffff22}#kjd-moon-dock button.active{background:#d5aa4533;border-color:#d5aa45}#kjd-moon-dock canvas{width:29px;height:29px;object-fit:contain;image-rendering:pixelated;pointer-events:none}[data-kjd-panel]{box-sizing:border-box!important;max-width:calc(100vw - 16px)!important;max-height:calc(100vh - 16px)!important;overflow-y:auto!important}[data-kjd-panel][hidden]{display:none!important}#ipm-rota-best input{box-sizing:border-box;min-width:0}#ipm-rota-best label{min-width:0}';
      (document.head || document.documentElement).appendChild(css);
    }
    const foldKey = 'kjd-moon-dock-fold-v1';
    let folded = false, anchor = null, motion = 0, animations = [];
    try { const saved = JSON.parse(localStorage.getItem(foldKey) || '{}'); folded = saved.folded === true; if (Number.isFinite(saved.top)) anchor = saved.top; } catch (_) {}
    const foldStyle = document.createElement('style');
    foldStyle.textContent = '#kjd-moon-dock [data-dock-fold]{order:-1;position:sticky;top:0;z-index:2;background:#211d15;border-color:#806b3c;font-size:20px}#kjd-moon-dock [data-dock-fold]:focus-visible{outline:2px solid #ffe2a0;outline-offset:-2px}#kjd-moon-dock button[hidden]{display:none!important}#kjd-moon-dock.is-folding{overflow:hidden}#kjd-moon-dock [data-dock-chevron]{display:block;transition:transform .28s ease}#kjd-moon-dock.is-folded [data-dock-chevron]{transform:rotate(180deg)}@media(prefers-reduced-motion:reduce){#kjd-moon-dock [data-dock-chevron]{transition:none}}';
    (document.head || document.documentElement).appendChild(foldStyle);
    const foldButton = document.createElement('button');
    foldButton.type = 'button'; foldButton.dataset.dockFold = ''; foldButton.innerHTML = '<span data-dock-chevron aria-hidden="true">⌃</span>';
    dock.prepend(foldButton);
    function foldLabel() {
      foldButton.title = folded ? 'Expandir scripts' : 'Recolher scripts';
      foldButton.setAttribute('aria-label', foldButton.title); foldButton.setAttribute('aria-expanded', String(!folded));
      dock.classList.toggle('is-folded', folded);
    }
    function pin(top) {
      anchor = Math.max(8, Math.min(top, Math.max(8, innerHeight - dock.getBoundingClientRect().height - 8)));
      dock.style.top = anchor + 'px'; dock.style.transform = 'none';
    }
    async function setFolded(value, animate = true) {
      const turn = ++motion, start = dock.getBoundingClientRect();
      animations.forEach(a => a.cancel()); animations = [];
      folded = value === true; foldLabel();
      const buttons = [...entries.values()].map(e => e.button);
      if (folded) { document.querySelectorAll('[data-kjd-panel]').forEach(p => { p.hidden = true; }); sync(); }
      buttons.forEach(b => { b.hidden = false; b.inert = folded; });
      dock.style.height = 'auto';
      const endHeight = folded ? 54 : dock.getBoundingClientRect().height;
      dock.style.height = start.height + 'px';
      pin(Math.min(start.top, innerHeight - endHeight - 8));
      dock.classList.add('is-folding');
      const duration = animate && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 320 : 0;
      if (duration) {
        const opts = {duration,easing:'cubic-bezier(.22,.7,.25,1)',fill:'both'};
        animations.push(dock.animate([{height:start.height+'px'},{height:endHeight+'px'}],opts));
        buttons.forEach((b,i) => {
          const hidden = {opacity:0,transform:'translateY(-'+Math.min(240,(i+1)*28)+'px)'}, shown = {opacity:1,transform:'translateY(0)'};
          animations.push(b.animate(folded ? [shown,hidden] : [hidden,shown],opts));
        });
        await Promise.race([Promise.allSettled(animations.map(a => a.finished)), new Promise(resolve => setTimeout(resolve, duration + 60))]);
      }
      if (turn !== motion) return;
      buttons.forEach(b => { b.hidden = folded; b.inert = folded; });
      dock.style.height = folded ? '54px' : 'auto';
      animations.forEach(a => a.cancel()); animations = [];
      dock.classList.remove('is-folding'); pin(anchor ?? start.top);
      try { localStorage.setItem(foldKey, JSON.stringify({folded,top:anchor})); } catch (_) {}
    }
    foldButton.onclick = () => { void setFolded(!folded); };
    // Drag the toggle itself; only a stationary click folds the dock.
    const positionKey = 'kjd-moon-dock-position-v1';
    let dockDrag = null, suppressClick = false;
    function placeDock(x, y) {
      dock.style.left = Math.max(8, Math.min(x, innerWidth - dock.getBoundingClientRect().width - 8)) + 'px';
      pin(y);
    }
    try {
      const p = JSON.parse(localStorage.getItem(positionKey) || 'null');
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) placeDock(p.x, p.y);
    } catch (_) {}
    foldButton.style.touchAction = 'none'; foldButton.style.cursor = 'grab';
    foldButton.addEventListener('click', e => {
      if (suppressClick) { e.preventDefault(); e.stopImmediatePropagation(); suppressClick = false; }
    }, true);
    foldButton.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      const r = dock.getBoundingClientRect();
      dockDrag = {id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top,moved:false};
      suppressClick = false; foldButton.setPointerCapture(e.pointerId);
    });
    foldButton.addEventListener('pointermove', e => {
      if (!dockDrag || dockDrag.id !== e.pointerId) return;
      const dx=e.clientX-dockDrag.x, dy=e.clientY-dockDrag.y;
      if (!dockDrag.moved && Math.hypot(dx,dy)<5) return;
      dockDrag.moved=true; suppressClick=true; foldButton.style.cursor='grabbing';
      placeDock(dockDrag.left+dx,dockDrag.top+dy);
    });
    const finishDockDrag = e => {
      if (!dockDrag || dockDrag.id !== e.pointerId) return;
      if (dockDrag.moved) {
        const r=dock.getBoundingClientRect();
        try { localStorage.setItem(positionKey,JSON.stringify({x:r.left,y:r.top})); localStorage.setItem(foldKey,JSON.stringify({folded,top:anchor})); } catch (_) {}
      }
      dockDrag=null; foldButton.style.cursor='grab';
    };
    foldButton.addEventListener('pointerup',finishDockDrag);
    foldButton.addEventListener('pointercancel',finishDockDrag);
    foldButton.addEventListener('lostpointercapture',finishDockDrag);
    foldLabel();
    if (anchor !== null) pin(anchor);
    if (folded) dock.style.height = '54px';
    function clamp(pane, x, y) {
      if (pane.hidden) return;
      const rect = pane.getBoundingClientRect();
      pane.style.left = Math.max(8, Math.min(Number.isFinite(x) ? x : rect.left, innerWidth - rect.width - 8)) + 'px';
      pane.style.top = Math.max(8, Math.min(Number.isFinite(y) ? y : rect.top, innerHeight - rect.height - 8)) + 'px';
      pane.style.right = 'auto';
    }
    function sync() {
      for (const { pane, button } of entries.values()) {
        button.classList.toggle('active', !pane.hidden);
        button.setAttribute('aria-expanded', String(!pane.hidden));
      }
    }
    function register(id, label, image, pane) {
      let entry = entries.get(id);
      if (entry && entry.pane === pane) return entry.button;
      if (entry) { entry.observer.disconnect(); entry.button.remove(); }
      const button = document.createElement('button');
      button.type = 'button'; button.title = label; button.dataset.kjdButton = id;
      button.setAttribute('aria-label', label); button.setAttribute('aria-controls', pane.id);
      if (image && image.tagName === 'CANVAS') button.appendChild(image); else button.textContent = '🌙';
      pane.hidden = true; pane.dataset.kjdPanel = id;
      button.onclick = () => {
        const opening = pane.hidden;
        document.querySelectorAll('[data-kjd-panel]').forEach(p => { p.hidden = true; });
        pane.hidden = !opening;
        if (opening) clamp(pane);
        sync();
      };
      const observer = new MutationObserver(sync); observer.observe(pane, { attributes: true, attributeFilter: ['hidden'] });
      entries.set(id, { pane, button, observer }); dock.appendChild(button); sync();
      button.hidden = folded; button.inert = folded;
      for (const key of ['autocatch', 'autorefill', 'bestiario']) { const item = entries.get(key); if (item) dock.appendChild(item.button); }
      if (anchor !== null && !dock.classList.contains('is-folding')) pin(anchor);
      return button;
    }
    function drag(pane, handle, options = {}) {
      let active = null;
      const save = () => {
        const rect = pane.getBoundingClientRect(), position = { x: rect.left, y: rect.top };
        if (options.storageKey) { try { localStorage.setItem(options.storageKey, JSON.stringify(position)); } catch (_) {} }
        if (options.onSave) options.onSave(position);
      };
      let position = options.position;
      if (options.storageKey) { try { position = JSON.parse(localStorage.getItem(options.storageKey)); } catch (_) {} }
      if (position && Number.isFinite(position.x) && Number.isFinite(position.y)) {
        pane.style.left = position.x + 'px'; pane.style.top = position.y + 'px'; pane.style.right = 'auto';
      }
      handle.style.touchAction = 'none';
      handle.addEventListener('pointerdown', e => {
        if (e.button !== 0 || e.target.closest('button, input, select, a')) return;
        const rect = pane.getBoundingClientRect(); active = { id: e.pointerId, dx: e.clientX - rect.left, dy: e.clientY - rect.top };
        handle.setPointerCapture(e.pointerId); e.preventDefault();
      });
      handle.addEventListener('pointermove', e => { if (active && active.id === e.pointerId) clamp(pane, e.clientX - active.dx, e.clientY - active.dy); });
      const stop = e => { if (!active || active.id !== e.pointerId) return; active = null; clamp(pane); save(); };
      handle.addEventListener('pointerup', stop); handle.addEventListener('pointercancel', stop); handle.addEventListener('lostpointercapture', stop);
    }
    window.addEventListener('resize', () => { for (const { pane } of entries.values()) clamp(pane); if (anchor !== null) placeDock(dock.getBoundingClientRect().left,anchor); });
    window.__kjdMoonDockV2 = { register, drag, clamp, sync };
    return window.__kjdMoonDockV2;
  }
  function moonPanelTheme() {
    if (document.getElementById('kjd-moon-panel-theme')) return;
    const css = document.createElement('style'); css.id = 'kjd-moon-panel-theme';
    css.textContent = `
      .moon-panel{position:fixed;top:145px;right:28px;z-index:99000;width:292px;box-sizing:border-box;overflow:hidden;background:linear-gradient(145deg,#182238,#101724 55%,#0b111e);border:1px solid #816e43;border-radius:10px;color:#e8edf6;font:12px/1.35 system-ui,"Segoe UI",sans-serif;box-shadow:0 2px 0 #3a3223 inset,0 12px 38px #000b}
      .moon-panel *{box-sizing:border-box}.moon-panel button{font:inherit;font-weight:750;cursor:pointer}.moon-panel .moon-head{display:flex;align-items:center;gap:8px;padding:8px 10px;background:linear-gradient(#303342,#222838);border-bottom:1px solid #685936;cursor:move;user-select:none;touch-action:none}.moon-panel .moon-head canvas{width:22px!important;height:22px!important;object-fit:contain;image-rendering:pixelated;flex-shrink:0}.moon-panel .moon-title{font-size:12px;font-weight:850;color:#f4e4b8;letter-spacing:.2px;flex:1;min-width:0}.moon-panel .moon-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#64748b;margin-left:5px}.moon-panel.moon-active .moon-dot{background:#4cda93;box-shadow:0 0 6px #4cda93}.moon-panel .moon-head button{background:#111827;border:1px solid #4d556b;color:#e8edf6;border-radius:5px;min-width:23px;width:23px;height:23px;padding:0;font-size:16px;flex-shrink:0}.moon-panel .moon-head button:hover{background:#263349}
      .moon-panel .moon-body{padding:11px}.moon-panel.moon-collapsed .moon-body{display:none}.moon-panel .moon-state{padding:7px 9px;border:1px solid #31445c;background:#101c2a;border-radius:7px;color:#aebdd1;display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:11px}.moon-panel.moon-active .moon-state{border-color:#326950;color:#8becbb}.moon-panel .moon-metrics{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:9px 0}.moon-panel .moon-metric{padding:9px;border:1px solid #303c50;border-radius:7px;background:#101a2b;min-width:0}.moon-panel .moon-metric small{display:block;color:#8898ae;font-size:10px}.moon-panel .moon-metric strong{display:block;color:#ffdb78;font-size:19px;line-height:1.4;font-variant-numeric:tabular-nums}.moon-panel .moon-metric .moon-value-text{font-size:12px;line-height:1.5;padding-top:4px;overflow-wrap:anywhere}
      .moon-panel .moon-line{display:flex;justify-content:space-between;align-items:center;gap:7px;padding:7px 1px;border-top:1px solid #293346;color:#d2deed}.moon-panel input[type=number]{padding:5px;border:1px solid #485b77;border-radius:5px;color:#f7e9c8;background:#0d1727;outline:none;font:inherit}.moon-panel input[type=number]:focus{border-color:#d2ae5a;box-shadow:0 0 0 1px #d2ae5a55}.moon-panel .moon-line input[type=number]{width:84px;min-width:0}.moon-panel input[type=checkbox]{accent-color:#d2ae5a;width:16px;height:16px;flex-shrink:0}.moon-panel .moon-go,.moon-panel .moon-stop{width:100%;margin-top:9px;color:#eafff1;border:1px solid #59ad7c;border-radius:7px;padding:10px 8px;background:linear-gradient(#3a785b,#20593c)}.moon-panel .moon-go.active,.moon-panel .moon-stop{background:linear-gradient(#7a4549,#5b282f);border-color:#b76369;color:#ffe1e1}.moon-panel .moon-go:hover{filter:brightness(1.1)}.moon-panel button:disabled{opacity:.5;cursor:default}.moon-panel .moon-foot{font-size:10px;line-height:1.4;margin-top:8px;color:#8190a5;text-align:center}.moon-panel .moon-note{font-size:11px;line-height:1.5;margin:9px 0;color:#aebdd1}.moon-panel .moon-section{color:#f4e4b8;font-size:10px;font-weight:750;letter-spacing:.08em;margin:12px 0 5px}.moon-panel .moon-detail{white-space:pre-wrap;overflow-wrap:anywhere;margin-top:9px;padding:8px 9px;border:1px solid #31445c;border-radius:7px;background:#101c2a;color:#aebdd1;font-size:11px}
      .moon-panel,.moon-panel *{scrollbar-width:thin;scrollbar-color:#485b77 #101724}.moon-panel::-webkit-scrollbar,.moon-panel ::-webkit-scrollbar{width:6px;height:6px}.moon-panel::-webkit-scrollbar-thumb,.moon-panel ::-webkit-scrollbar-thumb{background:#485b77;border-radius:6px}.moon-panel::-webkit-scrollbar-track,.moon-panel ::-webkit-scrollbar-track{background:#101724}
      @media(max-width:500px){.moon-panel{top:85px;right:8px;width:270px}}
    `;
    (document.head || document.documentElement).appendChild(css);
  }
  function addMoonDockButton(id, label, image, pane) { return moonDock().register(id, label, image, pane); }
  // END SHARED MOON DOCK


// BEGIN AUTOPOKELOG CORE
const PL_TIERS=['C','B','A','S','SR','SSR','UR','LR','PRISMA'];
const plKey=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const plAoE=s=>typeof s?.active?.tmArea==='string'&&s.active.tmArea.trim().length>0;
const plZone=s=>s?.inst?.zona??s?.zone?.index;
function plProgress(d){
  if(d?.progOculto)throw Error('Progresso da Pokédex temporariamente oculto. Tente novamente depois.');
  if(!Number.isSafeInteger(d?.kills)||d.kills<0||!Number.isSafeInteger(d?.killGoal)||d.killGoal<=0)throw Error('Meta ou contador da Pokédex indisponível.');
  return {kills:d.kills,goal:d.killGoal,done:d.bonusUnlocked===true||d.kills>=d.killGoal};
}
function plPlan(dex,zones,allowed,level,options){
  if(!Array.isArray(dex)||!Array.isArray(zones)||!(allowed instanceof Set))throw Error('Catálogo de espécies ou hunts inválido.');
  const floor=PL_TIERS.indexOf(options.tier);if(floor<0||!Number.isSafeInteger(options.level)||options.level<1)throw Error('Filtro de tier ou nível inválido.');
  const unlocked=new Set([...allowed].map(plKey)),species=new Map(dex.map(p=>[plKey(p.key),p])),best=new Map();
  for(const z of zones){const key=plKey(z.b||z.esp),p=species.get(key),tier=String(p?.tier||z.tier||'').toUpperCase(),lv=Number(z.lv);
    if(!p||p.done===true||!unlocked.has(key)||PL_TIERS.indexOf(tier)<floor||!Number.isInteger(z.i)||!Number.isFinite(lv)||lv<options.level||lv>level)continue;
    const row={key,name:p.name||z.esp,index:z.i,hunt:z.n,level:lv,tier,dex:Number(p.dex)||0};
    const old=best.get(key);if(!old||lv<old.level||lv===old.level&&z.i<old.index)best.set(key,row);
  }
  return [...best.values()].sort((a,b)=>a.dex-b.dex||a.key.localeCompare(b.key));
}
class PokelogRunner{
  constructor(io){this.io=io;this.generation=0;this.running=false;this.busy=false;this.rows=[];this.target=null;this.message='Pronto para consultar a Pokédex.';this.nextAt=0;}
  current(id){if(id!==this.generation||!this.running||this.account!==this.io.account())throw Error('Execução cancelada ou conta alterada.');}
  stop(message='Rota pausada. O progresso permanece na Pokédex.'){this.generation++;this.running=false;this.target=null;this.message=message;this.io.changed();}
  async start(options){if(this.busy||this.running)return;this.busy=true;this.account=this.io.account();this.running=true;const id=++this.generation;this.options={...options};this.rows=[];this.target=null;this.nextAt=0;
    try{this.io.safety();const s=this.io.state();this.origin=Number.isInteger(plZone(s))&&plZone(s)>=0?{index:plZone(s)}:null;
      const [d,h,u]=await Promise.all([this.io.read('/api/dex'),this.io.read('/api/hunts'),this.io.allowed()]);this.current(id);
      this.queue=plPlan(d.dex,h.zonas,u,Number(this.io.state().player.level),this.options);this.cursor=0;this.message=this.queue.length+' espécies pendentes e liberadas. Preparando a primeira…';
    }catch(e){if(id===this.generation)this.stop(e.message);}finally{this.busy=false;this.io.changed();}
  }
  async move(zone,id){const s=this.io.state(),furiosa=plAoE(s);
    if(plZone(s)!==zone.index||(s.inst?.furiosa===true)!==furiosa){this.io.safety();this.current(id);await this.io.action('selectZone',{index:zone.index,furiosa,confirmo:false,naoPerguntar:false});this.current(id);}
    const after=this.io.state();if(plZone(after)!==zone.index||(after.inst?.furiosa===true)!==furiosa)throw Error('O jogo não confirmou a chegada à hunt e ao modo solicitado.');
  }
  async tick(){if(!this.running||this.busy||this.io.now()<this.nextAt)return;this.busy=true;const id=this.generation;
    try{this.current(id);if(this.io.yielding()){this.message='Aguardando a busca de insumos da Oficina terminar…';this.target=null;this.nextAt=this.io.now()+5000;return;}
      this.io.safety();let s=this.io.state();if(this.io.now()-this.io.lastState()>45000){await this.io.refresh();this.current(id);s=this.io.state();}
      if(this.cursor>=this.queue.length){if(this.options.returnHome&&this.origin){this.message='Pokelogs concluídos. Retornando à hunt inicial…';this.io.changed();await this.move(this.origin,id);}this.current(id);this.stop('Concluído: '+this.rows.filter(r=>r.result==='concluido').length+' Pokelogs confirmados. '+(this.options.returnHome&&this.origin?'Retorno à hunt inicial confirmado.':'Rota encerrada.'));return;}
      const zone=this.queue[this.cursor];
      if(this.target&&(plZone(s)!==zone.index))throw Error('Hunt alterada fora do AutoPokelog. Rota pausada.');
      const d=await this.io.read('/api/dexmon?key='+encodeURIComponent(zone.key));this.current(id);
      if(plKey(d.key)!==zone.key)throw Error('A ficha recebida não corresponde à espécie alvo.');const p=plProgress(d);
      if(p.done){this.rows.push({...zone,...p,at:this.io.now(),result:'concluido'});this.target=null;this.cursor++;this.message=zone.name+': Pokelog confirmado! +25% XP nesta espécie.';this.nextAt=this.io.now()+2000;return;}
      if(!this.target){await this.move(zone,id);this.current(id);this.target={...zone,...p,lastKills:p.kills,lastProgress:this.io.now()};}
      else{if(p.kills>this.target.lastKills){this.target.lastKills=p.kills;this.target.lastProgress=this.io.now();}else if(p.kills<this.target.lastKills)throw Error('O contador da Pokédex diminuiu. Consulte novamente antes de retomar.');
        if(this.io.now()-this.target.lastProgress>180000)throw Error('Sem progresso confirmado na Pokédex há 3 minutos. Confira a caça ou tente mais tarde.');
        await this.move(zone,id);this.current(id);Object.assign(this.target,p);}
      this.message=zone.name+' · '+p.kills.toLocaleString('pt-BR')+' / '+p.goal.toLocaleString('pt-BR')+' abates\nFaltam '+Math.max(0,p.goal-p.kills).toLocaleString('pt-BR')+' · '+(plAoE(this.io.state())?'Furiosa':'Padrão')+' · '+(this.cursor+1)+'/'+this.queue.length+' espécies';this.nextAt=this.io.now()+15000;
    }catch(e){if(id===this.generation)this.stop(e.message);}finally{this.busy=false;this.io.changed();}
  }
}
// END AUTOPOKELOG CORE

const PL_BASE='rebosteio-autopokelog-v1';
const plState=()=>{try{return typeof K==='object'&&K?.player?K:window.IPM_ESTADO?.()}catch(_){return window.IPM_ESTADO?.()}};
const plToken=()=>{try{return typeof q==='string'?q:''}catch(_){return ''}};
const plAccount=()=>String(plState()?.player?.id||plState()?.player?.name||'');
const plLoad=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch(_){return fallback}};
const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
let plOwner='',plSettings={tier:'C',level:1,returnHome:true},plHistory=[],plHistoryOpen=true,plLastState=Date.now(),plRendered='';
moonPanelTheme();const plPanel=el('section');plPanel.id='rebosteio-autopokelog';plPanel.className='moon-panel';
plPanel.innerHTML=`<div class="moon-head"><span class="moon-title">AutoPokelog<span class="moon-dot"></span></span><button data-history title="Progresso lateral">☷</button><button data-min title="Minimizar">−</button><button data-close title="Fechar">×</button></div><div class="moon-body"><div class="moon-state"><span>Pokédex · meta por espécie</span><span>REBOSTEIO</span></div><label class="moon-line">Tier mínimo<select data-tier>${PL_TIERS.map(t=>'<option>'+t+'</option>').join('')}</select></label><label class="moon-line">Level mínimo da hunt<input data-level type="number" min="1" max="100000" value="1"></label><label class="moon-line">Voltar à hunt inicial ao concluir<input data-return type="checkbox" checked></label><div class="moon-note">Completa a meta real da Pokédex. Aproveita abates anteriores e pula Pokelogs concluídos. +25% de XP somente na espécie concluída.</div><button class="moon-go" data-preview>Consultar espécies pendentes</button><div class="moon-note" data-summary></div><button class="moon-go" data-start>Iniciar AutoPokelog</button><button class="moon-stop" data-stop>Pausar</button><div class="moon-detail" data-status role="status"></div><div class="moon-foot">Com TM AoE no Pokémon ativo: Furiosa. A rota não exige captura. Progresso é confirmado na Pokédex a cada 15 segundos.</div></div>`;
document.body.append(plPanel);const pl$=key=>plPanel.querySelector('[data-'+key+']');
const plSide=el('section');plSide.id='rebosteio-pokelog-history';plSide.className='moon-panel';plSide.dataset.kjdPanel='pokelog-history';plSide.innerHTML='<div class="moon-head"><span class="moon-title">Progresso do Pokelog</span><button data-close-side title="Fechar">×</button></div><div class="moon-note" style="padding:0 12px">Conclusões confirmadas por conta. O progresso oficial fica na Pokédex.</div><div data-list></div>';plSide.hidden=true;document.body.append(plSide);
const plCss=el('style');plCss.textContent='#rebosteio-autopokelog{width:335px}#rebosteio-autopokelog select{padding:5px;border:1px solid #485b77;background:#0d1727;color:#f6e8c5;border-radius:5px}#rebosteio-pokelog-history{width:320px;max-height:min(580px,calc(100vh - 16px));z-index:2147483647}#rebosteio-pokelog-history[hidden]{display:none!important}#rebosteio-pokelog-history [data-list]{overflow:auto;max-height:440px;padding:0 12px 12px}.pl-row{padding:10px 0;border-bottom:1px solid #31445c}.pl-row strong{color:#9be4ff}.pl-row small{display:block;margin-top:5px;color:#a8bacf}';document.head.append(plCss);
const plIcon=el('canvas');plIcon.width=plIcon.height=32;const plCtx=plIcon.getContext('2d');if(plCtx){plCtx.fillStyle='#e75159';plCtx.fillRect(5,3,22,27);plCtx.fillStyle='#f5e9cd';plCtx.fillRect(8,8,16,18);plCtx.fillStyle='#276994';plCtx.fillRect(11,11,10,6);plCtx.fillStyle='#4cae74';plCtx.fillRect(12,20,8,3);}
addMoonDockButton('counters','AutoPokelog — completar a Pokédex',plIcon,plPanel);moonDock().drag(plPanel,plPanel.querySelector('.moon-head'),{storageKey:PL_BASE+':position'});
function plSave(){if(plOwner)localStorage.setItem(PL_BASE+':'+plOwner,JSON.stringify({settings:plSettings,history:plHistory.slice(-1000),historyOpen:plHistoryOpen}));}
function plSidePosition(){const open=plHistoryOpen&&!plPanel.hidden;plSide.hidden=!open;pl$('history').setAttribute('aria-expanded',String(open));if(!open)return;const r=plPanel.getBoundingClientRect(),w=Math.min(320,innerWidth-16);plSide.style.width=w+'px';plSide.style.left=Math.max(8,Math.min(r.right+w+8<=innerWidth?r.right+8:r.left-w-8,innerWidth-w-8))+'px';plSide.style.top=Math.max(8,Math.min(r.top,innerHeight-Math.min(580,innerHeight-16)-8))+'px';plSide.style.right='auto';}
function plDraw(){const list=plSide.querySelector('[data-list]'),rows=[...runner.rows,...plHistory];const unique=[...new Map(rows.map(r=>[r.key+'|'+r.at,r])).values()].sort((a,b)=>b.at-a.at);const signature=JSON.stringify([runner.target,unique,runner.queue?.slice(runner.cursor).map(z=>z.key)]);if(signature===plRendered)return;plRendered=signature;const top=list.scrollTop;list.replaceChildren();if(runner.target){const t=runner.target,n=el('div');n.className='pl-row';n.append(el('strong','Caçando: '+t.name),el('small',t.kills+' / '+t.goal+' abates · faltam '+Math.max(0,t.goal-t.kills)));list.append(n);}for(const r of unique){const n=el('div');n.className='pl-row';n.append(el('strong','✓ '+r.name+' · '+r.tier),el('small',r.kills+' / '+r.goal+' abates · +25% XP na espécie'),el('small',new Date(r.at).toLocaleString('pt-BR')));list.append(n);}if(!list.children.length)list.append(el('p','Nenhuma conclusão registrada por este script.'));list.scrollTop=top;}
function plBind(){const next=plAccount();if(next===plOwner)return !!next;runner.stop('Conta alterada. Consulte a Pokédex antes de iniciar.');plOwner=next;const s=plLoad(PL_BASE+':'+next,{});plSettings={tier:'C',level:1,returnHome:true,...s.settings};plHistory=Array.isArray(s.history)?s.history:[];plHistoryOpen=s.historyOpen!==false;runner.rows=[];runner.queue=[];runner.cursor=0;pl$('tier').value=plSettings.tier;pl$('level').value=plSettings.level;pl$('return').checked=plSettings.returnHome;pl$('summary').textContent='';plRendered='';return !!next;}
function plRender(){pl$('status').textContent=runner.message;for(const k of ['start','preview','tier','level','return'])pl$(k).disabled=runner.running||runner.busy||!plOwner;pl$('stop').disabled=!runner.running;plPanel.classList.toggle('moon-active',runner.running);plSidePosition();plDraw();}
function plSafety(){const s=plState();if(!s?.player||!s.active||s.fainted||!(s.active.hp>0))throw Error('Pokémon indisponível. Aguarde a recuperação e retome a rota.');if(!s.auto?.hunt)throw Error('Ative a caça no Auto-Helper.');for(const id of ['kjd-rota-shiny','kjd-rota-evolutiva','rebosteio-rota-quests','ipm-rota-best'])if(document.getElementById(id)?.classList.contains('moon-active'))throw Error('Pause as outras rotas antes de iniciar o AutoPokelog.');if(window.RANQUEADA?.estado?.()?.fase&&window.RANQUEADA.estado().fase!=='livre')throw Error('Saia da fila/partida antes de iniciar a rota.');}
async function plRead(route){if(!/^\/api\/(dex|hunts|state|dexmon\?key=[^&]+)$/.test(route))throw Error('Consulta fora do escopo do Pokelog.');const token=plToken();if(!token)throw Error('Sessão do jogo indisponível.');const response=await fetch(route+(route.includes('?')?'&':'?')+'token='+encodeURIComponent(token),{method:'GET',credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(15000)});const data=await response.json();if(!response.ok||data?.err)throw Error(data?.err||'Falha ao consultar a Pokédex.');return data;}
const runner=new PokelogRunner({state:plState,account:plAccount,now:()=>Date.now(),lastState:()=>plLastState,read:plRead,allowed:async()=>{if(typeof window.IPM_HUNTS?.liberadas!=='function')throw Error('Interface de hunts indisponível.');return window.IPM_HUNTS.liberadas();},safety:plSafety,yielding:()=>!!window.__ipmProfessionGatherLease,refresh:async()=>{const who=plAccount(),id=runner.generation;const d=await plRead('/api/state');if(who!==plAccount()||id!==runner.generation)return;if(d.state&&typeof handleStateUpdate==='function')handleStateUpdate(d.state);plLastState=Date.now();},action:async(action,args)=>{const who=plAccount(),id=runner.generation;const response=await fetch('/api/action',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(15000),body:JSON.stringify({token:plToken(),action,...args})});const d=await response.json();if(!response.ok||d.err||d.precisaConfirmar)throw Error(d.err||'Viagem não confirmada pelo jogo.');if(who!==plAccount()||id!==runner.generation)return;if(d.state&&typeof handleStateUpdate==='function')handleStateUpdate(d.state);},changed:()=>{if(plOwner&&plAccount()===plOwner&&runner?.rows.length){plHistory=[...new Map([...plHistory,...runner.rows].map(r=>[r.key+'|'+r.at,r])).values()];plSave();}plRender();}});
function plOptions(){const o={tier:pl$('tier').value,level:Number(pl$('level').value),returnHome:pl$('return').checked};plPlan([],[],new Set(),1,o);plSettings=o;plSave();return o;}
pl$('preview').onclick=async()=>{if(runner.running||runner.busy)return;plBind();const account=plOwner,id=runner.generation;runner.busy=true;plRender();try{const o=plOptions(),[d,h,u]=await Promise.all([plRead('/api/dex'),plRead('/api/hunts'),window.IPM_HUNTS?.liberadas()]);if(account!==plAccount()||id!==runner.generation)return;const q=plPlan(d.dex,h.zonas,u,Number(plState()?.player?.level),o);pl$('summary').textContent=q.length+' espécies pendentes com hunt liberada. Ordem: Pokédex.\n'+q.slice(0,12).map(z=>z.name).join(' · ')+(q.length>12?'…':'');runner.message='Consulta concluída. A meta exata é lida na ficha de cada espécie.';}catch(e){runner.message=e.message;}finally{runner.busy=false;plRender();}};
pl$('start').onclick=async()=>{if(runner.running||runner.busy)return;plBind();try{await runner.start(plOptions());await runner.tick();}catch(e){runner.stop(e.message);}plRender();};
pl$('stop').onclick=()=>runner.stop();pl$('history').onclick=()=>{plHistoryOpen=!plHistoryOpen;plSave();plSidePosition();};plSide.querySelector('[data-close-side]').onclick=()=>{plHistoryOpen=false;plSave();plSidePosition();};pl$('close').onclick=()=>{plPanel.hidden=true;plSidePosition();moonDock().sync();};pl$('min').onclick=()=>{plPanel.classList.toggle('moon-collapsed');pl$('min').textContent=plPanel.classList.contains('moon-collapsed')?'+':'−';};
new MutationObserver(plSidePosition).observe(plPanel,{attributes:true,attributeFilter:['style','hidden']});window.addEventListener('resize',plSidePosition);window.IPM_ON_STATE?.(()=>{plLastState=Date.now();plBind();void runner.tick();});setInterval(()=>{plBind();plRender();void runner.tick();},2000);plBind();plRender();

})();

