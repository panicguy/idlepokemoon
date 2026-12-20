'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');

const root = path.join(process.env.LOCALAPPDATA, 'Programs', 'idle-poke-moon');
const exePath = path.join(root, 'Idle Poke Moon.exe');
const asarPath = path.join(root, 'resources', 'app.asar');
const profilePath = path.join(process.env.APPDATA, 'IdlePokeMoon', 'automacoes.json');
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
const expected = {
  'src/main/figurinhas-ponte.js': ['d7b822bd7595268e5c7d20c8fb8f00b39660eb442989af95ea4f60c02f7e8f19', '2ced4b3be8a8a7fdc39f2a6be726d12052204528aa19c8618b0d3948de31952c', '57305a95e6bb822ce158efe6303400efb13ca1ec6acb34c8837d55da17b2997a'],
  'src/main/figurinhas-integracao.js': ['aa98baf022c6ebde067e07c880f282e9e817973eff064612cbbfe81302a1ec18', '943208771b06f8554f045c9d2ab1736bd8f3363513ed43acaecb789cf147d423'],
  'src/main/janela/contas.js': ['6af75a1a7ba5e2d02cc8f9df89eb4c9d5a5dba98552b4d126d42e1a056a63531', 'eef84c55350af8aec450959e1c0fbddb8bf8694bc5d601effb31927ee9bf7e9f'],
};
const verify = process.argv.includes('--verificar');

