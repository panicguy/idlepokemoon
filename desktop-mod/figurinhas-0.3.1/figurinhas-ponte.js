'use strict';

function agente() {
  if (window.__kjdFigurinhas) return;
  let sessao;
  const estado = () => ({ nome: K?.player?.name, mesa: K?.trade });
  const igual = (a, b) => typeof a === 'string' && a.toLowerCase() === b.toLowerCase();
  async function acaoJogo(op, dados) {
    const original = window.showStatusToast;
    let erro = '';
    const captura = function (texto, ...args) {
      if (typeof texto === 'string') erro = texto;
      return original.call(this, texto, ...args);
    };
    if (typeof original === 'function') window.showStatusToast = captura;
    try {
      const resposta = await Y(op, dados);
      const falha = resposta?.err || resposta?.ok === false;
      return { ok: !!resposta && !falha, erro: typeof resposta?.err === 'string' ? resposta.err : erro };
    } catch (e) {
      return { ok: false, erro: e.message };
    } finally {
      if (window.showStatusToast === captura) window.showStatusToast = original;
    }
  }
  async function leitura(caminho, token, ms) {
    const url = new URL(caminho, location.origin);
    url.searchParams.set('token', token);
    const signal = AbortSignal.timeout(ms);
    let r = await fetch(url, { cache: 'no-store', signal });
    if (r.status === 421) {
      const dono = r.headers.get('X-Pokeidle-Dono');
      if (/^\d+$/.test(dono || '')) {
        r = await fetch(url, { headers: { 'X-Pokeidle-P': dono }, cache: 'no-store', signal });
      }
    }
    if (!r.ok) throw Error('Consulta ao jogo indisponível (HTTP ' + r.status + ').');
    return r.json();
  }
  window.__kjdFigurinhas = async (op, arg) => {
    const { nome, mesa: local } = estado();
    if (!nome || typeof Y !== 'function' || !window.TrocaCartas) throw Error('Abra a conta no modo Jogo.');
    if (op === 'estado') return { nome, mesa: local };
    if (op === 'estado-servidor') {
      const token = q;
      const atual = sessao;
      const { state } = await leitura('/api/state', token, 5000);
      if (!state || !igual(state.player?.name, nome) || token !== q) throw Error('A sessão da conta mudou.');
      if (atual && atual === sessao && atual.id === arg.id) {
        atual.snapshot = { mesa: state.trade, hora: Date.now() };
      }
      return { nome, mesa: state.trade, servidor: true, fimSessao: atual === sessao && atual?.id === arg.id ? atual.fim : undefined };
    }
    if (op === 'album') {
      const { c } = await leitura('/api/album', q, 12000);
      if (!c || typeof c !== 'object' || Array.isArray(c)) throw Error('Formato do álbum desconhecido.');
      return { nome, cartas: c };
    }
    if (op === 'limpar') {
      if (sessao?.id === arg.id) {
        const atual = sessao;
        const mesa = atual.snapshot?.mesa;
        atual.limpar();
        if (arg.mostrar && mesa?.modo === 'cartas' && mesa.status === 'active' && igual(mesa.with, atual.par)) {
          window.TrocaCartas.atualizar(mesa);
          window.TrocaCartas.abrir?.();
        } else if (arg.mostrar && mesa?.invite?.modo === 'cartas' && igual(mesa.invite.from, atual.par)) {
          window.TrocaCartas.convite(mesa.invite);
        }
      }
      return;
    }
    if (op === 'armar') {
      if (sessao || !igual(nome, arg.nome)) throw Error('Já existe uma troca ou convite nesta conta.');
      if (local?.status === 'active' || local?.invite) {
        const token = q;
        const { state } = await leitura('/api/state', token, 5000);
        if (!state || !igual(state.player?.name, nome) || token !== q || state.trade?.status === 'active' || state.trade?.invite) {
          throw Error('Já existe uma troca ou convite nesta conta.');
        }
      }
      const ui = window.TrocaCartas;
      const originais = { convite: ui.convite, atualizar: ui.atualizar, fechou: ui.fechou };
      const atual = { ...arg, token: q };
      sessao = atual;
      ui.convite = function (convite) {
        if (convite?.modo !== 'cartas' || !igual(convite.from, atual.par)) return originais.convite.call(this, convite);
      };
      ui.atualizar = function (troca) {
        if (troca?.modo !== 'cartas' || !igual(troca.with, atual.par)) return originais.atualizar.call(this, troca);
        atual.viuMesa = true;
      };
      ui.fechou = function (troca) {
        if (!atual.viuMesa || troca?.fim?.modo !== 'cartas' || !igual(troca.fim.com, atual.par)) return originais.fechou.call(this, troca);
        atual.fim = troca.fim;
      };
      atual.limpar = () => {
        clearTimeout(timer);
        Object.assign(ui, originais);
        sessao = null;
      };
      let timer = setTimeout(atual.limpar, 600000);
      return true;
    }
    if (!sessao || sessao.id !== arg.id || sessao.token !== q || !igual(nome, sessao.nome)) throw Error('A sessão da conta mudou.');
    const snapshot = sessao.snapshot;
    const mesa = arg.servidor && snapshot && Date.now() - snapshot.hora < 5000 ? snapshot.mesa : local;
    if (op === 'convidar' && mesa?.status !== 'active' && !mesa?.invite) {
      return acaoJogo('tradeInvite', { name: sessao.par, modo: 'cartas' });
    }
    if (op === 'aceitar' && mesa?.invite?.modo === 'cartas' && igual(mesa.invite.from, sessao.par) && mesa.invite.at === arg.at) {
      return acaoJogo('tradeAccept', { modo: 'cartas', at: arg.at });
    }
    if (op === 'recusar' && mesa?.invite?.modo === 'cartas' && igual(mesa.invite.from, sessao.par) && mesa.invite.at === arg.at) {
      return acaoJogo('tradeDecline', {});
    }
    if (mesa?.status !== 'active' || mesa.modo !== 'cartas' || !igual(mesa.with, sessao.par) || Number(mesa.ver) !== Number(arg.ver)) {
      throw Error('A mesa de troca mudou.');
    }
    if (op === 'ofertar' && /^[a-z0-9][a-z0-9.-]{0,63}$/i.test(arg.carta)) {
      return acaoJogo('tradeOffer', { item: { cat: 'item', key: 'albc:' + arg.carta, qty: 1 } });
    }
    if (op === 'travar') return acaoJogo('tradeLock', { ver: arg.ver });
    if (op === 'confirmar') return acaoJogo('tradeConfirm', { ver: arg.ver });
    if (op === 'cancelar') return acaoJogo('tradeCancel', {});
    throw Error('Ação de troca indisponível.');
  };
}

