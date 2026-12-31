'use strict'; // Curva de PDL das últimas duas semanas
const { test } = require('node:test'), ok = require('assert/strict'), { curva, total, eloDoTotal } = require('../src/pdl');
const agora = 1e12, H = 36e5, D = 864e5, jogo = (id, dias, venceu, fila = 'Ranqueada solo', seg = 1800) => ({ id, quando: agora - dias * D, seg, venceu, fila }), Q = { tier: 'GOLD', texto: 'Ouro II', pdl: 30 };
test('o elo volta do número', () => { for (const n of [0, 199, 1230, 1999, 2799]) ok.equal(total(eloDoTotal(n)), n); ok.equal(eloDoTotal(2950).texto, 'Mestre'); });
test('sem nada anotado: termina no PDL de agora, uma marca por ranqueada das 2 semanas', () => {
  const l = [jogo(1, 1, true), jogo(2, 2, false), jogo(3, 3, true), jogo(4, 4, true, 'ARAM'), jogo(5, 5, true, 'Ranqueada solo', 200), jogo(6, 20, true)], c = curva(l, 'solo', Q, [], {}, agora);
  ok.deepEqual([c.n, c.v, c.d], [3, 2, 1]); ok.deepEqual(c.pontos.map((x) => x.total), [1410, 1430, 1410, 1430]); ok.equal(c.pontos.at(-1).aprox, false); ok.ok(c.aprox && c.pontos[0].aprox); ok.equal(curva(l, 'flex', Q, [], {}, agora).n, 0); ok.equal(curva(l, 'solo', null, [], {}, agora), null);
});
test('o que o app anotou vale mais que a estimativa', () => {
  const l = [jogo(1, 1, true), jogo(2, 2, false), jogo(3, 3, true)], an = [{ t: agora - 2 * D + H, tier: 'GOLD', texto: 'Ouro II', pdl: 7, total: 1407 }], c = curva(l, 'solo', Q, an, { 1: 23 }, agora);
  ok.equal(c.pontos[2].total, 1407); ok.equal(c.pontos[2].aprox, false); ok.equal(c.pontos[3].exato, true); ok.equal(c.pontos[1].total, 1427); ok.equal(c.pontos[1].aprox, true);
});
