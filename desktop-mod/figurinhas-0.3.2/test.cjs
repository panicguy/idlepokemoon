'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { test } = require('node:test');
const source = fs.readFileSync(path.join(__dirname, 'figurinhas-ponte.js'), 'utf8');
const mod = { exports: {} };
let clock = 100000;
vm.runInNewContext(source, {
  module: mod, setTimeout: (callback, delay) => { clock += delay; queueMicrotask(callback); },
  Date: { now: () => clock }, Promise, Error, JSON, Number, Set
});
const { criaTrocaFigurinhas } = mod.exports;
const host = value => JSON.parse(JSON.stringify(value));

function mock(initial, afterConfirm, faults = {}) {
  const albums = structuredClone(initial);
  const names = ['Secundária', 'Main'];
  let table = false, invite = false, complete = false, version = 0;
  const sides = names.map(() => ({ items: [], trav: false, confirmed: false }));
  const calls = [];
  const state = i => ({
    nome: names[i],
    mesa: complete ? { fim: { ok: true, modo: 'cartas', at: 2, com: names[1-i], deu: sides[i], recebeu: sides[1-i] } } : table ? {
      status: 'active', modo: 'cartas', with: names[1 - i], ver: version,
      mine: { ...sides[i], items: [...sides[i].items] }, theirs: { ...sides[1-i], items: [...sides[1-i].items] }, max: { items: 30 }
    } : invite && i === 1 ? { invite: { modo: 'cartas', from: names[0], at: 1 } } : undefined
  });
  const service = criaTrocaFigurinhas({
    dados: { responde: async () => ({ ok: true, dados: names.map((nick,i) => ({ nick, contaId: 'a'+i, conectada: true })) }) },
    uuid: () => 'teste', progresso: () => {},
    confirma: async (p, plan, uniques) => {
      calls.push(['confirmacao', host(uniques)]);
      if (afterConfirm) afterConfirm(albums);
      return true;
    },
    async executa(i, op, arg) {
      calls.push([i, op]);
      const fault = faults.before?.(i, op, arg, calls);
      if (fault) return { ok: false, erro: fault };
      if (op === 'estado' || op === 'estado-servidor') return state(i);
      if (op === 'album') return { nome: names[i], cartas: { ...(complete && faults.staleAlbum ? initial[i] : albums[i]) } };
      if (op === 'convidar') invite = true;
      if (op === 'aceitar') table = true;
      if (op === 'cancelar' || op === 'recusar') { table = false; invite = false; }
      if (op === 'ofertar') sides[i].items.push({ key: 'albc:' + arg.carta, qty: 1 });
      if (op === 'travar') sides[i].trav = true;
      if (op === 'confirmar') {
        sides[i].confirmed = true;
        if (sides.every(s => s.confirmed)) {
          for (const [index, side] of sides.entries()) {
            for (const { key } of side.items) {
              const carta = key.slice(5);
              assert.ok(albums[index][carta] > 0);
              if (--albums[index][carta] === 0) delete albums[index][carta];
              albums[1-index][carta] = (albums[1-index][carta] || 0) + 1;
            }
          }
          complete = true;
        }
      }
      version++;
      if (faults.after?.(i, op, arg, calls)) return { ok: false, erro: 'Resposta perdida' };
      return true;
    }
  });
  return { service, albums, calls };
}

const initial = [{ a: 1, b: 2, c: 3, d: 0, e: 1 }, { c: 1, f: 1, g: 3, e: 1 }];
test('padrão envia somente repetidas faltantes', async () => {
  const { service } = mock(initial);
  assert.deepEqual(host((await service.troca(0,1,false)).plano), [['b'], []]);
});
test('opção acrescenta únicas faltantes e identifica as últimas cópias', async () => {
  const { service } = mock(initial);
  const result = await service.troca(0,1,false,undefined,true);
  assert.deepEqual(host(result.plano), [['a','b'], []]);
  assert.deepEqual(host(result.unicas), [['a'], []]);
});
test('sentido inverso continua restrito às repetidas', async () => {
  const { service } = mock(initial);
  const result = await service.troca(0,1,true,undefined,true);
  assert.deepEqual(host(result.plano), [['a','b'], ['g']]);
});
test('mudança de opção exige nova prévia', async () => {
  const { service, calls } = mock(initial);
  const preview = await service.troca(0,1,false,undefined,true);
  await assert.rejects(service.troca(0,1,false,preview.assinatura,false), /nova prévia/);
  assert.ok(!calls.some(call => call[1] === 'convidar'));
});
test('duplicata que passa a última cópia durante a confirmação é bloqueada', async () => {
  const { service, calls } = mock(initial, albums => { albums[0].b = 1; });
  const preview = await service.troca(0,1,false,undefined,true);
  await assert.rejects(service.troca(0,1,false,preview.assinatura,true), /álbum mudou/);
  assert.ok(!calls.some(call => call[1] === 'convidar'));
});
test('troca simulada conclui e verifica última cópia removida do álbum', async () => {
  const { service, albums, calls } = mock(initial);
  const preview = await service.troca(0,1,false,undefined,true);
  const result = await service.troca(0,1,false,preview.assinatura,true);
  assert.match(result.mensagem, /Troca conferida nos álbuns/);
  assert.deepEqual(albums[0], { b: 1, c: 3, d: 0, e: 1 });
  assert.equal(albums[1].a,1);
  assert.equal(albums[1].b,1);
  assert.deepEqual(calls.find(call => call[0] === 'confirmacao')[1], [['a'],[]]);
});
test('limite do lote é 30', async () => {
  const { service } = mock([Object.fromEntries(Array.from({length: 35}, (_,i) => ['c'+i,1])), {}]);
  const preview = await service.troca(0,1,false,undefined,true);
  assert.equal(preview.plano[0].length,30);
});