function hubFechado() {
  const lista = execFileSync('tasklist.exe', ['/FI', 'IMAGENAME eq Idle Poke Moon.exe', '/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true });
  assert.ok(!lista.toLowerCase().includes('"idle poke moon.exe"'), 'Feche completamente o Hub antes de instalar.');
}

function prepara() {
  const original = fs.readFileSync(asarPath);
  const exeOriginal = fs.readFileSync(exePath);
  const rawHeader = original.subarray(16, 16 + original.readUInt32LE(12));
  const header = JSON.parse(rawHeader);
  const base = 8 + original.readUInt32LE(4);
  function entry(name) {
    let result = header;
    for (const part of name.split('/')) result = result.files[part];
    return result;
  }
  function read(name) {
    const file = entry(name);
    return original.subarray(base + Number(file.offset), base + Number(file.offset) + file.size);
  }
  assert.equal(JSON.parse(read('package.json')).version, '0.5.0', 'Versão do Hub incompatível.');
  for (const [name, digest] of Object.entries(expected)) {
    assert.ok(digest.includes(hash(read(name))), 'O módulo instalado mudou: ' + name);
  }
  const changes = new Map(Object.keys(expected).slice(0, 2).map(name => [name, fs.readFileSync(path.join(__dirname, path.basename(name)))]));
  const contas = 'src/main/janela/contas.js';
  const marker = "dataset.kjdFigurinhas = '2'";
  const source = read(contas).toString('utf8');
  if (source.includes(marker)) {
    assert.equal(source.split(marker).length, 2);
    changes.set(contas, Buffer.from(source.replace(marker, "dataset.kjdFigurinhas = '3'")));
  } else assert.ok(source.includes("dataset.kjdFigurinhas = '3'"));
  for (const [name, data] of changes) new vm.Script(data.toString('utf8'), { filename: name });
  let offset = 0;
  const chunks = [];
  function pack(files, prefix = '') {
    for (const [name, file] of Object.entries(files)) {
      const rel = prefix + name;
      if (file.files) { pack(file.files, rel + '/'); continue; }
      if (file.unpacked || file.link) continue;
      const data = changes.get(rel) ?? read(rel);
      if (file.integrity) assert.equal(hash(read(rel)), file.integrity.hash, 'Integridade anterior: ' + rel);
      file.offset = String(offset);
      file.size = data.length;
      if (changes.has(rel)) {
        const blockSize = 4194304;
        const blocks = [];
        for (let i = 0; i < data.length; i += blockSize) blocks.push(hash(data.subarray(i, i + blockSize)));
        file.integrity = { algorithm: 'SHA256', hash: hash(data), blockSize, blocks };
      }
      offset += data.length;
      chunks.push(data);
    }
  }
  pack(header.files);
  const json = Buffer.from(JSON.stringify(header));
  const padded = Math.ceil((4 + json.length) / 4) * 4;
  const pickle = Buffer.alloc(4 + padded);
  const size = Buffer.alloc(8);
  pickle.writeUInt32LE(padded, 0);
  pickle.writeUInt32LE(json.length, 4);
  json.copy(pickle, 8);
  size.writeUInt32LE(4, 0);
  size.writeUInt32LE(pickle.length, 4);
  const asar = Buffer.concat([size, pickle, ...chunks]);
  const exe = Buffer.from(exeOriginal);
  const oldHash = Buffer.from(hash(rawHeader));
  const position = exe.indexOf(oldHash);
  assert.ok(position >= 0 && exe.indexOf(oldHash, position + 1) === -1, 'Referência de integridade do Hub ausente.');
  Buffer.from(hash(json)).copy(exe, position);
  assert.ok(exe.includes(Buffer.from(hash(asar.subarray(16, 16 + asar.readUInt32LE(12))))));

  const rawProfile = fs.readFileSync(profilePath);
  const scripts = JSON.parse(rawProfile.toString('utf8').replace(/^\uFEFF/, ''));
  const url = 'https://raw.githubusercontent.com/panicguy/idlepokemoon/main/PokeMoon-Troca-Figurinhas.user.js';
  const matches = scripts.filter(s => s.url === url);
  assert.equal(matches.length, 1, 'Cadastro de Figurinhas ausente ou duplicado.');
  const script = matches[0];
  assert.ok(['0.2.0', '0.3.0', '0.3.1', '0.3.2'].includes(script.meta.version[0]), 'A versão do userscript instalado mudou.');
  const code = fs.readFileSync(path.join(__dirname, 'PokeMoon-Troca-Figurinhas.user.js'), 'utf8');
  new vm.Script(code);
  assert.match(code, /@version\s+0\.3\.2\b/);
  script.code = code;
  script.meta.version = ['0.3.2'];
  script.meta.description = ['Troca figurinhas repetidas ou únicas selecionadas entre contas do Hub.'];
  const profile = Buffer.from(JSON.stringify(scripts, null, 2));
  console.log('Pacote do Hub e cadastro de Figurinhas validados. ' + scripts.length + ' cadastros preservados.');
  return [
    { target: asarPath, original, next: asar, name: 'app.asar' },
    { target: exePath, original: exeOriginal, next: exe, name: 'Idle Poke Moon.exe' },
    { target: profilePath, original: rawProfile, next: profile, name: 'automacoes.json' }
  ];
}

function instala(files) {
  const backup = path.join(__dirname, 'backup-' + new Date().toISOString().replace(/[:.]/g, '-'));
  fs.mkdirSync(backup);
  const committed = [];
  const staged = [];
  try {
    for (const file of files) {
      fs.writeFileSync(path.join(backup, file.name), file.original, { flag: 'wx' });
      const temp = file.target + '.figurinhas-0.3.2.tmp';
      fs.writeFileSync(temp, file.next, { flag: 'wx' });
      staged.push({ ...file, temp });
    }
    hubFechado();
    for (const file of staged) assert.equal(hash(fs.readFileSync(file.target)), hash(file.original), 'Arquivo alterado durante preparação: ' + file.name);
    for (const file of staged) {
      fs.renameSync(file.temp, file.target);
      committed.push(file);
    }
    for (const file of committed) assert.equal(hash(fs.readFileSync(file.target)), hash(file.next), file.name);
  } catch (error) {
    for (const file of committed.reverse()) {
      try {
        const restore = file.target + '.figurinhas-restore.tmp';
        fs.writeFileSync(restore, file.original, { flag: 'wx' });
        fs.renameSync(restore, file.target);
      } catch (rollbackError) {
        console.error('Restauração manual necessária para ' + file.target + ': ' + rollbackError.message);
      }
    }
    throw error;
  } finally {
    for (const file of staged) if (fs.existsSync(file.temp)) fs.unlinkSync(file.temp);
    console.log('Backup: ' + backup);
  }
  console.log('Figurinhas 0.3.2 instalada. Abra o Hub novamente.');
}

try {
  if (!verify) hubFechado();
  const files = prepara();
  if (verify) console.log('Verificação concluída. Nenhum arquivo instalado foi modificado.');
  else instala(files);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
