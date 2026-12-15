// ==UserScript==
// @name         Poke Moon - Auto Natal
// @namespace    local.pokemoon.natal
// @version      0.1.0
// @description  Acompanha missões de Natal, coleta prêmios e permite compras com limites.
// @match        https://idlepokemoon.com.br/play*
// @run-at       document-idle
// @grant        none
// @sandbox      raw
// ==/UserScript==
(() => {
'use strict';
if (document.getElementById('kjd-auto-natal')) return;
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
const NATAL_CURRENCIES = ['floco', 'sino', 'estrela', 'pts'];
const natalText = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
const natalId = value => (typeof value === 'string' || typeof value === 'number') && String(value) !== '' ? String(value) : '';
const natalCount = value => value !== null && value !== undefined && value !== '' &&
  Number.isSafeInteger(Number(value)) && Number(value) >= 0 ? Number(value) : null;

function natalSnapshot(data) {
  if (!data || data.ok !== true || data.on !== true || !Array.isArray(data.missoes) ||
      !Array.isArray(data.fantasiados) || !Array.isArray(data.loja) || !data.saldo) {
    throw new Error('Evento indisponível ou formato do jogo desconhecido.');
  }
  return data;
}

function natalMissionKind(mission) {
  const text = natalText((mission?.nome || '') + ' ' + (mission?.desc || ''));
  if (/alfa/.test(text) && /derrot|abat|vence/.test(text)) return 'alpha';
  if (/captur/.test(text)) return mission.renova === 'dia' ? 'captureDaily' : 'captureUnique';
  if (/derrot|abat/.test(text)) return mission.renova === 'dia' ? 'killsDaily' : 'killsUnique';
  return 'other';
}

function natalPending(data, kind) {
  return data.missoes.some(m => m && natalMissionKind(m) === kind && !m.pronta && !m.coletada &&
    natalCount(m.meta) > 0 && natalCount(m.prog) !== null && Number(m.prog) < Number(m.meta));
}

function natalCanBuy(item, saldo, reservePoints) {
  if (!item || !natalId(item.id) || item.tem || !item.preco || typeof item.preco !== 'object') return false;
  if (+item.limite > 0 && (+item.comprados || 0) >= +item.limite) return false;
  if (+item.limiteDia > 0 && (+item.hoje || 0) >= +item.limiteDia) return false;
  const entries = Object.entries(item.preco).filter(([, n]) => Number(n) > 0);
  if (!entries.length || entries.some(([key, n]) => !NATAL_CURRENCIES.includes(key) ||
      natalCount(n) === null || natalCount(saldo?.[key]) === null)) return false;
  return entries.every(([key, n]) => Number(saldo[key]) - Number(n) >= (key === 'pts' ? reservePoints : 0));
}

function natalActions(data, flags, ledger) {
  const actions = [];
  if (flags.claimMissions) for (const m of data.missoes) {
    if (m?.pronta && !m.coletada && natalId(m.id)) actions.push({ action: 'natalMissao', id: m.id, label: m.nome || 'Missão' });
  }
  if (flags.calendar && data.calendario?.dias?.some(d => d?.estado === 'hoje')) {
    actions.push({ action: 'natalCalendario', label: 'Calendário do Advento' });
  }
  if (flags.milestones) for (const m of Array.isArray(data.marcos) ? data.marcos : []) {
    if (m?.feito && !m.pego && natalId(m.id)) actions.push({ action: 'natalMarco', id: m.id, label: 'Marco ' + m.meta });
  }
  if (flags.shop) for (const [id, limit] of Object.entries(flags.limits || {})) {
    const item = data.loja.find(i => natalId(i.id) === id);
    if (Number.isSafeInteger(limit) && limit > 0 && limit <= 100 && (ledger[id] || 0) < limit &&
        natalCanBuy(item, data.saldo, flags.reservePoints || 0)) {
      actions.push({ action: 'natalComprar', id: item.id, label: item.nome || id });
    }
  }
  return actions;
}

function natalCaptureTargets(data, captures, flags) {
  if (!Array.isArray(captures)) return [];
  const daily = flags.captureDaily && natalPending(data, 'captureDaily');
  const unique = flags.captureUnique && (natalPending(data, 'captureUnique') || !data.albumN || Number(data.albumN) < 34);
  if (!daily && !unique) return [];
  const looks = new Map();
  for (const f of data.fantasiados) {
    const look = natalCount(f?.look);
    if (look > 0 && natalText(f.raridade) !== 'alfa') {
      looks.set(look, looks.has(look) ? null : f);
    }
  }
  return captures.filter(c => {
    const f = looks.get(natalCount(c?.lookType));
    const knownNormal = (c?.shiny === false || c?.sh === false) && !c?.shiny && !c?.sh &&
      !/shiny|chromatic/.test(natalText(c?.key));
    return natalId(c?.id) && f && (flags.includeShiny || knownNormal) &&
      (daily || (unique && Number(f.capturados) === 0));
  });
}

function natalBestZone(zones, islands, level) {
  if (!Array.isArray(zones) || !Array.isArray(islands) || !Number.isSafeInteger(level)) return null;
  const unlocked = new Set(islands.filter(i => i.liberada).map(i => i.nome));
  return zones.filter(z => Number.isSafeInteger(z.i) && z.i >= 0 && Number.isSafeInteger(z.lv) &&
    z.lv > 0 && z.lv <= level && z.n && z.esp && (!z.ilha || unlocked.has(z.ilha)) &&
    !z.boss && !z.chefe && !z.luta && !z.bossId && !z.city && !z.hardmode)
    .sort((a, b) => b.lv - a.lv || a.i - b.i)[0] || null;
}
const natalStore = 'kjd-auto-natal-v1';
const gameState = () => typeof K === 'object' && K?.player ? K : window.IPM_ESTADO?.();
const accountId = () => String(gameState()?.player?.id ?? gameState()?.player?.name ?? '');
const gameToken = () => typeof q === 'string' && q ? q : localStorage.getItem('pmi_token') || '';
const controlKeys = ['claimMissions', 'calendar', 'milestones', 'route', 'alpha', 'captureDaily', 'captureUnique', 'includeShiny', 'shop'];
const defaults = { claimMissions:true, calendar:true, milestones:true, route:false, alpha:true,
  captureDaily:false, captureUnique:false, includeShiny:false, shop:false, maxThrows:30, reservePoints:0, limits:{} };
const panel = document.createElement('section');
panel.id = 'kjd-auto-natal';
panel.className = 'moon-panel';
panel.innerHTML = `<div class="moon-head"><span class="moon-title">Auto Natal</span><button type="button" data-n="close" aria-label="Fechar">×</button></div>
<div class="moon-body">
  <div class="moon-state" data-n="mode">Desligado</div>
  <label class="moon-line">Coletar prêmios das missões<input type="checkbox" data-flag="claimMissions"></label>
  <label class="moon-line">Resgatar Advento disponível<input type="checkbox" data-flag="calendar"></label>
  <label class="moon-line">Resgatar marcos do Álbum<input type="checkbox" data-flag="milestones"></label>
  <label class="moon-line">Ir à maior hunt normal liberada<input type="checkbox" data-flag="route"></label>
  <label class="moon-line">Pausar rota normal enquanto houver missão de Alfa<input type="checkbox" data-flag="alpha"></label>
  <label class="moon-line">Capturar para a diária<input type="checkbox" data-flag="captureDaily"></label>
  <label class="moon-line">Capturar fantasias faltantes<input type="checkbox" data-flag="captureUnique"></label>
  <label class="moon-line">Incluir shiny nos lançamentos<input type="checkbox" data-flag="includeShiny"></label>
  <label class="moon-line">Máximo de lançamentos nesta execução<input type="number" min="1" max="1000" data-n="maxThrows"></label>
  <details><summary>Compras na Oficina</summary>
    <label class="moon-line">Comprar itens escolhidos<input type="checkbox" data-flag="shop"></label>
    <label class="moon-line">Pontos a reservar<input type="number" min="0" max="999999" data-n="reservePoints"></label>
    <select data-n="item" aria-label="Item da Oficina"></select>
    <label class="moon-line">Máximo pelo script no evento<input type="number" min="1" max="100" value="1" data-n="quantity"></label>
    <button type="button" data-n="add">Adicionar à lista</button>
    <div data-n="limits"></div>
    <button type="button" data-n="reconcile" hidden>Já conferi a compra pendente</button>
  </details>
  <button type="button" class="moon-go" data-n="preview">Consultar evento</button>
  <button type="button" class="moon-go" data-n="toggle">Ligar</button>
  <div class="moon-detail" data-n="status" role="status">Consulte o evento para ver as missões e a loja.</div>
  <details><summary>Missões e saldo</summary><div data-n="missions"></div></details>
  <details><summary>Registro</summary><div data-n="log"></div></details>
  <div class="moon-foot">Use uma hunt com caça ativa. No Hardmode, entre pela tela do jogo. Capturas usam a bola selecionada e têm limite de lançamentos.</div>
</div>`;
panel.querySelector('.moon-head').prepend((() => {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d'); if (!x) return c;
  const pixels = (color, rects) => { x.fillStyle = color; for (const r of rects) x.fillRect(...r); };
  pixels('#183b32', [[14,3,4,25],[11,7,10,18],[7,15,18,10],[4,21,24,5]]);
  pixels('#31b778', [[14,5,4,17],[11,11,10,11],[8,17,16,7],[5,23,22,2]]);
  pixels('#ffcf69', [[14,1,4,4],[11,3,10,2],[15,26,3,5],[7,22,2,2],[19,14,2,2]]);
  pixels('#ef6262', [[13,12,2,2],[17,18,2,2],[10,20,2,2]]);
  return c;
})());
moonPanelTheme();
document.body.append(panel);
addMoonDockButton('auto-natal', 'Auto Natal', panel.querySelector('canvas'), panel);
moonDock().drag(panel, panel.querySelector('.moon-head'), { storageKey:natalStore + ':position' });
const ui = name => panel.querySelector('[data-n="' + name + '"]');
const flag = name => panel.querySelector('[data-flag="' + name + '"]');
const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (_) { return fallback; } };
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
let owner = '', flags = { ...defaults, limits:{} }, running = false, busy = false, generation = 0;
let snapshot = null, ledger = { counts:{}, pending:null }, eventKey = '', logs = [], throws = 0;
let attempted = new Set(), expected, routed = false, nextPoll = 0, lastCatalog = '', status = '';
const settingsKey = () => natalStore + ':settings:' + owner;
const ledgerKey = () => natalStore + ':ledger:' + owner + ':' + eventKey;
function log(message) {
  logs.unshift(new Date().toLocaleTimeString('pt-BR') + ' · ' + message);
  logs = logs.slice(0, 40);
  ui('log').textContent = logs.join('\n');
}
function stop(message) {
  generation++; running = false; expected = undefined;
  status = message || 'Auto Natal desligado.';
  render();
}
function bind() {
  const id = accountId();
  if (id === owner) return;
  const previous = owner; owner = id;
  stop(previous ? 'Conta alterada. Auto Natal desligado.' : 'Consulte o evento para começar.');
  snapshot = null; eventKey = ''; ledger = { counts:{}, pending:null }; logs = []; throws = 0;
  attempted.clear(); lastCatalog = ''; nextPoll = 0;
  flags = { ...defaults, ...(id ? load(settingsKey(), {}) : {}), limits:{} };
  const saved = id ? load(settingsKey(), {}) : {};
  flags.limits = saved.limits && typeof saved.limits === 'object' ? saved.limits : {};
  for (const key of controlKeys) flag(key).checked = flags[key] === true;
  ui('maxThrows').value = flags.maxThrows; ui('reservePoints').value = flags.reservePoints;
  render();
}
function guard(g, id, token) {
  if (g !== generation || id !== owner || id !== accountId() || token !== gameToken()) throw new Error('Execução cancelada ou conta alterada.');
}
async function request(action, args, g, id, token) {
  guard(g, id, token);
  if (!token) throw new Error('Sessão do jogo indisponível.');
  const response = await fetch('/api/action', { method:'POST', credentials:'same-origin',
    headers:{ 'Content-Type':'application/json' }, signal:AbortSignal.timeout(15000),
    body:JSON.stringify({ token, action, ...args }) });
  const result = await response.json();
  if (!response.ok || !result || result.err || result.ok === false || result.precisaConfirmar || result.precisaPagar) {
    throw new Error(result?.err || 'O jogo recusou a ação ' + action + '.');
  }
  if (action.startsWith('natal') && result.ok !== true) throw new Error('Resposta natalina não confirmada.');
  if (id === accountId() && token === gameToken() && result.state && typeof handleStateUpdate === 'function') {
    handleStateUpdate(result.state);
  }
  guard(g, id, token);
  return result;
}
async function readEvent(g, id, token) {
  const data = natalSnapshot(await request('natal', {}, g, id, token));
  guard(g, id, token);
  const key = String(data.ate || '');
  if (!key || !Number.isFinite(Number(data.ate)) || Number(data.ate) <= Date.now()) throw new Error('Evento encerrado ou prazo inválido.');
  if (eventKey !== key) {
    eventKey = key;
    const stored = load(ledgerKey(), {});
    ledger = { counts:stored.counts || {}, pending:stored.pending || null };
  }
  snapshot = data;
  return data;
}
function locationNow() {
  const s = gameState(), i = s?.inst?.zona ?? s?.zone?.index;
  return Number.isInteger(i) ? String(i) + ':' + Boolean(s?.inst?.furiosa) : null;
}
function checkHunt() {
  const s = gameState();
  if (!s?.active || !(s.active.hp > 0) || s.fainted || !s.auto?.hunt || s.boss?.active) {
    throw new Error('Ative a caça e confira o Pokémon antes de iniciar.');
  }
  const other = ['rebosteio-auto-moonpass','ipm-rota-best','kjd-rota-shiny','kjd-rota-evolutiva','rebosteio-autopokelog'];
  if (other.some(id => document.getElementById(id)?.classList.contains('moon-active'))) {
    throw new Error('Pause as outras rotas de caça antes de iniciar.');
  }
  if (window.__ipmProfessionGatherLease) throw new Error('A Oficina está usando a hunt. Aguarde e ligue novamente.');
  const phase = window.RANQUEADA?.estado?.()?.fase;
  if (phase && phase !== 'livre') throw new Error('Saia da ranqueada antes de usar a rota natalina.');
}
function shinyPresent(s) {
  const frame = s?.caca?.foto ?? s?.caca?.f;
  return (Array.isArray(s?.captures) && s.captures.some(c => c.shiny || c.sh)) ||
    (Array.isArray(frame?.ents) && frame.ents.some(e => e.shiny && e.lado !== 'aliado' && !e.morto && e.hp > 0));
}
async function catalog(path) {
  const token = gameToken();
  const r = await fetch(path + '?token=' + encodeURIComponent(token), { credentials:'same-origin', cache:'no-store', signal:AbortSignal.timeout(15000) });
  const data = await r.json();
  if (!r.ok || data?.err) throw new Error('Não foi possível consultar as hunts.');
  return data;
}
async function routeBest(g, id, token) {
  const s = gameState();
  const [h, islands] = await Promise.all([catalog('/api/hunts'), catalog('/api/ilhas')]);
  guard(g, id, token); checkHunt();
  if (locationNow() !== expected) throw new Error('Hunt alterada externamente. Auto Natal desligado.');
  const zone = natalBestZone(h.zonas, islands.lista, s.player?.level);
  if (!zone) throw new Error('Nenhuma hunt elegível no catálogo.');
  const furiosa = typeof s.active?.tmArea === 'string' && Boolean(s.active.tmArea.trim());
  const destination = String(zone.i) + ':' + furiosa;
  if (destination !== locationNow()) {
    await request('selectZone', { index:zone.i, furiosa, confirmo:furiosa, naoPerguntar:false }, g, id, token);
    if (locationNow() !== destination) throw new Error('O jogo não confirmou a viagem. Confira a hunt.');
    log('Hunt confirmada · ' + zone.n + (furiosa ? ' · Furiosa' : ''));
  }
  expected = locationNow();
}
function render() {
  ui('mode').textContent = running ? 'Ligado' : 'Desligado';
  ui('status').textContent = status;
  ui('toggle').textContent = running ? 'Desligar' : 'Ligar';
  ui('toggle').disabled = !running && (!owner || busy);
  ui('preview').disabled = !owner || running || busy;
  for (const key of controlKeys) flag(key).disabled = running || busy || !owner;
  for (const key of ['maxThrows','reservePoints','quantity','item','add']) ui(key).disabled = running || busy || !owner;
  ui('reconcile').hidden = !ledger.pending;
  ui('reconcile').disabled = running || busy;
  if (!snapshot) { ui('missions').textContent = ''; return; }
  const balances = NATAL_CURRENCIES.map(k => k + ': ' + (snapshot.saldo[k] ?? '—')).join(' · ');
  const rows = snapshot.missoes.map(m => (m.nome || 'Missão') + ' · ' + (m.prog ?? '—') + '/' + (m.meta ?? '—') +
    (m.coletada ? ' · coletada' : m.pronta ? ' · pronta' : ''));
  ui('missions').textContent = balances + '\n' + rows.join('\n');
  const signature = JSON.stringify(snapshot.loja.map(i => [i.id, i.nome, i.preco]));
  if (signature !== lastCatalog) {
    lastCatalog = signature;
    const select = ui('item'); select.replaceChildren();
    for (const item of snapshot.loja) {
      if (!natalId(item.id)) continue;
      const option = document.createElement('option'); option.value = natalId(item.id);
      option.textContent = (item.nome || option.value) + ' · ' + Object.entries(item.preco || {}).filter(([,v]) => +v > 0).map(([k,v]) => v + ' ' + k).join(' + ');
      select.append(option);
    }
  }
  const list = ui('limits'); list.replaceChildren();
  for (const [id, max] of Object.entries(flags.limits)) {
    const row = document.createElement('div');
    const item = snapshot.loja.find(i => natalId(i.id) === id);
    row.textContent = (item?.nome || id) + ' · ' + (ledger.counts[id] || 0) + '/' + max + ' ';
    const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Remover';
    remove.disabled = running || busy; remove.onclick = () => { delete flags.limits[id]; save(settingsKey(), flags); render(); };
    row.append(remove); list.append(row);
  }
}
function saveFlags() { if (owner) save(settingsKey(), flags); }
for (const key of controlKeys) flag(key).onchange = () => { if (!running && !busy) { flags[key] = flag(key).checked; saveFlags(); } };
for (const [key, max] of [['maxThrows',1000],['reservePoints',999999]]) {
  ui(key).onchange = () => {
    if (running || busy) return;
    flags[key] = Math.max(key === 'maxThrows' ? 1 : 0, Math.min(max, Math.floor(Number(ui(key).value) || 0)));
    ui(key).value = flags[key]; saveFlags();
  };
}
ui('add').onclick = () => {
  if (running || busy || !snapshot || !owner) return;
  const id = ui('item').value, n = Number(ui('quantity').value);
  if (!snapshot.loja.some(i => natalId(i.id) === id) || !Number.isSafeInteger(n) || n < 1 || n > 100) return;
  flags.limits[id] = n; saveFlags(); render();
};
ui('reconcile').onclick = () => {
  if (running || busy || !ledger.pending || !confirm('Confira o histórico e o saldo. Marcar a compra pendente como realizada para evitar uma compra duplicada?')) return;
  const id = String(ledger.pending); ledger.counts[id] = (ledger.counts[id] || 0) + 1;
  ledger.pending = null; save(ledgerKey(), ledger); log('Compra pendente contabilizada após conferência.'); render();
};
ui('close').onclick = () => { panel.hidden = true; moonDock().sync(); };
ui('preview').onclick = async () => {
  if (busy || running || !owner) return;
  const g = ++generation, id = owner, token = gameToken(); busy = true; status = 'Consultando evento…'; render();
  try { await readEvent(g, id, token); status = 'Evento consultado. Confira as missões e os itens.'; }
  catch (e) { status = e.message; }
  finally { busy = false; render(); }
};
ui('toggle').onclick = () => {
  if (running) { stop(); return; }
  if (busy || !owner) return;
  running = true; generation++; throws = 0; attempted.clear(); expected = locationNow(); routed = false; nextPoll = 0;
  status = 'Iniciando consulta…'; render();
};

async function tick() {
  bind();
  if (!running || busy) return;
  const g = generation, id = owner, token = gameToken(); busy = true;
  try {
    guard(g, id, token);
    const s = gameState();
    if (Date.now() >= nextPoll || !snapshot) {
      await readEvent(g, id, token); nextPoll = Date.now() + 15000;
      const plan = natalActions(snapshot, flags, ledger.counts);
      if (plan.length) {
        const a = plan[0];
        if (a.action === 'natalComprar') {
          if (ledger.pending) throw new Error('Compra pendente de conferência. Confira antes de continuar.');
          ledger.pending = String(a.id); save(ledgerKey(), ledger);
        }
        await request(a.action, a.id == null ? {} : { id:a.id }, g, id, token);
        if (a.action === 'natalComprar') {
          const key = String(a.id); ledger.counts[key] = (ledger.counts[key] || 0) + 1;
          ledger.pending = null; save(ledgerKey(), ledger);
        }
        log('Confirmado · ' + a.label); nextPoll = 0; status = 'Atualizando o evento…'; return;
      }
    }
    guard(g, id, token);
    const alphaPending = flags.alpha && natalPending(snapshot, 'alpha');
    if (flags.route && !alphaPending && !s?.inst?.hardmode && !s?.zone?.hardmode) {
      checkHunt();
      if (expected !== locationNow()) throw new Error('Hunt alterada externamente. Auto Natal desligado.');
      if (!routed) {
        if (shinyPresent(s)) { status = 'Aguardando o encontro shiny antes de viajar.'; return; }
        await routeBest(g, id, token); routed = true;
      }
    }
    if ((flags.captureDaily || flags.captureUnique) && throws < flags.maxThrows && s?.auto?.ball) {
      const target = natalCaptureTargets(snapshot, s.captures, flags).find(c => !attempted.has(String(c.id)));
      if (target) {
        checkHunt();
        const key = String(target.id); attempted.add(key);
        await request('throwBall', { captureId:target.id, ball:s.auto.ball }, g, id, token);
        throws++; log('Lançamento natalino aceito · ' + throws + '/' + flags.maxThrows);
      }
    }
    status = (alphaPending ? 'Priorize uma hunt no Hardmode para os Alfas. ' : 'Acompanhando o evento. ') +
      'Lançamentos ' + throws + '/' + flags.maxThrows + '.';
    if ((flags.captureDaily || flags.captureUnique) && !s?.auto?.ball) status += ' Selecione uma bola no jogo.';
    if (ledger.pending) status += ' Há uma compra pendente de conferência.';
  } catch (e) {
    if (g === generation) { log(e.message); stop(e.message + ' Confira o jogo antes de religar.'); }
  } finally { busy = false; render(); }
}
setInterval(() => { void tick(); }, 2500);
bind();
})();