function criaTrocaFigurinhas({ dados, executa, confirma, progresso, uuid }) {
  const nomeIgual = (a, b) => typeof a === 'string' && a.toLowerCase() === b.toLowerCase();
  const descanso = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let ocupado = false;

  async function contas() {
    const r = await dados.responde({ tipo: 'contas' });
    if (!r.ok || !Array.isArray(r.dados)) throw Error('A lista de contas do Hub está indisponível.');
    const vistas = new Set();
    return r.dados.flatMap((c, slot) => {
      if (!c?.conectada || !c.contaId || !c.nick || vistas.has(String(c.contaId))) return [];
      vistas.add(String(c.contaId));
      return [{ slot, id: String(c.contaId), nome: c.nick }];
    });
  }

  async function aguarda(leitura, pronto, etapa, consultaServidor, prazo = 18000) {
    const inicio = Date.now();
    const limite = inicio + prazo;
    let proximaConsulta = inicio + 1500;
    do {
      const valor = await leitura().catch(() => null);
      if (valor && pronto(valor)) return valor;
      if (consultaServidor && Date.now() >= proximaConsulta) {
        const atualizado = await consultaServidor().catch(() => null);
        if (atualizado && pronto(atualizado)) return atualizado;
        proximaConsulta = Date.now() + 3000;
      }
      await descanso(consultaServidor ? 350 : 2000);
    } while (Date.now() < limite);
    throw Error('O jogo não confirmou no prazo: ' + etapa + '.');
  }

  async function troca(origem, destino, idaVolta, previsto, enviarUnicas = false) {
    if (ocupado) throw Error('Já existe uma troca em andamento no Hub.');
    ocupado = true;
    const id = uuid();
    let segundaConfirmacao = false;
    let mostrarMesa = false;
    let convidou = false;
    let tentouAceitar = false;
    let etapa = 'preparar as contas';
    try {
      const lista = await contas();
      const par = [origem, destino].map((slot) => lista.find((c) => c.slot === slot));
      if (origem === destino || par.some((c) => !c)) throw Error('Selecione duas contas conectadas no Hub.');
      const call = (i, op, arg) => executa(par[i].slot, op, { ...arg, id });
      const emAmbas = (op) => Promise.all(par.map((_, i) => call(i, op)));
      const albuns = async () => {
        const res = await emAmbas('album');
        if (res.some((a, i) => !nomeIgual(a.nome, par[i].nome))) throw Error('A conta carregada mudou.');
        return res.map((a) => a.cartas);
      };
      if (!previsto) {
        const sessoes = await emAmbas('estado-servidor');
        if (sessoes.some((s, i) => !nomeIgual(s.nome, par[i].nome))) throw Error('A conta carregada mudou.');
        if (sessoes.some(({ mesa }) => mesa?.status === 'active' || mesa?.invite)) {
          throw Error('Há um convite ou uma mesa pendente nas contas selecionadas. Confira o Social antes de gerar outra prévia.');
        }
      }
      const originais = await albuns();
      const plano = originais.map((album, i) => i === 1 && !idaVolta ? [] : Object.keys(album).filter((carta) =>
        /^[a-z0-9][a-z0-9.-]{0,63}$/i.test(carta) && Number.isSafeInteger(album[carta]) &&
        album[carta] >= (i === 0 && enviarUnicas ? 1 : 2) &&
        (originais[1 - i][carta] === undefined || originais[1 - i][carta] === 0)).sort().slice(0, 15));
      const unicas = plano.map((cartas, i) => cartas.filter(carta => originais[i][carta] === 1));
      if (!plano.some((cartas) => cartas.length)) return { mensagem: enviarUnicas ? 'Nenhuma figurinha preenche lacunas entre essas contas.' : 'Nenhuma repetida preenche lacunas entre essas contas.' };
      const assinatura = JSON.stringify({ par, plano, idaVolta, enviarUnicas, unicas });
      if (!previsto) return { plano, unicas, assinatura, par, mensagem: 'Revise as figurinhas deste lote.' };
      if (previsto !== assinatura) throw Error('As contas ou figurinhas mudaram. Gere uma nova prévia.');
      if (!await confirma(par, plano, unicas)) return { mensagem: 'Troca cancelada.' };
      const atuais = await contas();
      if (par.some(({ slot, id, nome }) => !atuais.some((c) => c.slot === slot && c.id === id && c.nome === nome))) {
        throw Error('As contas do Hub mudaram.');
      }
      const recentes = await albuns();
      if (plano.some((cartas, i) => cartas.some((c) => !Number.isSafeInteger(recentes[i][c]) ||
        (unicas[i].includes(c) ? recentes[i][c] !== 1 : recentes[i][c] < 2) ||
        (recentes[1 - i][c] !== undefined && recentes[1 - i][c] !== 0)))) {
        throw Error('O álbum mudou. Gere uma nova prévia.');
      }

      const estaNaMesa = (s, i) => nomeIgual(s.nome, par[i].nome) && s.mesa?.status === 'active' &&
        s.mesa.modo === 'cartas' && nomeIgual(s.mesa.with, par[1 - i].nome);
      const recupera = (i, pronto) => aguarda(() => call(i, 'estado'), pronto, etapa, () => call(i, 'estado-servidor'));
      const mesa = (i, pronto = () => true) => recupera(i, (s) => estaNaMesa(s, i) && pronto(s.mesa));
      const dadosMesa = ({ mesa, servidor }) => ({ ver: mesa.ver, servidor });
      const aceitou = r => r === true || r?.ok === true;
      async function acao(i, op, arg) {
        const r = await call(i, op, arg);
        if (!aceitou(r)) throw Error('O jogo recusou a etapa: ' + etapa + (r?.erro ? '. ' + r.erro : '.'));
      }
      function oferta(lado, cartas) {
        const itens = lado?.items;
        return lado && !lado.gold && !lado.dia && Array.isArray(itens) && itens.length === cartas.length &&
          itens.every((item) => item.qty === 1) &&
          JSON.stringify(itens.map((item) => String(item.key).toLowerCase()).sort()) ===
          JSON.stringify(cartas.map((c) => 'albc:' + c.toLowerCase()).sort());
      }
      const fimAnterior = [];
      const correta = (m, i) => oferta(m.mine, plano[i]) && oferta(m.theirs, plano[1 - i]);
      const fechada = (m, i) => m.mine?.trav && m.theirs?.trav && correta(m, i);
      const fimCorreto = (s, i) => {
        const fim = s?.fimSessao ?? s?.mesa?.fim;
        const lado = l => ({ ...l, items: l?.items ?? [] });
        return nomeIgual(s?.nome, par[i].nome) && (fim?.ok === true || fim?.ok === 1) && fim.modo === 'cartas' &&
          nomeIgual(fim.com, par[1 - i].nome) && fim.at != null && fim.at !== fimAnterior[i] &&
          oferta(lado(fim.deu), plano[i]) && oferta(lado(fim.recebeu), plano[1 - i]);
      };
      async function mudaMesa(i, op, antes, depois, arg = {}) {
        let falha;
        for (let tentativa = 0; tentativa < 3; tentativa++) {
          const s = tentativa === 0 ? await mesa(i, m => antes(m) || depois(m)) :
            await aguarda(() => call(i, 'estado-servidor'), Boolean, etapa);
          if (!estaNaMesa(s, i)) throw Error('A mesa de troca foi encerrada durante ' + etapa + '.');
          if (depois(s.mesa)) return;
          if (!antes(s.mesa)) throw Error('A oferta mudou durante ' + etapa + '.');
          try {
            await acao(i, op, { ...arg, ...dadosMesa(s) });
            await mesa(i, depois);
            return;
          } catch (e) {
            falha = e;
            await descanso(1500 * (tentativa + 1));
          }
        }
        const final = await call(i, 'estado-servidor').catch(() => null);
        if (final && estaNaMesa(final, i) && depois(final.mesa)) return;
        throw falha;
      }
      async function encerraMesa() {
        if (!convidou) return true;
        for (let tentativa = 0; tentativa < 3; tentativa++) {
          const estados = await Promise.all(par.map((_, i) => call(i, 'estado-servidor').catch(() => null)));
          if (estados.every(s => s && s.mesa?.status !== 'active' && !s.mesa?.invite)) return true;
          // Cancelar somente a mesa de figurinhas criada para este par.
          const ordem = tentativa % 2 === 0 ? [1, 0] : [0, 1];
          const lado = ordem.find(i => estados[i] && tentouAceitar && estaNaMesa(estados[i], i));
          if (lado !== undefined) {
            await call(lado, 'cancelar', dadosMesa(estados[lado])).catch(() => false);
          } else if (estados[1]?.mesa?.invite?.modo === 'cartas' && nomeIgual(estados[1].mesa.invite.from, par[0].nome)) {
            await call(1, 'recusar', { at: estados[1].mesa.invite.at, servidor: estados[1].servidor }).catch(() => false);
          }
          await descanso(1200 * (tentativa + 1));
        }
        const finais = await Promise.all(par.map((_, i) => call(i, 'estado-servidor').catch(() => null)));
        return finais.every(s => s && s.mesa?.status !== 'active' && !s.mesa?.invite);
      }
      try {
        for (const [i, conta] of par.entries()) await acao(i, 'armar', { nome: conta.nome, par: par[1 - i].nome });
        for (const i of [0, 1]) {
          const { mesa } = await call(i, 'estado-servidor');
          if (mesa?.status === 'active' || mesa?.invite) throw Error('Já existe uma mesa ou convite. Confira a troca no Social.');
          fimAnterior[i] = mesa?.fim?.at;
        }
        etapa = 'entregar o convite a ' + par[1].nome;
        progresso('Enviando o convite de troca…');
        convidou = true;
        let falhaConvite;
        try { await acao(0, 'convidar', { servidor: true }); } catch (e) { falhaConvite = e; }
        const destino = await recupera(1, (s) => s.mesa?.invite?.modo === 'cartas' &&
          nomeIgual(s.mesa.invite.from, par[0].nome)).catch(e => { throw falhaConvite || e; });
        etapa = 'abrir a mesa de figurinhas';
        progresso('Abrindo a mesa de troca…');
        tentouAceitar = true;
        let falhaAceite;
        try { await acao(1, 'aceitar', { at: destino.mesa.invite.at, servidor: destino.servidor }); } catch (e) { falhaAceite = e; }
        for (const i of [0, 1]) {
          const aberta = await mesa(i).catch(e => { throw falhaAceite || e; });
          const max = Number(aberta.mesa.max?.items);
          if (max > 0 && plano[i].length > max) throw Error('O jogo aceita só ' + max + ' figurinhas por lado nesta mesa.');
        }
        for (const [i, cartas] of plano.entries()) {
          progresso('Incluindo figurinhas de ' + par[i].nome + '…');
          const colocadas = [];
          for (const carta of cartas) {
            etapa = 'adicionar figurinha ' + (colocadas.length + 1) + ' de ' + cartas.length + ' na oferta de ' + par[i].nome;
            const novas = [...colocadas, carta];
            await descanso(900);
            await mudaMesa(i, 'ofertar', m => !m.mine?.trav && oferta(m.mine, colocadas),
              m => !m.mine?.trav && oferta(m.mine, novas), { carta });
            colocadas.push(carta);
          }
        }
        progresso('Travando as ofertas revisadas…');
        for (const i of [0, 1]) {
          etapa = 'travar a oferta de ' + par[i].nome;
          await mudaMesa(i, 'travar', m => correta(m, i) && !m.mine?.trav, m => correta(m, i) && m.mine?.trav);
        }
        const consultaTravada = (i, primeiroConfirmou = false) => aguarda(
          () => call(i, 'estado-servidor'),
          (s) => estaNaMesa(s, i) && fechada(s.mesa, i) && (!primeiroConfirmou || s.mesa.theirs?.confirmed),
          etapa
        );
        async function resultado() {
          const estados = await Promise.all(par.map((_, i) => call(i, 'estado-servidor').catch(() => null)));
          const fechado = estados.every((s, i) => s && nomeIgual(s.nome, par[i].nome) && s.mesa?.status !== 'active' && !s.mesa?.invite);
          if (!fechado) return null;
          const agora = await albuns().catch(() => null);
          if (agora && plano.every((cartas, i) => cartas.every(c => agora[1 - i][c] === 1 && (agora[i][c] ?? 0) === recentes[i][c] - 1))) return 'álbuns';
          if (estados.every(fimCorreto)) return 'recibos do servidor';
          return null;
        }
        progresso('Aguardando a revisão final do jogo…');
        await descanso(2200);
        etapa = 'confirmar a oferta de ' + par[0].nome;
        progresso('Confirmando as duas ofertas…');
        await mudaMesa(0, 'confirmar', m => fechada(m, 0) && !m.mine?.confirmed, m => fechada(m, 0) && m.mine?.confirmed);
        etapa = 'confirmar a oferta de ' + par[1].nome;
        await descanso(2200);
        let segunda = await consultaTravada(1, true);
        segundaConfirmacao = true;
        let erroConfirmacao;
        for (let tentativa = 0; tentativa < 3; tentativa++) {
          try {
            await acao(1, 'confirmar', dadosMesa(segunda));
            break;
          } catch (e) {
            erroConfirmacao = e;
            await descanso(2200 * (tentativa + 1));
            segunda = await call(1, 'estado-servidor').catch(() => null);
            // Só repetir a confirmação se a mesma oferta ainda espera este lado.
            if (!segunda || !estaNaMesa(segunda, 1) || !fechada(segunda.mesa, 1) ||
              !segunda.mesa.theirs?.confirmed || segunda.mesa.mine?.confirmed) break;
          }
        }
        etapa = 'conferir os álbuns depois da troca';
        progresso('Conferindo os álbuns…');
        let verificado;
        try {
          verificado = await aguarda(resultado, Boolean, etapa, null, 45000);
        } catch (e) {
          throw erroConfirmacao || e;
        }
        return { mensagem: 'Troca conferida nos ' + verificado + '. ' + plano.map((cartas, i) => par[i].nome + ' enviou ' + cartas.length).join(' · ') + '.' };
      } catch (erro) {
        if (segundaConfirmacao) {
          const estados = await Promise.all(par.map((_, i) => call(i, 'estado-servidor').catch(() => null)));
          if (estados.every((s, i) => s && estaNaMesa(s, i) && fechada(s.mesa, i)) && !estados[1].mesa.mine?.confirmed) {
            if (await encerraMesa()) throw Error(erro.message + ' A mesa foi encerrada; revise o próximo lote.');
          }
          mostrarMesa = true;
          throw Error('O servidor não confirmou o resultado da troca. ' + erro.message + ' Confira os álbuns e o Social antes de repetir.');
        }
        const encerrou = await encerraMesa();
        mostrarMesa = !encerrou;
        throw Error(erro.message + (encerrou ? '' : ' Confira o convite ou a mesa no Social antes de repetir.'));
      } finally {
        await Promise.allSettled(par.map((_, i) => call(i, 'limpar', { mostrar: mostrarMesa })));
      }
    } finally {
      ocupado = false;
    }
  }
  return { contas, troca };
}

module.exports = { agente, criaTrocaFigurinhas };