test('oferta recusada temporariamente é repetida com mesa intacta', async () => {
  let refused = false;
  const { service, calls } = mock(initial, undefined, {
    before(i, op) {
      if (op === 'ofertar' && !refused) { refused = true; return 'Aguarde um pouco'; }
    }
  });
  const preview = await service.troca(0,1,false,undefined,true);
  const result = await service.troca(0,1,false,preview.assinatura,true);
  assert.match(result.mensagem, /Troca conferida/);
  assert.equal(calls.filter(c => c[1] === 'ofertar').length, 3);
});
test('oferta aplicada com resposta perdida não é duplicada', async () => {
  let refused = false;
  const { service, calls } = mock(initial, undefined, {
    after(i, op) {
      if (op === 'ofertar' && !refused) { refused = true; return true; }
    }
  });
  const preview = await service.troca(0,1,false,undefined,true);
  const result = await service.troca(0,1,false,preview.assinatura,true);
  assert.match(result.mensagem, /Troca conferida/);
  assert.equal(calls.filter(c => c[1] === 'ofertar').length, 2);
});
test('recusa persistente informa erro original, cancela e libera nova prévia', async () => {
  const { service, calls } = mock(initial, undefined, {
    before(i, op) {
      if (op === 'ofertar') return 'Figurinha indisponível';
      if (i === 1 && op === 'cancelar') return 'Resposta temporária';
    }
  });
  const preview = await service.troca(0,1,false,undefined,true);
  await assert.rejects(service.troca(0,1,false,preview.assinatura,true), /Figurinha indisponível/);
  assert.ok(calls.some(c => c[0] === 0 && c[1] === 'cancelar'));
  assert.ok((await service.troca(0,1,false,undefined,true)).assinatura);
});
test('segunda confirmação recusada uma vez é repetida se a oferta segue travada', async () => {
  let refused = false;
  const { service, calls } = mock(initial, undefined, {
    before(i, op) {
      if (i === 1 && op === 'confirmar' && !refused) { refused = true; return 'Aguarde a revisão'; }
    }
  });
  const preview = await service.troca(0,1,false,undefined,true);
  const result = await service.troca(0,1,false,preview.assinatura,true);
  assert.match(result.mensagem, /Troca conferida/);
  assert.equal(calls.filter(c => c[0] === 1 && c[1] === 'confirmar').length, 2);
});
test('segunda confirmação aplicada com resposta perdida usa recibos quando álbuns atrasam', async () => {
  const { service, calls } = mock(initial, undefined, {
    staleAlbum: true,
    after(i, op) { return i === 1 && op === 'confirmar'; }
  });
  const preview = await service.troca(0,1,false,undefined,true);
  const result = await service.troca(0,1,false,preview.assinatura,true);
  assert.match(result.mensagem, /recibos do servidor/);
  assert.equal(calls.filter(c => c[0] === 1 && c[1] === 'confirmar').length, 1);
});
test('segunda confirmação recusada sempre fecha mesa ainda sem confirmação final', async () => {
  const { service, calls } = mock(initial, undefined, {
    before(i, op) {
      if (i === 1 && op === 'confirmar') return 'Confirmação indisponível';
    }
  });
  const preview = await service.troca(0,1,false,undefined,true);
  await assert.rejects(service.troca(0,1,false,preview.assinatura,true), /Confirmação indisponível.*mesa foi encerrada/);
  assert.ok(calls.some(c => c[1] === 'cancelar'));
  assert.ok((await service.troca(0,1,false,undefined,true)).assinatura);
});
test('troca completa de 30 cartas únicas e 30 repetidas no sentido inverso', async () => {
  const donor = Object.fromEntries(Array.from({length: 35}, (_, i) => ['d'+i, 1]));
  const receiver = Object.fromEntries(Array.from({length: 35}, (_, i) => ['r'+i, 2]));
  const { service, albums, calls } = mock([donor, receiver]);
  const preview = await service.troca(0,1,true,undefined,true);
  assert.equal(preview.plano[0].length, 30);
  assert.equal(preview.plano[1].length, 30);
  const result = await service.troca(0,1,true,preview.assinatura,true);
  assert.match(result.mensagem, /Troca conferida/);
  assert.equal(calls.filter(c => c[1] === 'ofertar').length, 60);
  assert.equal(Object.keys(albums[0]).filter(c => c.startsWith('d')).length, 5);
});
