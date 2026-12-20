'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { test } = require('node:test');
const source = fs.readFileSync(path.join(__dirname, 'figurinhas-ponte.js'), 'utf8');
const mod = { exports: {} };
vm.runInNewContext(source, {
  module: mod, setTimeout: callback => queueMicrotask(callback),
  Date, Promise, Error, JSON, Number, Set
});
const { criaTrocaFigurinhas } = mod.exports;
const host = value => JSON.parse(JSON.stringify(value));

function mock(initial, afterConfirm) {
  const albums = structuredClone(initial);
  const names = ['Secundária', 'Main'];
  let table = false, invite = false, complete = false, version = 0;
  const sides = names.map(() => ({ items: [], trav: false, confirmed: false }));
  const calls = [];
  const state = i => ({
    nome: names[i],
    mesa: complete ? undefined : table ? {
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
      if (op === 'estado' || op === 'estado-servidor') return state(i);
      if (op === 'album') return { nome: names[i], cartas: { ...albums[i] } };
      if (op === 'convidar') invite = true;
      if (op === 'aceitar') table = true;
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
test('limite do lote permanece 30', async () => {
  const { service } = mock([Object.fromEntries(Array.from({length: 35}, (_,i) => ['c'+i,1])), {}]);
  const preview = await service.troca(0,1,false,undefined,true);
  assert.equal(preview.plano[0].length,30);
});
