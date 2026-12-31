'use strict'; const t = require('node:test'), ok = require('assert/strict'), { arrastar, escalaDe } = require('../src/arrasto');
const ini = { x: 1000, y: 100, escala: 1, alto: 260 }, tela = { x: 0, y: 0, width: 1920, height: 1080 }, cartao = (r, alto = 260) => ({ e: r.x + 46 * r.escala, d: r.x + 346 * r.escala, c: r.y + 6 * r.escala, b: r.y + (6 + alto) * r.escala });
const perto = (a, b) => ok.ok(Math.abs(a - b) <= 1.5, `${a} e ${b}`);
t('mover leva o painel junto com o mouse, sem mudar o tamanho', () => { ok.deepEqual(arrastar('mover', ini, -200, 50, tela), { escala: 1, x: 800, y: 150, width: 356, height: 460 }); });
t('o painel não sai da tela', () => { const r = cartao(arrastar('mover', ini, 9999, -9999, tela)); perto(r.d, 1920); perto(r.c, 0); });
t('cada canto aumenta e diminui, e o canto oposto fica parado', () => {
  const a = cartao({ ...ini }); for (const [q, x, y] of [['se', 1, 1], ['ne', 1, -1], ['so', -1, 1], ['no', -1, -1]]) for (const k of [60, -60]) {
    const r = arrastar(q, ini, x * k, y * k, tela), c = cartao(r); ok.equal(r.escala > 1, k > 0); if (q.includes('e')) perto(c.e, a.e); else perto(c.d, a.d); if (q.startsWith('s')) perto(c.c, a.c); else perto(c.b, a.b); }
});
t('o tamanho tem mínimo e máximo', () => { ok.equal(arrastar('se', ini, 5000, 5000, null).escala, 1.8); ok.equal(arrastar('se', ini, -5000, -5000, null).escala, .6); ok.equal(escalaDe('x'), 1); ok.equal(escalaDe(9), 1.8); });
