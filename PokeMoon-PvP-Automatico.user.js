// ==UserScript==
// @name         Poke Moon - PvP Automático
// @namespace    local.pokemoon.pvp
// @version      0.2.0
// @description  Suprema, Raiz ou uma partida por vez em cada fila, com time do Ginásio ou da Gaveta por conta.
// @match        https://idlepokemoon.com.br/play*
// @run-at       document-idle
// @grant        none
// @sandbox      raw
// @idlemoon-ranked queue-v1
// ==/UserScript==

(()=>{'use strict';if(window.__idleMoonPvpAuto)return;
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
'use strict';
  const pvpNames = {suprema:'Suprema', raiz:'Raiz'};
  function pvpQueues(mode) {
    if (mode === 'alternar') return ['suprema','raiz'];
    if (mode === 'suprema' || mode === 'raiz') return [mode];
    throw Error('Escolha uma fila válida.');
  }
  function pvpWhich(s) {
    if (s.ownsQueue) return s.currentQueue;
    return s.mode === 'alternar' ? (s.nextQueue === 'raiz' ? 'raiz' : 'suprema') : s.mode;
  }
  function pvpForeign(v,s) {
    const qual = v.fase === 'fila' ? v.fila?.qual : v.fase === 'fim' ? v.fim?.qual : v.partida?.qual;
    return v.partida?.modo === 'duelo' || v.fim?.modo === 'duelo' ||
      (v.fase !== 'livre' && (!s.ownsQueue || (qual && qual !== s.currentQueue))) ||
      (s.matchId && v.partida?.id != null && v.fase !== 'fila' && String(v.partida.id) !== s.matchId);
  }
  function pvpCheckFree(v, queues) {
    if (v.fase !== 'livre' || !Number.isFinite(Number(v.agora))) throw Error('Resolva a fila, partida ou resultado pendente pelo Ginásio.');
    if (v.fechada) throw Error('Temporada fechada. Aguarde a abertura da ranqueada.');
    if (v.req && v.req.ok !== true) throw Error('Requisito da ranqueada não atendido.');
    if (!v.filas?.ativas || queues.some(k => !v.filas[k])) throw Error('Fila indisponível. Confira a temporada no Ginásio.');
  }
  function pvpTeam(k) {
    const menu = window.GINASIO_MENU;
    const t = k === 'raiz' ? menu?.timeInfoRaiz?.() : menu?.timeInfo?.();
    const quota = k === 'raiz' ? menu?.cotaRaiz?.() : menu?.cota?.('suprema');
    const error = msg => { throw Error(pvpNames[k] + ' · ' + msg); };
    if (!Array.isArray(t?.nomes) || !t.nomes.length || t.nomes.length > 6 ||
        t.nomes.some(n => typeof n !== 'string' || !n.trim())) error('Monte o time no Ginásio ou escolha uma vaga da Gaveta.');
    if (quota?.ok !== true) error(quota?.msg || 'Revise a cota no Ginásio.');
    if (k === 'raiz' && (!Array.isArray(t.ids) || t.ids.length !== t.nomes.length)) {
      error('Confira as capturas no editor da Raiz.');
    }
    if (k === 'raiz' && t.nomes.some(n => /^(\*|mega |primal |shiny )/i.test(n.trim()))) {
      error('Escolha Pokémon capturados por você, sem Mega, Primal ou Shiny.');
    }
    return JSON.parse(JSON.stringify({ids:t.ids, nomes:t.nomes, golpes:t.golpes||{}, habs:t.habs||{}, cota:{ok:true}}));
  }
  function pvpTeamSig(t) {
    return JSON.stringify(t && [t.ids,t.nomes,t.golpes,t.habs]);
  }
  function pvpValidateSlot(slot,k) {
    const pokes = slot?.pokes;
    if (!Array.isArray(pokes) || !pokes.length || pokes.length>6 || slot.fora ||
        pokes.some(p => !p?.nome || p.fora)) throw Error(pvpNames[k]+' · Vaga vazia ou Pokémon fora da conta. Atualize a Gaveta.');
    if (k === 'raiz' && pokes.some(p => p.sh || p.shiny || p.mega || /^(\*|mega |primal |shiny )/i.test(p.nome.trim()))) {
      throw Error('Raiz · Escolha uma vaga sem Mega, Primal ou Shiny.');
    }
  }
  const pvpSlotSig = slot => JSON.stringify([slot.nm,slot.pokes.map(p => [p.id,p.nome,!!(p.sh||p.shiny)])]);
  function pvpVerifyLoad(slot,t,k) {
    const plain = n => n.replace(/^\*\s*|^shiny\s+/i,'').trim().toLowerCase();
    const same = slot.pokes.length === t.nomes.length && slot.pokes.every((p,i) =>
      p.id != null && t.ids?.[i] != null ? String(p.id) === String(t.ids[i]) :
      plain(p.nome) === plain(t.nomes[i]) && !!(p.sh||p.shiny||/^\*|^shiny /i.test(p.nome)) === t.nomes[i].startsWith('*'));
    if (!same) throw Error(pvpNames[k]+' · O time carregado difere da Gaveta. Confira o Ginásio.');
  }
  async function pvpDrawer(ticket, load) {
    const token = pvpToken();
    if (!token || !pvpBind() || ticket !== pvpEpoch) throw Error('Confira o personagem conectado.');
    const opts = {cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(8000)};
    const url = load ? '/api/equipe/gaveta' : '/api/equipe/lugares?token='+encodeURIComponent(token);
    if (load) {
      opts.method = 'POST';
      opts.headers = {'Content-Type':'application/json'};
      opts.body = JSON.stringify({token,acao:'carregar',vaga:load.slot,lugar:load.key==='raiz'?'raiz':'pvp'});
    }
    const res = await fetch(url,opts);
    const data = await res.json();
    if (!pvpBind() || ticket !== pvpEpoch) throw Error('Personagem alterado.');
    if (!res.ok || data.err) throw Error(data.err || 'Gaveta indisponível.');
    if (load && (!data.equipe || data.cortados?.length)) throw Error(pvpNames[load.key]+' · Carga incompleta. Confira o time no Ginásio.');
    if (!load && !Array.isArray(data.gaveta)) throw Error('Não foi possível ler a Gaveta.');
    return data.gaveta;
  }
  function pvpGuard(ticket) {
    if (!pvpBind() || pvpEpoch !== ticket || !pvpStarting || !pvpHubReady()) throw Error('Preparação interrompida.');
  }
  async function pvpPrepare(keys,ticket) {
    const menu = window.GINASIO_MENU;
    if (!menu?.recarrega) throw Error('Atualize o Ginásio e tente novamente.');
    const loads = keys.filter(k => pvpState.slots[k]).map(key => ({key,slot:Number(pvpState.slots[key])-1}));
    if (loads.length) {
      const drawer = await pvpDrawer(ticket);
      pvpGuard(ticket);
      for (const {key,slot} of loads) {
        if (![0,1,2].includes(slot)) throw Error('Vaga inválida.');
        pvpValidateSlot(drawer[slot],key);
        if (pvpSlotSig(drawer[slot]) !== pvpState.slotSigs[key]) throw Error('A Gaveta mudou. Atualize e selecione de novo o time da '+pvpNames[key]+'.');
      }
      // Confira as duas escolhas antes da primeira alteração no Ginásio.
      for (const k of keys) if (!pvpState.slots[k]) pvpTeam(k);
      for (const item of loads) {
        pvpGuard(ticket);
        pvpCheckFree(await pvpRequest(null,null,ticket),keys);
        pvpGuard(ticket);
        await pvpDrawer(ticket,item);
        pvpGuard(ticket);
        await menu.recarrega();
        pvpGuard(ticket);
        pvpVerifyLoad(drawer[item.slot],pvpTeam(item.key),item.key);
      }
    }
    const teams = {};
    for (const k of keys) teams[k] = pvpTeam(k);
    return teams;
  }
function pvpPlan(v,c={}){
 const p=v?.partida,side=p?.lado,owned=c.ownsQueue && (!c.matchId || String(c.matchId)===String(p?.id));
 if(!Number.isFinite(Number(v?.agora)))return {wait:'Aguardando horário do servidor.'};
 if(pvpForeign(v,c))return {foreign:true,wait:'Fila ou confronto fora da sessão. Confira o Ginásio.'};
 if(['aceitar','prep','jogando'].includes(v.fase)){
  if(!owned || p?.id==null || ![0,1].includes(side))return {wait:'Partida manual ou diferente da fila autorizada.',foreign:true};
  if(v.fase==='jogando')return {arena:true,wait:'Partida em andamento no cliente oficial.'};
  const flags=v.fase==='aceitar'?p.aceitos:p.confirmados;
  if(!Array.isArray(flags))return {wait:'Confirmações ainda não reconhecidas.'};
  if(flags[side])return {arena:v.fase==='prep',wait:v.fase==='aceitar'?'Aceite confirmado; aguardando oponente.':'Time confirmado; aguardando a luta.'};
  if(!Number.isFinite(Number(p.ate)) || Number(p.ate)<=Number(v.agora))return {wait:'Prazo vencido; relendo o estado do servidor.'};
  if(v.fase==='aceitar')return {op:'aceitar',body:{},key:p.id+':aceitar',wait:'Aceitando partida…'};
  const team=p.eu?.time;
  if(!Array.isArray(team)||!team.length||team.length>6||team.some(x=>typeof x!=='string'||!x))return {wait:'Time da partida não reconhecido.'};
  return {op:'confirmar',body:{ordem:team.slice(),perm:team.map((_,i)=>i)},key:p.id+':confirmar',arena:true,wait:'Confirmando a ordem original do time…'};
 }
 if(v.fase==='fila')return {wait:'Na fila; aguardando partida.'};
 if(v.fase==='fim' && !v.fim)return {wait:'Aguardando o resultado oficial.'};
 if(v.fase==='fim')return c.ownsQueue?{op:'sair',body:{},key:'fim:'+c.matchId,wait:'Registrando resultado e continuando…'}:{wait:'Resultado de partida manual.'};
 if(v.fase!=='livre')return {wait:'Estado da ranqueada não reconhecido.'};
 if(!c.enabled||c.stopping)return {done:true,wait:'Desligada. Nenhuma nova fila será iniciada.'};
 if(c.maxMatches>0 && c.stats.matches>=c.maxMatches || c.maxLosses>0 && c.stats.losses>=c.maxLosses)return {done:true,wait:'Limite da sessão atingido. Nenhuma nova fila será iniciada.'};
 try { pvpCheckFree(v,[c.queue]); } catch(e) { return {halt:true,wait:e.message}; }
 if (!c.team?.cota?.ok) return {halt:true,wait:'Confira o time da '+pvpNames[c.queue]+'.'};
 // Na Raiz o jogo usa exclusivamente o time salvo para essa fila.
 const body={fila:c.queue};
 if(c.queue==='suprema') Object.assign(body,{time:c.team.nomes.slice(),golpes:c.team.golpes,habs:c.team.habs});
 return {op:'entrar',body,wait:'Iniciando busca…'};
}

  const PVP_KEY='pokemoon-pvp-auto-v1:';
  let pvpOwner='',pvpBusy=false,pvpStarting=false,pvpHubAt=0,pvpLastRead=0,pvpNext=0,pvpView=null,pvpNativeAt=0,pvpEpoch=0,pvpPhase='livre',pvpSignature='',pvpState=null;
  const pvpGame=()=>{try{return typeof K==='object'&&K?.player?K:null;}catch(_){return null;}};
  const pvpToken=()=>{try{return typeof q==='string'&&q?q:localStorage.getItem('pmi_token');}catch(_){return null;}};
  const pvpEmpty=()=>({enabled:false,stopping:false,ownsQueue:false,matchId:null,mode:'suprema',teams:{},slots:{suprema:'',raiz:''},slotSigs:{},currentQueue:null,nextQueue:'suprema',session:'',maxMatches:0,maxLosses:0,stats:{matches:0,wins:0,losses:0,pdl:0},history:[],seen:[],logs:[]});
  function pvpSave(){if(pvpOwner&&pvpState)try{localStorage.setItem(PVP_KEY+pvpOwner,JSON.stringify(pvpState));}catch(_){}}
  function pvpBind(){const p=pvpGame()?.player,id=p&&String(p.id||p.name||p.nome||'');if(!id)return false;if(id===pvpOwner)return true;pvpOwner=id;pvpDrawerData=null;pvpStarting=false;pvpEpoch++;pvpLastRead=0;pvpNext=0;pvpView=null;pvpPhase='livre';let saved={};try{saved=JSON.parse(localStorage.getItem(PVP_KEY+id)||'{}')||{};}catch(_){}pvpState={...pvpEmpty(),...saved};pvpState.stats={matches:0,wins:0,losses:0,pdl:0,...saved.stats};for(const k of ['history','seen','logs'])if(!Array.isArray(pvpState[k]))pvpState[k]=[];
    if (!['suprema','raiz','alternar'].includes(pvpState.mode)) pvpState.mode='suprema';
    if (!saved.teams) {
      // A sessão antiga só conhece a Suprema. Conclua uma fila assumida e aguarde novo início.
      pvpState.enabled=false;
      pvpState.stopping=!!saved.ownsQueue;
      pvpState.currentQueue=saved.ownsQueue?'suprema':null;
      if (saved.team) pvpState.teams.suprema=saved.team;
      delete pvpState.team;
    }
    pvpOptions(null);
    return true;
  }
  const pvpActive=()=>!!(pvpStarting||pvpState?.enabled||pvpState?.ownsQueue||pvpState?.stopping);
  function pvpLog(message){if(!pvpState||!message||pvpState.logs.at(-1)?.message===message)return;pvpState.logs.push({at:Date.now(),message});pvpState.logs=pvpState.logs.slice(-30);pvpSave();pvpRender();}
  function pvpHubReady(){return Date.now()-pvpHubAt<3500;}
  const pvpPanel=document.createElement('section');pvpPanel.id='pokemoon-pvp-auto';pvpPanel.className='moon-panel';moonPanelTheme();
  pvpPanel.innerHTML=`<div class="moon-head" data-handle><span data-icon></span><span class="moon-title">PvP Automático<span class="moon-dot"></span></span><button data-close title="Fechar painel">×</button></div><div class="moon-body"><div class="moon-state"><span data-mode>Desligado</span><span data-phase>Conectando…</span></div>
    <label class="moon-line">Fila<select data-queue><option value="suprema">Suprema</option><option value="raiz">Raiz</option><option value="alternar">Alternar as duas</option></select></label>
    <label class="moon-line">Suprema<select data-suprema></select></label>
    <label class="moon-line">Raiz<select data-raiz></select></label>
    <button class="pvp-secondary" data-drawer>Atualizar Gaveta</button>
    <div class="moon-note" data-info></div>
    <div class="moon-detail" data-team hidden></div>
    <label class="moon-line">Partidas na sessão · 0 sem limite<input data-matches type="number" min="0" max="1000" value="0"></label><label class="moon-line">Derrotas na sessão · 0 sem limite<input data-losses type="number" min="0" max="1000" value="0"></label><button class="moon-go" data-start>Iniciar fila automática</button><button class="moon-stop" data-stop>Parar após a partida</button><button class="pvp-secondary" data-gym>Abrir Ginásio / Ranqueada</button><div class="moon-detail" data-ranked-summary hidden></div><div class="moon-detail" data-stats>0 partidas · 0V / 0D · 0 PdL</div><div class="moon-detail" role="status" data-status>A automação começa desligada por personagem.</div><details><summary>Histórico da sessão e partidas</summary><div data-history></div></details><div class="moon-foot">Confirma apenas partidas iniciadas por esta automação. Sem duelos, apostas ou desistência. Segue a fila normal, inclusive BOT.<br>Enquanto ativo, o Hub mantém a conta carregada. Parar conclui a fila/partida já iniciada e impede novas buscas.<br>Conexão ou PC interrompidos ainda podem causar penalidade.</div></div>`;
  function pvpIcon(){const c=document.createElement('canvas');c.width=c.height=32;c.style.imageRendering='pixelated';const g=c.getContext('2d'),im=new Image();im.onload=()=>{if(g){g.imageSmoothingEnabled=false;g.drawImage(im,0,0,32,32);}};im.src="data:image/png;base64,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";return c;}
  pvpPanel.querySelector('[data-icon]').replaceWith(pvpIcon());document.body.appendChild(pvpPanel);addMoonDockButton('pvp',"PvP Automático",pvpIcon(),pvpPanel);moonDock().drag(pvpPanel,pvpPanel.querySelector('[data-handle]'),{storageKey:'pokemoon-pvp-auto-position-v1'});const pvpEl=k=>pvpPanel.querySelector('[data-'+k+']');pvpEl('close').onclick=()=>{pvpPanel.hidden=true;moonDock().sync();};
  const pvpCss=document.createElement('style');pvpCss.textContent='#pokemoon-pvp-auto{width:370px}#pokemoon-pvp-auto [hidden]{display:none!important}#pokemoon-pvp-auto select{width:63%;min-width:0;background:#101c2a;color:#f7e9c8;border:1px solid #485b77;border-radius:5px;padding:5px}#pokemoon-pvp-auto select:disabled{opacity:.72}#pokemoon-pvp-auto input{width:64px;background:#101c2a;color:#f7e9c8;border:1px solid #485b77;border-radius:5px;padding:4px}#pokemoon-pvp-auto .pvp-secondary{width:100%;padding:7px;border:1px solid #485b77;background:#15243a;color:#e8e0cd;border-radius:6px;margin-top:7px}#pokemoon-pvp-auto [data-status]{min-height:60px;white-space:pre-wrap}#pokemoon-pvp-auto [data-history]{max-height:180px;overflow:auto;white-space:pre-wrap;font-size:10px}';document.head.appendChild(pvpCss);
  let pvpDrawerData = null, pvpLoading = false;
  function pvpOptions(slots) {
    for (const k of Object.keys(pvpNames)) {
      const select = pvpEl(k);
      select.replaceChildren(new Option('Time atual do Ginásio', ''));
      for (let i=0; i<3; i++) {
        const slot = slots?.[i];
        const selected = pvpState.slots[k] === String(i+1);
        if (!slot && !selected) continue;
        const label = slot ? (slot.nm || 'Equipe')+' · '+(slot.pokes||[]).map(p=>p?.nome||'×').join(', ') : 'Atualize a Gaveta';
        const opt = new Option('Gaveta '+(i+1)+' · '+label, String(i+1));
        opt.title = label;
        select.add(opt);
      }
      select.value = pvpState.slots[k];
    }
  }
  async function pvpList() {
    if (!pvpBind() || pvpActive() || pvpLoading) return;
    const ticket = pvpEpoch;
    pvpLoading = true;
    pvpRender();
    try {
      const slots = await pvpDrawer(ticket);
      if (ticket !== pvpEpoch) return;
      pvpDrawerData = slots;
      pvpOptions(slots);
      pvpLog('Gaveta atualizada. Selecione uma vaga para cada time que deseja carregar.');
    } catch (e) {
      if (ticket === pvpEpoch) { pvpDrawerData=null; pvpOptions(null); pvpLog(e.message); }
    } finally {
      pvpLoading = false;
      pvpRender();
    }
  }
  pvpEl('drawer').onclick = pvpList;
  pvpEl('queue').onchange = () => {
    if (!pvpBind() || pvpActive()) return;
    pvpState.mode = pvpEl('queue').value;
    pvpState.nextQueue = pvpState.mode === 'raiz' ? 'raiz' : 'suprema';
    pvpSave();
    pvpRender();
  };
  for (const k of Object.keys(pvpNames)) {
    pvpEl(k).onchange = () => {
      if (!pvpBind() || pvpActive()) return;
      const value = pvpEl(k).value;
      const slot = value && pvpDrawerData?.[Number(value)-1];
      try {
        if (value) pvpValidateSlot(slot,k);
        pvpState.slots[k] = value;
        pvpState.slotSigs[k] = slot ? pvpSlotSig(slot) : '';
        pvpSave();
        pvpLog(slot ? pvpNames[k]+' · '+slot.pokes.map(p => p.nome).join(' → ') : pvpNames[k]+' · Time do Ginásio.');
      } catch (e) { pvpLog(e.message); }
      pvpRender();
    };
  }
  function pvpRenderQueues(active) {
    const s = pvpState, keys = pvpQueues(s.mode);
    const lock = active || pvpLoading;
    const load = keys.some(k => s.slots[k]);
    if (pvpEl('queue').value !== s.mode) pvpEl('queue').value = s.mode;
    pvpEl('queue').disabled = lock;
    pvpEl('drawer').disabled = lock;
    pvpEl('drawer').textContent = pvpLoading ? 'Lendo Gaveta…' : 'Atualizar Gaveta';
    for (const k of Object.keys(pvpNames)) {
      pvpEl(k).parentElement.hidden = !keys.includes(k);
      pvpEl(k).disabled = lock;
      if (pvpEl(k).value !== s.slots[k]) pvpEl(k).value = s.slots[k];
    }
    pvpEl('info').textContent = (s.mode === 'alternar' ? 'Suprema → Raiz, uma partida por vez. ' : '') +
      (load ? 'Ao iniciar, cada vaga escolhida substitui o time da respectiva fila no Ginásio. A troca permanece ao parar.' :
        'Cada fila usa seu próprio time salvo. Para escolher vagas, atualize a Gaveta.');
    pvpEl('start').textContent = load ? 'Carregar e iniciar' : 'Iniciar fila automática';
    pvpEl('start').disabled = lock || !pvpHubReady();
    pvpEl('team').hidden = !active;
    if (active) {
      const k = pvpWhich(s);
      pvpEl('team').textContent = pvpStarting ? 'Conferindo os times…' :
        (s.ownsQueue ? 'Atual' : 'Próxima')+' · '+pvpNames[k]+' · '+(s.teams[k]?.nomes.join(' → ')||'');
    }
  }
  function pvpQueueLabel(fila, serverNow) {
    if (!fila) return 'Na fila';
    const seconds=Number.isFinite(fila.desde) && Number.isFinite(serverNow)
      ? Math.max(0,Math.floor((serverNow-fila.desde)/1000)) : null;
    const elapsed=seconds===null ? '' : ' · '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    const eta=Number.isFinite(fila.estimativaS) && fila.estimativaS>=0
      ? ' · ~'+(fila.estimativaS<60 ? Math.max(5,fila.estimativaS)+' s' : Math.round(fila.estimativaS/60)+' min') : '';
    return 'Na fila'+elapsed+eta;
  }
  function pvpRenderSummary() {
    const el=pvpEl('ranked-summary'), summary=window.RANQUEADA?.resumoInfo?.();
    el.hidden=!summary || !Number.isInteger(summary.vitHoje) || !Number.isInteger(summary.vitMax);
    el.textContent=el.hidden ? '' : summary.vitHoje+'/'+summary.vitMax+' vitórias nas recompensas do dia'
      +(Number.isInteger(summary.saldo) ? ' · '+summary.saldo+' PB' : '')
      +(summary.prime ? ' · Prime Time' : '');
  }
  window.addEventListener('rq-resumo',pvpRenderSummary);
  function pvpRender(){if(!pvpState)return;const active=pvpActive();pvpPanel.classList.toggle('moon-active',active);pvpEl('mode').textContent=pvpStarting?'Preparando…':pvpState.stopping?'Parando após a partida':pvpState.enabled?'Ligado':'Desligado';pvpEl('phase').textContent=({livre:'Livre',fila:'Na fila',aceitar:'Aceitar partida',prep:'Preparação',jogando:'Em combate',fim:'Resultado'})[pvpPhase]||pvpPhase;if(pvpPhase==='fila')pvpEl('phase').textContent=pvpQueueLabel(pvpView?.fila,pvpView?.agora+Math.max(0,Date.now()-pvpLastRead));pvpRenderSummary();if(['aceitar','prep'].includes(pvpPhase)&&pvpView?.partida?.ate){const left=Math.max(0,Math.ceil((Number(pvpView.partida.ate)-Number(pvpView.agora)-(Date.now()-pvpLastRead))/1000));pvpEl('phase').textContent+=' · '+left+'s';}pvpRenderQueues(active);pvpEl('stop').disabled=!active||pvpState.stopping;for(const k of ['matches','losses']){pvpEl(k).disabled=active;if(document.activeElement!==pvpEl(k))pvpEl(k).value=pvpState[k==='matches'?'maxMatches':'maxLosses'];}const st=pvpState.stats;pvpEl('stats').textContent=st.matches+' partidas · '+st.wins+'V / '+st.losses+'D · '+(st.pdl>0?'+':'')+st.pdl+' PdL';pvpEl('status').textContent=pvpState.logs.at(-1)?.message||(!pvpHubReady()?'Reabra o Hub atualizado para habilitar a proteção da fila.':'A automação começa desligada por personagem.');const sig=JSON.stringify(pvpState.history);if(sig!==pvpSignature){pvpSignature=sig;pvpEl('history').textContent=pvpState.history.slice(-20).reverse().map(h=>new Date(h.at).toLocaleString('pt-BR')+(h.queue?' · '+pvpNames[h.queue]:'')+' · '+h.result+' · '+(h.pdl>0?'+':'')+h.pdl+' PdL · '+h.score).join('\n')||'Nenhuma partida automática registrada.';}}
  async function pvpOpen(){if(typeof window.GINASIO_MENU?.abre!=='function')throw Error('O menu Ginásio ainda não está carregado.');await window.GINASIO_MENU.abre('ranqueada');pvpRenderSummary();}
  function pvpEnsureArena(){const body=document.querySelector('.rq-corpo[data-fase="jogando"],.rq-corpo[data-fase="prep"]');const visible=body && body.getClientRects().length>0;if(visible && (pvpPhase!=='jogando'||body.querySelector('iframe')))return;if(Date.now()-pvpNativeAt<2000)return;pvpNativeAt=Date.now();void pvpOpen().catch(e=>pvpLog('Arena: '+e.message));}
  function pvpAdopt(v){
    if(!v||typeof v.fase!=='string')throw Error('Resposta da ranqueada não reconhecida.');
    pvpView=v;pvpPhase=v.fase;
    if (pvpForeign(v,pvpState)) {pvpRender();return v;}
    // A declined/expired opponent sends the SAME authorized queue back to fila.
    // The previous match ID no longer owns the next match, but queue ownership stays.
    if(pvpState?.ownsQueue&&v.fase==='fila'&&v.partida?.modo!=='duelo'&&pvpState.matchId){pvpState.matchId=null;pvpSave();pvpLog('Servidor devolveu à fila. Aguardando um novo confronto.');}
    if(pvpState?.ownsQueue&&['aceitar','prep','jogando'].includes(v.fase)&&v.partida?.id!=null&&!pvpState.matchId&&v.partida.modo!=='duelo'){pvpState.matchId=String(v.partida.id);pvpSave();}
    // O cliente também pode fechar o placar entre duas leituras do Hub.
    if (v.fase==='fim' && pvpState.ownsQueue) pvpRecord(v);
    try{window.RANQUEADA?.push?.(v);}catch(_){}pvpRender();return v;
  }
  async function pvpRequest(op,body,ticket){if(!pvpBind()||ticket!==pvpEpoch)throw Error('Personagem alterado.');const tk=pvpToken();if(!tk)throw Error('Sessão do jogo indisponível.');let url='/api/rq/estado?token='+encodeURIComponent(tk),opts={cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(5000)};if(op){if(!['entrar','aceitar','confirmar','sair'].includes(op))throw Error('Ação PvP não permitida.');if(op==='sair' && pvpView?.fase!=='fim')throw Error('O script não sai de partidas em andamento.');url='/api/rq/'+op;opts={...opts,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:tk,...body})};}const res=await fetch(url,opts),data=await res.json();if(!pvpBind()||ticket!==pvpEpoch)throw Error('Personagem alterado.');if(!res.ok || data.err)throw Object.assign(Error(data.err||'Ranqueada: HTTP '+res.status),{refused:!!data.err || res.status<500});pvpLastRead=Date.now();return pvpAdopt(data);}
  function pvpRecord(v){const f=v.fim;if(!f || !pvpState.ownsQueue)return;
    const queue=pvpState.currentQueue;
    const key=queue+':'+(pvpState.matchId||JSON.stringify([pvpState.session,pvpState.queueSerial]));
    if (pvpState.seen.includes(key)) return;
    pvpState.seen.push(key);
    pvpState.seen=pvpState.seen.slice(-100);
    const h={queue,at:Date.now(),match:key,result:f.res==='V'?'Vitória':f.res==='D'?'Derrota':'Anulada',pdl:Number(f.dPdl)||0,score:Array.isArray(f.placar)?f.placar.join(':'):'-',vs:f.vs};
    pvpState.history.push(h);
    pvpState.history=pvpState.history.slice(-100);
    if (pvpState.mode==='alternar' && ['V','D'].includes(f.res)) {
      pvpState.nextQueue=queue==='suprema'?'raiz':'suprema';
    }
    pvpState.stats.matches++;
    if(f.res==='V')pvpState.stats.wins++;
    if(f.res==='D')pvpState.stats.losses++;
    pvpState.stats.pdl+=h.pdl;
    pvpSave();
    pvpLog(pvpNames[queue]+' · '+h.result+' · '+(h.pdl>0?'+':'')+h.pdl+' PdL.');
    void window.RANQUEADA?.pedeResumo?.(true)?.catch(()=>{});
  }
  function pvpDisable(reason) {
    Object.assign(pvpState,{enabled:false,stopping:false,ownsQueue:false,matchId:null,currentQueue:null});
    pvpSave();
    pvpLog(reason);
  }
  function pvpRelease() {
    Object.assign(pvpState,{ownsQueue:false,matchId:null,currentQueue:null});
    pvpSave();
  }
  async function pvpTick(force=false) {
    if (!pvpBind() || pvpBusy || pvpStarting || pvpLoading) return;
    pvpRender();
    if (!pvpActive() && pvpPanel.hidden) return;
    if (!pvpHubReady() || Date.now()<pvpNext || (!force && Date.now()-pvpLastRead<(pvpActive()?1000:5000))) return;
    pvpBusy=true;
    const ticket=pvpEpoch;
    try {
      const v=await pvpRequest(null,null,ticket);
      if (ticket!==pvpEpoch || !pvpActive()) return;
      if (v.fase==='livre' && pvpState.ownsQueue) pvpRelease();
      const queue=pvpWhich(pvpState);
      const team=pvpState.teams[queue];
      if (v.fase==='livre') {
        if (!pvpState.enabled || pvpState.stopping) return pvpDisable('Desligado. Nenhuma nova fila.');
        try {
          pvpCheckFree(v,[queue]);
          if (pvpTeamSig(pvpTeam(queue))!==pvpTeamSig(team)) throw Error(pvpNames[queue]+' · Time alterado. Confira e inicie de novo.');
        } catch (err) { return pvpDisable(err.message); }
      }
      const plan=pvpPlan(v,{...pvpState,queue,team});
      if (plan.foreign || plan.done || plan.halt) return pvpDisable(plan.wait);
      if (plan.arena) pvpEnsureArena();
      if (!plan.op) return pvpLog(plan.wait);
      if (plan.op==='entrar') {
        if (!pvpHubReady() || !pvpState.enabled || pvpState.stopping) return;
        // A Raiz busca pelo time no servidor. Confira mudanças feitas fora deste painel.
        if (queue==='raiz') {
          await window.GINASIO_MENU.recarrega();
          if (!pvpBind() || ticket!==pvpEpoch || !pvpState.enabled || !pvpHubReady()) return;
          const updated = await pvpRequest(null,null,ticket);
          if (ticket!==pvpEpoch || !pvpState.enabled || !pvpHubReady()) return;
          try {
            pvpCheckFree(updated,[queue]);
            if (pvpTeamSig(pvpTeam(queue))!==pvpTeamSig(team)) throw Error('Time da Raiz alterado. Confira o Ginásio.');
          } catch(e) { return pvpDisable(e.message); }
        }
        Object.assign(pvpState,{ownsQueue:true,queueSerial:(pvpState.queueSerial||0)+1,currentQueue:queue,matchId:null});
        pvpSave();
      }
      pvpLog(pvpNames[queue]+' · '+plan.wait);
      const next=await pvpRequest(plan.op,plan.body,ticket);
      if (ticket!==pvpEpoch) return;
      if (pvpForeign(next,pvpState)) return pvpDisable('Fila ou partida diferente. Confira o Ginásio.');
      if (plan.op==='sair' && next.fase==='livre') pvpRelease();
      if (next.fase==='prep'||next.fase==='jogando') pvpEnsureArena();
      pvpNext=Date.now()+250;
    } catch(e) {
      if (ticket!==pvpEpoch) return;
      if (e.refused && pvpView?.fase==='livre') return pvpDisable(pvpNames[pvpWhich(pvpState)]+' · '+e.message);
      pvpNext=Date.now()+1000;
      pvpLog('Aguardando servidor: '+e.message+'. Relendo a fila antes de repetir.');
    } finally {
      pvpBusy=false;
      pvpRender();
    }
  }
  pvpEl('gym').onclick=()=>void pvpOpen().catch(e=>pvpLog(e.message));
  pvpEl('start').onclick=async()=>{
    if(!pvpBind()||pvpActive()||pvpBusy||pvpLoading)return;
    if(!pvpHubReady())return pvpLog('Reabra o Hub atualizado antes de iniciar.');
    const limit=k=>{
      const n=Number(pvpEl(k).value);
      if(!Number.isInteger(n)||n<0||n>1000)throw Error('Use limites inteiros entre 0 e 1000.');
      return n;
    };
    pvpStarting=true;
    pvpBusy=true;
    const ticket=pvpEpoch;
    try {
      const maxMatches=limit('matches'),maxLosses=limit('losses');
      pvpRender();
      const keys=pvpQueues(pvpState.mode);
      await pvpOpen();
      pvpGuard(ticket);
      pvpCheckFree(await pvpRequest(null,null,ticket),keys);
      pvpGuard(ticket);
      const teams=await pvpPrepare(keys,ticket);
      pvpGuard(ticket);
      pvpCheckFree(await pvpRequest(null,null,ticket),keys);
      pvpGuard(ticket);
      Object.assign(pvpState,{enabled:true,stopping:false,ownsQueue:false,matchId:null,teams,
        currentQueue:null,nextQueue:keys[0],session:String(Date.now()),maxMatches,maxLosses,
        stats:{matches:0,wins:0,losses:0,pdl:0}});
      pvpSave();
      pvpNext=0;
      pvpLog('Times conferidos. Iniciando '+pvpNames[keys[0]]+'.');
    } catch(e) {
      if(ticket===pvpEpoch && pvpStarting) pvpDisable(e.message+' Confira os times no Ginásio.');
    } finally {
      pvpStarting=false;
      pvpBusy=false;
      pvpRender();
      void pvpTick(true);
    }
  };
  pvpEl('stop').onclick=()=>{if(!pvpBind())return;pvpStarting=false;pvpState.enabled=false;pvpState.stopping=pvpState.ownsQueue===true;pvpSave();pvpNext=0;pvpLog(pvpState.stopping?'Parada solicitada: concluindo a fila/partida já iniciada.':'Desligado. Nenhuma nova fila.');void pvpTick(true);};
  for(const [key,field]of [['matches','maxMatches'],['losses','maxLosses']])pvpEl(key).onchange=()=>{if(pvpActive())return;const n=Number(pvpEl(key).value);if(Number.isInteger(n)&&n>=0&&n<=1000){pvpState[field]=n;pvpSave();}};
  window.__idleMoonPvpAuto={hubPulse(){pvpHubAt=Date.now();pvpBind();void pvpTick();return {active:pvpActive(),owner:pvpOwner,phase:pvpPhase};},status(){return {active:pvpActive(),owner:pvpOwner,phase:pvpPhase};}};
  if(typeof window.IPM_ON_STATE==='function')window.IPM_ON_STATE(()=>{pvpBind();void pvpTick();});document.addEventListener('visibilitychange',()=>{if(!document.hidden)void pvpTick(true);});setInterval(()=>{pvpBind();pvpRender();void pvpTick();},1000);pvpBind();pvpRender();


})();
