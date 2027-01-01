'use strict';
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { podeAtualizar } = require('../src/versoes');
test('a pessoa clica e atualiza fora da partida, e nunca da seleção até o fim dela', () => {
  for (const fase of ['esperando', 'travado']) ok.equal(podeAtualizar({ fase, jogando: false }), true, fase);
  for (const x of [{ fase: 'selecao' }, { fase: 'carregando' }, { fase: 'partida' }, { fase: 'esperando', jogando: true }]) ok.equal(podeAtualizar({ jogando: false, ...x }), false, JSON.stringify(x));
  ok.equal(podeAtualizar({ fase: 'partida', jogando: true, demo: true }), true);
});
test('nada no app instala uma versão sem clique', () => {
  const s = fs.readFileSync(path.join(__dirname, '../src/main.js'), 'utf8'); ok.doesNotMatch(s, /autoAtualizar(?!; delete)|sozinho\(/); ok.equal((s.match(/atualizarApp\(\)/g) || []).length, 3, 'só o botão, o aviso e a própria função');
});
