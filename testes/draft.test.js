'use strict';
const test = require('node:test'), ok = require('node:assert/strict'); const { Draft } = require('../src/draft');
const nome = (id) => ({ Zed: 'Zed', Ahri: 'Ahri' }[id] || id), sel = (o = {}) => ({ aram: false, banindo: false, fechado: false, aliados: [], inimigos: [], meu: null, ...o }), bans = { bans: [{ nome: 'Zed', porque: 'vence Katarina em 54%' }] };
const textos = (l) => l.map((x) => x.texto);
test('sugere o banimento uma vez só', () => {
  const d = new Draft(nome); ok.equal(d.passo(sel(), { dicas: bans }).length, 0); ok.deepEqual(textos(d.passo(sel({ banindo: true }), { dicas: bans })), ['Hora de banir! Minha sugestão é Zed, que vence Katarina em 54 por cento.']); ok.equal(d.passo(sel({ banindo: true }), { dicas: bans }).length, 0);
  d.zerar(); ok.match(textos(d.passo(sel({ banindo: true }), { dicas: { bans: [{ nome: 'Ahri', porque: 'banido em 31%' }] } }))[0], /Ahri, banido em 31 por cento das partidas/);
});
test('rival de rota: espera confirmar, diz a certeza e corrige', () => {
  const d = new Draft(nome), s = sel({ inimigos: ['Zed'] }), z = { rivais: [{ id: 'Zed', p: .82 }], duelo: 'ruim' }; ok.equal(d.passo(s, z).length, 0); ok.match(textos(d.passo(s, z))[0], /rival de rota deve ser Zed, com 80 por cento.*difícil/); ok.equal(d.passo(s, z).length, 0);
  const a = { rivais: [{ id: 'Ahri', p: .9 }] }; d.passo(s, a); ok.match(textos(d.passo(s, a))[0], /^Mudei o palpite.*Ahri/); ok.equal(d.passo(s, { rivais: [{ id: 'Zed', p: .4 }] }).length, 0);
});
test('dano do outro time só com os cinco na tela, e nada em ARAM', () => {
  const d = new Draft(nome), cinco = ['a', 'b', 'c', 'd', 'e']; ok.equal(d.passo(sel({ inimigos: cinco.slice(1) }), { analise: { magInimigo: .8 } }).length, 0); ok.match(textos(d.passo(sel({ inimigos: cinco }), { analise: { magInimigo: .8 } }))[0], /resistência mágica/); ok.equal(new Draft(nome).passo(sel({ aram: true, banindo: true, inimigos: cinco }), { dicas: bans, analise: { magInimigo: .8 } }).length, 0);
});
