'use strict';
const test = require('node:test'), ok = require('node:assert/strict');
const { podeSozinho } = require('../src/versoes');
const B = { ligado: undefined, nova: { versao: '1.0.1', estado: 'nova' }, fase: 'esperando', jogando: false, aberto: 5000, foco: true, tentou: null };
test('atualiza sozinho ao abrir o app ou com ele sem uso', () => {
  ok.equal(podeSozinho(B), true); ok.equal(podeSozinho({ ...B, aberto: 3600000, foco: false }), true); ok.equal(podeSozinho({ ...B, fase: 'travado' }), true);
});
test('não atualiza no meio do uso, da seleção ou da partida, nem repete a mesma versão', () => {
  for (const x of [{ aberto: 3600000 }, { fase: 'selecao' }, { fase: 'carregando' }, { fase: 'partida' }, { jogando: true }, { ligado: false }, { tentou: '1.0.1' }, { nova: null }, { nova: { versao: '1.0.1', estado: 'baixando' } }, { nova: { versao: '1.0.1', estado: 'erro' } }]) ok.equal(podeSozinho({ ...B, ...x }), false, JSON.stringify(x));
  ok.equal(podeSozinho({ ...B, tentou: '1.0.0' }), true);
});
