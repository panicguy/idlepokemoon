// ==UserScript==
// @name         PokeMoon · Contador de garantia shiny
// @version      0.1.4
// @description  Mostra a garantia do shiny da hunt ativa em um contador flutuante.
// @match        https://idlepokemoon.com.br/play*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  const storageKey = 'moon-tools-shiny-hud-v1';
  const panelId = 'moon-shiny-counter';
  const buttonClass = 'moon-shiny-pin';
  const format = new Intl.NumberFormat('pt-BR');
  const normalize = value => String(value ?? '').trim().replace(/^shiny\s+/i, '').toLowerCase();
  const defaults = () => ({ open: false, x: 0.17, y: 0.17 });
  const clamp = value => Math.max(0, Math.min(1, value));
  const readState = () => typeof K === 'object' && K?.player ? K : window.IPM_ESTADO?.();

  const hellBase = name => String(name ?? '').trim().replace(/\s+hell$/i, '');
  const hardHuntKey = instance => JSON.stringify([instance?.zona, instance?.especie,
    instance?.nome, instance?.regiao, instance?.degrau, typeof instance?.hunt === 'string' ? instance.hunt : null]);
  const menuHunt = menu => {
    const current = typeof menu?.aqui === 'string' ? menu.aqui : menu?.aqui?.id || menu?.aqui?.hunt;
    return Array.isArray(menu?.cat?.hunts) ? menu.cat.hunts.find(hunt => current && hunt.id === current) : null;
  };
  const matchesHardSpecies = (hunt, species) => !species || [hunt?.esp, hunt?.base]
    .some(name => name && normalize(hellBase(name)) === normalize(hellBase(species)));

  function identifyHunt(state, catalog, hardMenu) {
    const instance = state?.inst;
    if (!instance || state.boss?.active) return null;
    const difficult = Boolean(instance.dificil);
    const live = state.zone && Number.isInteger(instance.zona) && state.zone.index === instance.zona && Array.isArray(state.zone.pokemon) &&
      state.zone.pokemon.length === 1 ? state.zone.pokemon[0] : null;
    if (difficult) {
      // The Hardmode menu has its own hunt IDs, distinct from the ordinary map index.
      const hard = menuHunt(hardMenu);
      const species = typeof instance.especie === 'string' ? instance.especie.trim() : '';
      const liveName = live?.esp ?? live?.name;
      if (hard?.esp && hard?.base && matchesHardSpecies(hard,species)) {
        return {name:hard.esp, key:normalize(hard.esp),
          lookType:Number(hard.ltS), zone:hard.id, difficult:true};
      }
      // The instance can identify the species even while the menu is loading.
      const known = species || (/\bhell\b/i.test(liveName) ? liveName : '');
      if (!known) return null;
      const name = /\s+hell$/i.test(known) ? known : known + ' Hell';
      return {name, key:normalize(name),
        lookType:normalize(liveName) === normalize(name) ? Number(live?.ltS ?? live?.shinyLookType) : NaN,
        zone:typeof instance.hunt === 'string' ? instance.hunt : instance.zona ?? normalize(name), difficult:true};
    }
    if (!Number.isInteger(instance.zona)) return null;
    const wild = catalog?.get(instance.zona) ?? live;
    const name = wild?.esp ?? wild?.name;
    if (!name) return null;
    return {
      name, key: normalize(name), lookType: Number(wild.look ?? wild.lookType),
      zone: instance.zona, difficult,
    };
  }

  function readGuarantee(data, hunt, selectedBall) {
    if (!hunt || !Array.isArray(data?.list)) return null;
    // Minhas Capturas gives the Hell variant its own row and guarantee reference.
    // The normal species can have different progress and is never a valid fallback.
    const shiny = data.list.find(row => row?.shiny && normalize(row.name) === hunt.key);
    const meter = shiny?.g && data.garantia?.[shiny.g];
    const target = Number(meter?.pity);
    const points = Number(meter?.pts ?? 0);
    const base = data.valor?.[0] ?? ['premier', 'Moon Ball', 1];
    const chosen = selectedBall
      ? (data.valor ?? [base]).find(item => item[0] === selectedBall)
      : base;
    // Hardmode can still show the official Moon Ball equivalent when the effective ball is unknown.
    const ball = chosen ?? (hunt.difficult && Array.isArray(data.valor) ? data.valor.find(item=>item[0]==='premier') : null);
    if (hunt.difficult && meter?.semHd) return null;
    const factor = hunt.difficult ? Number(data.dificil?.peso) : 1;
    const weight = Number(ball?.[2]) * factor;
    if (!(target > 0) || !Number.isFinite(target) || !Number.isFinite(points) ||
        !Number.isFinite(weight) || !(weight > 0) || typeof ball?.[1] !== 'string') return null;
    const remainingPoints = Math.max(0, Math.ceil(target - points - 1e-9));
    const balls = Math.max(0, Math.ceil(remainingPoints / weight - 1e-9));
    const lookType = hunt.difficult ? Number(hunt.lookType) || Number(shiny.lookType) || 0
      : Number(shiny.lookType) || hunt.lookType;
    return { balls, label: ball[1], lookType };
  }

  function selectBall(state, now, displayedBall) {
    // The capture strip prioritizes Infinite Moon Ball while its benefit is active.
    if (Number(state?.player?.moonInfAte) > now) return 'premier';

    const auto = state?.auto;
    const effective = state?.autoBallEff;
    if (auto?.shinyBallAuto && effective?.shiny) return effective.shiny;
    if (auto?.shinyBall) return auto.shinyBall;
    if (auto?.ballAuto && effective?.normal) return effective.normal;
    return displayedBall || auto?.ball || '';
  }

  if (typeof module === 'object' && module.exports) {
    module.exports = { identifyHunt, readGuarantee, selectBall, hardHuntKey };
    return;
  }
  if (document.getElementById(panelId)) return;

  const css = document.createElement('style');
  css.textContent = `
    #${panelId}{position:fixed;inset:0 auto auto 0;z-index:75;box-sizing:border-box;
      display:grid;grid-template-columns:40px minmax(0,1fr) auto;align-items:center;gap:8px;
      width:min(238px,calc(100vw - 18px));padding:8px 6px 8px 10px;
      background:rgba(8,15,30,.65);border:1px solid rgba(248,214,139,.44);border-radius:11px;
      box-shadow:0 3px 13px #02071044;color:#fff7e7;text-shadow:0 1px 2px #060a12;
      font:13px/1.3 system-ui,sans-serif;touch-action:none;user-select:none;cursor:grab}
    #${panelId}[hidden]{display:none!important}
    #${panelId}[data-moving]{cursor:grabbing}
    #${panelId} .moon-shiny-sprite{display:grid;place-items:center;width:40px;height:44px;
      pointer-events:none;image-rendering:pixelated;filter:drop-shadow(0 2px 2px #080c17)}
    #${panelId} .moon-shiny-name{color:#f8d68b;font-weight:700;overflow-wrap:anywhere}
    #${panelId} .moon-shiny-balls{display:flex;align-items:baseline;gap:5px;flex-wrap:wrap}
    #${panelId} .moon-shiny-count{font-size:23px;line-height:1.1;font-variant-numeric:tabular-nums}
    #${panelId} .moon-shiny-unit,#${panelId} .moon-shiny-caption{font-size:11px;color:#dce4ef}
    #${panelId} .moon-shiny-actions{display:grid;align-self:stretch;grid-template-rows:20px 1fr}
    #${panelId} button{min-width:26px;padding:0;border:0;border-radius:5px;background:transparent;
      color:#f8d68b;display:grid;place-items:center;text-shadow:inherit}
    #${panelId} button:hover,#${panelId} button:focus-visible{background:#f8d68b24}
    #${panelId} .moon-shiny-drag{cursor:inherit}
    #${panelId} .moon-shiny-drag span{display:block;width:12px;height:18px;
      background:radial-gradient(circle,currentColor 1px,transparent 1.5px) 0 0/6px 6px}
    #${panelId} .moon-shiny-close{font-size:17px;cursor:pointer;touch-action:manipulation}
    .mc .${buttonClass}{display:inline-flex;align-items:center;min-height:26px;margin:6px 0 0;
      padding:3px 8px;border:1px solid #f8d68b72;border-radius:7px;background:#f8d68b15;
      color:#f8d68b;font:700 11px/1.2 system-ui,sans-serif;cursor:pointer}
    .mc .${buttonClass}:hover,.mc .${buttonClass}:focus-visible{background:#f8d68b32}
    .mc .${buttonClass}:disabled{opacity:.65;cursor:default}
  `;
  document.head.append(css);

  const panel = document.createElement('section');
  panel.id = panelId;
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Contador de garantia shiny');
  panel.innerHTML = `
    <div class="moon-shiny-sprite" aria-hidden="true"></div>
    <div aria-live="polite">
      <div class="moon-shiny-name"></div>
      <div class="moon-shiny-balls"><strong class="moon-shiny-count"></strong><span class="moon-shiny-unit"></span></div>
      <div class="moon-shiny-caption"></div>
    </div>
    <div class="moon-shiny-actions">
      <button type="button" class="moon-shiny-close" aria-label="Remover contador da tela">×</button>
      <button type="button" class="moon-shiny-drag" aria-label="Mover contador com as setas"><span aria-hidden="true"></span></button>
    </div>`;
  document.body.append(panel);
  const element = part => panel.querySelector('.moon-shiny-' + part);
  const pin = document.createElement('button');
  pin.type = 'button';
  pin.className = buttonClass;
  pin.setAttribute('aria-controls', panelId);

  let owner = '';
  let settings = defaults();
  let cache = null;
  let rendered = '';
  let shownSprite = '';
  let drag = null;

  function readSettings(account) {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey + ':' + account));
      if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) {
        return { open: saved.open === true, x: clamp(saved.x), y: clamp(saved.y) };
      }
    } catch {}
    return defaults();
  }

  function saveSettings() {
    if (!owner) return;
    try { localStorage.setItem(storageKey + ':' + owner, JSON.stringify(settings)); } catch {}
  }

  const available = () => ({
    x: Math.max(0, document.documentElement.clientWidth - panel.offsetWidth - 18),
    y: Math.max(0, document.documentElement.clientHeight - panel.offsetHeight - 18),
  });

  function place() {
    if (panel.hidden) return;
    const size = available();
    panel.style.transform = 'translate(' + Math.round(9 + size.x * settings.x) + 'px,' +
      Math.round(9 + size.y * settings.y) + 'px)';
  }

  function moveFrom(start, x, y) {
    const limit = available();
    settings.x = limit.x ? clamp(start.x + x / limit.x) : 0;
    settings.y = limit.y ? clamp(start.y + y / limit.y) : 0;
    place();
  }

  function enable(open) {
    settings.open = open;
    saveSettings();
    sync();
  }

  pin.addEventListener('click', () => enable(!settings.open));
  element('close').addEventListener('click', () => enable(false));
  panel.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag || event.target.closest('.moon-shiny-close')) return;
    drag = { id: event.pointerId, clientX: event.clientX, clientY: event.clientY, x: settings.x, y: settings.y };
    panel.setPointerCapture(event.pointerId);
    panel.dataset.moving = '';
  });
  panel.addEventListener('pointermove', event => {
    if (drag?.id === event.pointerId) moveFrom(drag, event.clientX - drag.clientX, event.clientY - drag.clientY);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    panel.addEventListener(type, event => {
      if (drag?.id !== event.pointerId) return;
      drag = null;
      delete panel.dataset.moving;
      saveSettings();
    });
  }
  element('drag').addEventListener('keydown', event => {
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!Array.isArray(direction)) return;
    event.preventDefault();
    const step = event.shiftKey ? 24 : 8;
    moveFrom({ x: settings.x, y: settings.y }, direction[0] * step, direction[1] * step);
    saveSettings();
  });
  window.addEventListener('resize', place);

  async function readGame(path) {
    // Same authenticated GET already used by the in-game Capturas and Hunts panels.
    const token = typeof q === 'string' && q ? q : localStorage.getItem('pmi_token');
    if (!token) throw new Error('Sessão indisponível');
    const response = await fetch(path + '?token=' + encodeURIComponent(token), {
      credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error('Leitura indisponível');
    return response.json();
  }

  async function readHardMenu() {
    // Read the same Hardmode menu used by the game's official hunt picker.
    const token = typeof q === 'string' && q ? q : localStorage.getItem('pmi_token');
    if (!token) throw new Error('Sessão indisponível');
    const response = await fetch('/api/action', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, action: 'hdMenu' }),
      credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error('Hardmode indisponível');
    return response.json();
  }

  function getHardMenu(session, state) {
    const key = hardHuntKey(state.inst);
    if (session.hardKey !== key) {
      session.hardKey = key;
      session.hardMenu = null;
      session.hardAfter = 0;
    }
    if (session.hardMenu || Date.now() < session.hardAfter) return;
    session.hardAfter = Date.now() + 10_000;
    readHardMenu().then(menu => {
      if (cache !== session || session.hardKey !== key) return;
      const current = readState();
      if (!current?.inst?.dificil || hardHuntKey(current.inst) !== key) return;
      const active = menuHunt(menu);
      if (!menu?.ok || !menu.ligado || !active || !matchesHardSpecies(active,current.inst.especie)) return;
      session.hardMenu = menu;
      sync();
    }).catch(() => {});
  }

  function getCatalog(session) {
    if (session.catalog || Date.now() < session.catalogAfter) return;
    session.catalogAfter = Date.now() + 30_000;
    readGame('/api/hunts').then(data => {
      if (!Array.isArray(data?.zonas)) throw new Error('Catálogo indisponível');
      if (cache !== session) return;
      session.catalog = new Map(data.zonas.filter(zone => Number.isInteger(zone.i)).map(zone => [zone.i, zone]));
      sync();
    }).catch(() => {});
  }

  function refreshGuarantees(session, state, hunt) {
    const now = Date.now();
    const signature = JSON.stringify([hunt.zone, hunt.key, hunt.difficult, state.hunt?.clogN,
      (state.brokes ?? []).reduce((total, row) => total + (Number(row.total) || 0), 0)]);
    if (session.loading || now < session.nextRead ||
        (session.signature === signature && now - session.loadedAt < (hunt.difficult ? 30_000 : 120_000))) return;
    session.signature = signature;
    session.nextRead = now + 10_000;
    session.loading = true;
    readGame('/api/ballmanager').then(data => {
      if (!Array.isArray(data?.list)) throw new Error('Capturas indisponíveis');
      if (cache !== session) return;
      session.data = data;
      session.loadedAt = Date.now();
    }).catch(() => {
      if (cache !== session) return;
      session.data = null;
      session.nextRead = Date.now() + 30_000;
    }).finally(() => {
      session.loading = false;
      if (cache === session) sync();
    });
  }

  function mountPin(captures, hunt, activeInstance) {
    const summary = captures?.querySelector('.mc-val');
    if (!summary) {
      pin.remove();
      return;
    }
    const card = hunt && Array.from(captures.querySelectorAll('.bm-card.mc-sh.mc-comg'))
      .find(entry => normalize(entry.querySelector('.bm-cnm')?.textContent.trim().replace(/^✨\s*/, '')) === hunt.key);
    const anchor = card?.querySelector('.mc-gc') ?? summary;
    if (pin.parentElement !== anchor) anchor.append(pin);
    pin.disabled = !hunt;
    const label = hunt ? (settings.open ? 'Remover da tela' : 'Adicionar à tela') :
      (activeInstance ? 'Identificando o shiny da hunt…' : 'Contador disponível durante a hunt');
    if (pin.textContent !== label) pin.textContent = label;
    pin.setAttribute('aria-pressed', String(settings.open));
  }

  function render(hunt, score) {
    panel.hidden = !settings.open || !hunt;
    if (panel.hidden) return;
    const name = 'Shiny ' + hunt.name.replace(/^shiny\s+/i, '');
    const sprite = score?.lookType || hunt.lookType || 0;
    const signature = JSON.stringify([name, sprite, score?.balls, score?.label, Boolean(cache.data)]);
    if (signature !== rendered) {
      rendered = signature;
      element('name').textContent = name;
      element('count').textContent = score?.balls > 0 ? format.format(score.balls) : '';
      element('unit').textContent = score?.balls > 0 ? score.label + (score.balls === 1 ? '' : 's') : '';
      element('caption').textContent = score
        ? (score.balls ? 'Até a garantia' : 'Próximo shiny garantido')
        : (cache.data ? 'Garantia indisponível' : cache.loading ? 'Lendo Capturas…' : 'Aguardando dados de Capturas');
      const spriteKey = JSON.stringify([name, sprite]);
      if (spriteKey !== shownSprite && sprite && typeof loadSprite === 'function') {
        element('sprite').replaceChildren(loadSprite(sprite, 40, true));
        shownSprite = spriteKey;
      } else if (spriteKey !== shownSprite) {
        element('sprite').replaceChildren();
        shownSprite = '';
        rendered = '';
      }
    }
    place();
  }

  function sync() {
    const state = readState();
    const account = String(state?.player?.id ?? state?.player?.name ?? '');
    if (account !== owner) {
      owner = account;
      cache = account ? { catalogAfter: 0, nextRead: 0, loadedAt: 0 } : null;
      settings = account ? readSettings(account) : defaults();
      drag = null;
      delete panel.dataset.moving;
      rendered = '';
    }
    const captures = document.querySelector('.mc');
    const shinyView = captures?.getClientRects().length && captures.querySelector('.mc-val');
    const activeInstance = cache && state?.inst && (state.inst.dificil || Number.isInteger(state.inst.zona)) && !state.boss?.active;
    if (cache && !state?.inst?.dificil) {
      cache.hardKey = null;
      cache.hardMenu = null;
    }
    if (activeInstance && (shinyView || settings.open)) {
      if (state.inst.dificil) getHardMenu(cache, state);
      else getCatalog(cache);
    }
    const hunt = activeInstance ? identifyHunt(state, cache.catalog, cache.hardMenu) : null;
    mountPin(shinyView ? captures : null, hunt, activeInstance);
    if (hunt && settings.open) refreshGuarantees(cache, state, hunt);
    const now = window.srvNow?.() || Date.now();
    const displayedBall = document.querySelector('#cp-balls .cp-ball.sel')?.dataset.bola;
    const ball = selectBall(state, now, displayedBall);
    render(hunt, hunt ? readGuarantee(cache.data, hunt, ball) : null);
  }

  sync();
  window.setInterval(sync, 1_000);
})();
