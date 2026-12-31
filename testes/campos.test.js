'use strict'; // Relógio de todos os campos do minimapa
const { test } = require('node:test'), ok = require('assert/strict'), { Campos, Leitor, IDS, ONDE } = require('../src/campos'), { Selva } = require('../src/selva');
const tudo = (v, mais = {}) => ({ ...Object.fromEntries(IDS.map((id) => [id, v])), ...mais });
test('campo feito dos dois lados: duas leituras sem o ícone ligam o relógio', () => {
  const c = new Campos(); c.ler(tudo('vivo'), 200); ok.equal(c.passo(200, 'ORDER', null).length, 0); const s = { 'CHAOS.azul': 'vazio', 'ORDER.lobos': 'vazio', 'rio.cima': 'cinza' };
  c.ler(tudo('vivo', s), 202); ok.equal(c.passo(202, 'ORDER', null).length, 0); c.ler(tudo('vivo', s), 204); const l = c.passo(204, 'ORDER', null); ok.deepEqual(l.map((x) => [x.id, x.em, x.meu]), [['ORDER.lobos', 132, true], ['CHAOS.azul', 297, false], ['rio.cima', 147, false]]);
});
test('ícone coberto, falha de uma leitura ou campo nunca visto não ligam nada', () => {
  const c = new Campos(); c.ler(tudo('vazio'), 100); c.ler(tudo('vazio'), 102); ok.equal(c.passo(102, 'ORDER', null).length, 0); c.ler(tudo('vivo'), 200); for (let t = 202; t < 230; t += 2) c.ler(tudo('tampado'), t); c.ler(tudo('vazio'), 230); c.ler(tudo('vivo'), 232); ok.equal(c.passo(232, 'ORDER', null).length, 0);
});
test('o ícone voltou: o relógio some e pode começar de novo', () => {
  const c = new Campos(); c.ler(tudo('vivo'), 200); c.ler(tudo('vazio'), 202); c.ler(tudo('vazio'), 204); c.ler(tudo('vivo'), 206); ok.equal(c.passo(206, 'ORDER', null).length, 14); for (const t of [208, 210, 212]) c.ler(tudo('vivo'), t); ok.equal(c.passo(212, 'ORDER', null).length, 0); c.ler(tudo('vazio'), 400); c.ler(tudo('vazio'), 402); ok.equal(c.passo(402, 'ORDER', null).length, 14);
});
test('caçador: o minimapa corrige o palpite do ouro, e o atalho liga o relógio na hora', () => {
  const c = new Campos(), s = new Selva(); c.ler(tudo('vivo'), 200); s.campos.lobos.em = 55; s.marcar('lobos', 200); ok.equal(c.passo(200, 'CHAOS', s).find((x) => x.id === 'CHAOS.lobos').em, 135);
  for (const t of [202, 204, 206, 208]) c.ler(tudo('vivo', { 'CHAOS.gromp': t > 203 ? 'vazio' : 'vivo' }), t); const l = c.passo(208, 'CHAOS', s); ok.ok(!l.some((x) => x.id === 'CHAOS.lobos')); ok.ok(s.campos.lobos.em <= 208); ok.equal(s.campos.gromp.em, 203 + 135); ok.ok(!l.some((x) => x.id.startsWith('ORDER')));
});
test('leitura da imagem: losango laranja, campo apagado e campeão em cima', () => {
  const L = 258, px = Buffer.alloc(L * L * 4, 255), pinta = (cor) => { for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) ponto(x, y, cor(x, y)); }, ponto = (x, y, [r, g, b]) => { const p = (Math.round(y) * L + Math.round(x)) * 4; px[p] = b; px[p + 1] = g; px[p + 2] = r; };
  const solo = (x, y) => ((x >> 3) + (y >> 4)) % 2 ? [56, 57, 42] : [5, 8, 8], icone = (id, r, f) => { const [a, b] = ONDE[id]; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const c = f(i, j); if (c) ponto(a * L + i, b * L + j, c); } }, los = (i, j) => (Math.abs(i) + Math.abs(j) < 3 ? [215, 150, 45] : Math.abs(i) + Math.abs(j) < 5 ? [0, 0, 0] : null);
  const le = new Leitor(), l = { x: 0, y: 0, lado: L }; pinta(solo); for (const id of IDS) icone(id, 5, los); ok.ok(Object.values(le.ler(px, L, L, l)).every((x) => x === 'vivo'));
  pinta(solo); for (const id of IDS.slice(2)) icone(id, 5, los); icone(IDS[1], 12, (i, j) => (i * i + j * j < 144 ? [170 + i * 4, 70, 120 + j * 5] : null)); const r = le.ler(px, L, L, l); ok.equal(r[IDS[0]], 'vazio'); ok.equal(r[IDS[1]], 'tampado'); ok.equal(r[IDS[5]], 'vivo');
});
