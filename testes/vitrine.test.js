'use strict'; // Itens em ordem de compra e ordem das habilidades da tela de seleção
const { test } = require('node:test'), ok = require('assert/strict'), { Motor } = require('../src/motor'), { Builds } = require('../src/builds'), { vitrine, ate18, prioridade } = require('../src/vitrine');
const dados = require('../dados/builds.json'), b = new Builds(dados), m = new Motor(require('../dados/catalogo.json'), b);
test('a ordem das habilidades vai até o nível 18, com 5 pontos em Q, W e E e 3 em R no 6, 11 e 16', () => {
  const l = ate18('QEWQQRQEQEREEWW'); ok.equal(l.length, 18); for (const [k, n] of [['Q', 5], ['W', 5], ['E', 5], ['R', 3]]) ok.equal(l.filter((x) => x === k).length, n); ok.equal(l[15], 'R'); ok.deepEqual(prioridade(l), ['Q', 'E', 'W']); ok.deepEqual(ate18('QEW'), []); ok.deepEqual(ate18(null), []);
});
test('todo campeão com build tem vitrine sem item repetido nem desconhecido', () => {
  let n = 0; for (const [c, p, e] of [['Katarina', 'mid', 'AP'], ['Jinx', 'adc', 'AD'], ['Leona', 'support', 'TANQUE'], ['LeeSin', 'jungle', 'AD'], ['Garen', 'top', 'AD']]) {
    const d = b.de(c, p); ok.ok(d, c); const v = vitrine(m, c, d, e); ok.ok(v.completos.length >= 3 && v.completos.length <= 6); ok.equal(new Set(v.completos).size, v.completos.length); for (const i of [...v.inicio, ...v.ordem, ...v.completos, ...v.situacionais]) ok.ok(m.item(i), c + ' ' + i); ok.ok(!v.situacionais.some((i) => v.completos.includes(i))); ok.equal(v.hab.icones.length, 4); n++;
  } ok.equal(n, 5); ok.equal(vitrine(m, 'Katarina', null, 'AP'), null);
});
