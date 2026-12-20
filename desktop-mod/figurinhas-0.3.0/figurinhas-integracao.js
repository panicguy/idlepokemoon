'use strict';

function integraFigurinhas({ contas, pagina, bloqueado, win, origemJogo, dados, BrowserWindow, mostraJanela, criaTroca, agente, uuid }) {
  const previas = new Map();
  function valida(slot, wc) {
    if (!wc || wc.isDestroyed() || win.isDestroyed() || bloqueado() || contas[slot]?.webContents !== wc || pagina[slot] !== 'jogo') return false;
    const url = new URL(wc.getURL());
    return url.origin === origemJogo && url.pathname === '/play';
  }

  const pendentes = new Set();
  let andamento;
  const servico = criaTroca({
    dados, uuid,
    async executa(slot, op, arg) {
      const wc = contas[slot]?.webContents;
      if (!valida(slot, wc)) throw Error('Abra as duas contas no modo Jogo.');
      return wc.executeJavaScript('(' + agente.toString() + ')(); window.__kjdFigurinhas(' +
        JSON.stringify(op) + ',' + JSON.stringify(arg) + ')', false);
    },
    confirma(par, plano, unicas) {
      return mostraJanela({ BrowserWindow, owner: win, origem: par[0].nome, destino: par[1].nome, confirmar: true,
        detail: 'Troca de figurinhas em segundo plano\n\n' + plano.map((cartas, i) =>
          par[i].nome + ' envia ' + cartas.length + ' para ' + par[1 - i].nome +
          (unicas[i].length ? '\nÚltimas cópias: ' + unicas[i].join(', ') + '. Essas figurinhas sairão do álbum de ' + par[i].nome + '.' : '')).join('\n') });
    },
    progresso(texto) { andamento?.({ progresso: texto }); },
  });

  return async function recebe(slot, wc, caminho) {
    if (!valida(slot, wc) || pendentes.has(slot)) return;
    const partes = /^(revisar|executar)\/([0-2])\/([0-2])\/([01])(?:\/([01]))?$/.exec(caminho);
    if (caminho !== 'contas' && !partes) return;
    const retorna = async (detail) => {
      if (!valida(slot, wc)) return;
      await wc.executeJavaScript('window.dispatchEvent(new CustomEvent("kjd-figurinhas-retorno",{detail:' +
        JSON.stringify(detail) + '}))', false).catch(() => {});
    };
    pendentes.add(slot);
    try {
      if (caminho === 'contas') {
        previas.delete(slot);
        const lista = await servico.contas();
        const conectadas = lista.filter((c) => valida(c.slot, contas[c.slot]?.webContents));
        await retorna({ contas: conectadas, slotPainel: slot, mensagem: conectadas.length >= 2
          ? 'Escolha quem envia e quem recebe.' : 'Abra duas contas conectadas no modo Jogo.' });
        return;
      }
      const origem = Number(partes[2]);
      const destino = Number(partes[3]);
      const idaVolta = partes[4] === '1';
      const enviarUnicas = partes[5] === '1';
      const chavePar = partes.slice(2).join('/');
      if (origem === destino) throw Error('Selecione contas diferentes.');
      const previa = previas.get(slot);
      previas.delete(slot);
      if (partes[1] === 'revisar') {
        const r = await servico.troca(origem, destino, idaVolta, undefined, enviarUnicas);
        if (r.assinatura) previas.set(slot, { chavePar, assinatura: r.assinatura, vence: Date.now() + 120000, wc });
        await retorna({ mensagem: r.mensagem, plano: r.plano?.map((cartas, i) => ({ nome: r.par[i].nome, cartas, unicas: r.unicas[i] })) });
        return;
      }
      if (!previa || previa.wc !== wc || previa.chavePar !== chavePar || previa.vence < Date.now()) throw Error('Gere uma nova prévia da troca.');
      if (andamento) throw Error('Já existe uma troca em andamento no Hub.');
      andamento = retorna;
      try {
        const r = await servico.troca(origem, destino, idaVolta, previa.assinatura, enviarUnicas);
        await retorna({ mensagem: r.mensagem });
      } finally {
        andamento = null;
      }
    } catch (erro) {
      await retorna({ mensagem: erro.message || 'Não foi possível consultar a troca.' });
    } finally {
      pendentes.delete(slot);
    }
  };
}

module.exports = { integraFigurinhas };
