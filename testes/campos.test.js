'use strict'; // Relógio de todos os campos do minimapa
const { test } = require('node:test'), ok = require('assert/strict'), { Campos, Leitor, IDS, ONDE } = require('../src/campos'), { Selva } = require('../src/selva');
const tudo = (v, mais = {}) => ({ ...Object.fromEntries(IDS.map((id) => [id, v])), ...mais });
test('campo feito dos dois lados: duas leituras sem o ícone ligam o relógio', () => {
  const c = new Campos(); c.ler(tudo('vivo'), 200); ok.equal(c.passo(200, 'ORDER', null).length, 0); const s = { 'CHAOS.azul': 'vazio', 'ORDER.lobos': 'vazio', 'rio.cima': 'cinza' };
  c.ler(tudo('vivo', s), 202); ok.equal(c.passo(202, 'ORDER', null).length, 0); c.ler(tudo('vivo', s), 204); const l = c.passo(204, 'ORDER', null); ok.deepEqual(l.map((x) => [x.id, x.em, x.meu]), [['ORDER.lobos', 132, true], ['CHAOS.azul', 297, false], ['rio.cima', 147, false]]);
});
test('ícone coberto, falha de uma leitura ou campo nunca visto não ligam nada', () => {
  const c = new Campos(); c.ler(tudo('vazio'), 100); c.ler(tudo('vazio'), 102); ok.ok(c.passo(102, 'ORDER', null).every((x) => x.id.startsWith('rio.'))); c.ler(tudo('vivo'), 200); for (let t = 202; t < 230; t += 2) c.ler(tudo('tampado'), t); c.ler(tudo('vazio'), 230); c.ler(tudo('vivo'), 232); ok.equal(c.passo(232, 'ORDER', null).length, 0);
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
test('rota da selva numerada: fez o 1, passa para o 2, e some depois do sexto', () => {
  const s = new Selva(); s.primeira = ['azul', 'gromp', 'lobos', 'raptores', 'vermelho', 'krugs']; const v = (seg, time = 'ORDER') => s.trilha({ seg, eu: { time } }), cara = (seg) => v(seg).map((x) => x.n + x.id).join(' '); ok.equal(cara(5), '1azul 2gromp 3lobos 4raptores 5vermelho 6krugs'); ok.deepEqual([v(5)[0].x, v(5)[0].y], ONDE['ORDER.azul']);
  s.marcar('azul', 90); ok.equal(cara(91), '2gromp 3lobos 4raptores 5vermelho 6krugs'); s.marcar('gromp', 105); ok.equal(cara(106), '3lobos 4raptores 5vermelho 6krugs'); s.desfazer(); ok.equal(cara(107), '2gromp 3lobos 4raptores 5vermelho 6krugs'); for (const [k, t] of [['gromp', 105], ['lobos', 120], ['raptores', 140], ['vermelho', 160], ['krugs', 180]]) s.marcar(k, t); ok.equal(cara(181), '');
  ok.ok(v(230, 'CHAOS').every((x) => ONDE['CHAOS.' + x.id][0] === x.x));
});
test('palpite errado do ouro: o ícone continua, o relógio some e o número volta atrás', () => {
  const c = new Campos(), s = new Selva(); s.primeira = ['azul', 'gromp', 'lobos']; c.ler(tudo('vivo'), 90); s.marcar('azul', 91); c.passo(91, 'ORDER', s); ok.equal(s.trilha({ seg: 91, eu: { time: 'ORDER' } })[0].n, 2); for (let t = 92; t < 101; t += .6) c.ler(tudo('vivo'), t); ok.ok(c.passo(101, 'ORDER', s).every((x) => x.id.startsWith('rio.'))); ok.equal(s.trilha({ seg: 101, eu: { time: 'ORDER' } })[0].n, 1);
});
test('sumiu o ícone: pede outra leitura na hora e confirma em 0,25 s', () => {
  const c = new Campos(); ok.equal(c.ler(tudo('vivo'), 200), false); ok.equal(c.ler(tudo('vivo', { 'CHAOS.krugs': 'vazio' }), 200.6), true); ok.equal(c.novos.length, 0); ok.equal(c.ler(tudo('vivo', { 'CHAOS.krugs': 'vazio' }), 200.85), false); ok.equal(c.novos.length, 1);
});
test('antes de nascer, cada campo mostra quanto falta', () => {
  const l = new Campos().passo(-14, 'ORDER', null); ok.equal(l.length, 14); const em = (id) => l.find((x) => x.id === id).em; ok.equal(em('CHAOS.azul'), 69); ok.equal(em('CHAOS.krugs'), 81); ok.equal(em('rio.cima'), 189); ok.deepEqual(new Campos().passo(60, 'ORDER', null).map((x) => x.tipo).sort(), ['baixo', 'cima', 'gromp', 'gromp', 'krugs', 'krugs']);
});
test('a rota desenhada vale só na primeira volta: terminou, ficam só os relógios', () => {
  const s = new Selva(), v = (seg) => s.trilha({ seg, eu: { time: 'ORDER' } }); s.primeira = ['vermelho', 'krugs', 'raptores', 'lobos', 'azul', 'gromp']; let t = v(-14); ok.equal(t[0].em, 69); ok.equal(t.filter((x) => x.de).length, 5); ok.deepEqual(t[1].de.slice(0, 2), [t[0].x, t[0].y]);
  for (const [k, id] of ['vermelho', 'krugs', 'raptores', 'lobos', 'azul'].entries()) s.marcar(id, 60 + k * 15); ok.deepEqual(v(140).map((x) => x.n + x.id), ['6gromp']); s.marcar('gromp', 150); ok.equal(v(151).length, 0); ok.equal(v(400).length, 0);
});
const passos = (s, l, ev = () => []) => { let ouro = 500, feitos = []; for (let seg = 60; seg < 60 + l.length; seg++) { ouro += 2 + l[seg - 60]; const r = s.passo({ seg, eu: { time: 'ORDER', ouro, kills: 0, assist: 0, morto: false }, aliados: [], inimigos: [], eventos: ev(seg) }, [], { campeao: () => null }); if (r.novo) feitos.push([r.novo, seg]); } return feitos; };
test('Krugs: o ouro vem em pedaços e o relógio começa logo depois do último', () => {
  const s = new Selva(); s.planejar({ eu: { time: 'ORDER' }, aliados: [], inimigos: [] }, { campeao: () => null }); s.primeira = ['krugs', 'raptores', 'lobos', 'gromp', 'azul']; const l = Array(40).fill(0); for (const [t, g] of [[10, 15], [13, 15], [16, 14], [19, 14], [22, 14], [25, 13]]) l[t] = g; s.campos.krugs.em = 60; const f = passos(s, l); ok.equal(f.length, 1); ok.equal(f[0][0], 'krugs'); ok.ok(f[0][1] >= 85 && f[0][1] <= 89, String(f[0][1])); ok.equal(s.campos.krugs.em, 85 + 135);
});
test('abate de outra pessoa não apaga o ouro do campo; torre, sim', () => {
  for (const [nome, n] of [['ChampionKill', 1], ['MinionsSpawning', 1], ['TurretKilled', 0]]) { const s = new Selva(); s.planejar({ eu: { time: 'ORDER' }, aliados: [], inimigos: [] }, { campeao: () => null }); s.primeira = ['azul', 'gromp', 'lobos']; const l = Array(20).fill(0); l[10] = 90; ok.equal(passos(s, l, (seg) => (seg >= 70 ? [{ EventName: nome }] : [])).length, n, nome); }
});
test('ficou em cima do campo e saiu sem o app ter visto antes: conta como feito; passar rápido, não', () => {
  for (const [dura, feito] of [[9, true], [2, false]]) { const c = new Campos(); let t = 100; for (; t < 100 + dura; t += .6) c.ler({ 'ORDER.krugs': 'tampado' }, t); c.ler({ 'ORDER.krugs': 'novo' }, t); ok.equal(c.novos.length, feito ? 1 : 0); ok.equal(c.c['ORDER.krugs'].em > t, feito); }
});
test('campo com a bolinha em cima: percebe o ícone sumir, e campeão em cima não vale', () => {
  const L = 258, { COBRE } = require('../src/campos'), css = require('fs').readFileSync(__dirname + '/../ui/mapa.css', 'utf8'); ok.equal(Number(/\.p\.bo\{[^}]*opacity:([.\d]+)/.exec(css)[1]), COBRE);
  const id = 'ORDER.lobos', [a, b] = ONDE[id], tela = (icone, campeao) => { const px = Buffer.alloc(L * L * 4, 255); for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const i = Math.round(x - a * L), j = Math.round(y - b * L), d = Math.abs(i) + Math.abs(j); let c = ((x >> 3) + (y >> 4)) % 2 ? [56, 57, 42] : [5, 8, 8]; if (icone && d < 3) c = [215, 150, 45]; if (campeao && i * i + j * j < 144) c = [170 + i * 4, 70, 120 + j * 5]; if (i * i + j * j < 70) c = c.map((v) => v * (1 - COBRE) + 178 * COBRE); if (Math.abs(i) < 2 && Math.abs(j) < 4) c = [240, 240, 240]; const p = (y * L + x) * 4; px[p] = c[2]; px[p + 1] = c[1]; px[p + 2] = c[0]; } return px; };
  const le = new Leitor(), l = { x: 0, y: 0, lado: L }, ler = (i, c, k = 'n3') => le.ler(tela(i, c), L, L, l, { [id]: k })[id]; ok.equal(ler(1, 1), 'tampado'); ok.equal(ler(1, 0), 'novo'); ok.equal(ler(1, 0), 'vivo'); ok.equal(ler(1, 1), 'tampado'); ok.equal(ler(0, 1), 'tampado'); ok.equal(ler(0, 0), 'vazio'); ok.equal(ler(1, 0, ''), null);
});
test('relógio por cima de um campo vivo: o laranja aparece em volta dos números; campo vazio ou campeão em cima, não', () => {
  const L = 258, id = 'ORDER.azul', [a, b] = ONDE[id], tela = (icone, campeao) => { const px = Buffer.alloc(L * L * 4, 255); for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const i = Math.round(x - a * L), j = Math.round(y - b * L); let c = ((x >> 3) + (y >> 4)) % 2 ? [56, 57, 42] : [5, 8, 8]; if (icone && Math.abs(i) + Math.abs(j) < 4) c = [215, 150, 45]; if (campeao && i * i + j * j < 144) c = [60, 70 + j * 4, 200]; if (Math.abs(i) < 11 && Math.abs(j) < 5) c = c.map((v) => v * .14 + ((i + j) & 2 ? 240 : 22) * .86); const p = (y * L + x) * 4; px[p] = c[2]; px[p + 1] = c[1]; px[p + 2] = c[0]; } return px; };
  const ler = (i, c) => new Leitor().ler(tela(i, c), L, L, { x: 0, y: 0, lado: L }, {}, [id])[id]; ok.equal(ler(1, 0), 'vivo'); ok.equal(ler(0, 0), 'tampado'); ok.equal(ler(1, 1), 'tampado'); ok.equal(ler(0, 1), 'tampado');
});
test('quem não é caçador: alguém cobriu o campo desde o nascimento e saiu, e o relógio liga', () => {
  const c = new Campos(); let t = 80; for (; t < 104; t += .6) c.ler({ 'CHAOS.raptores': 'tampado' }, t); ok.equal(c.ler({ 'CHAOS.raptores': 'vazio' }, t), true); ok.equal(c.novos.length, 0); c.ler({ 'CHAOS.raptores': 'vazio' }, t + .3); ok.equal(c.novos.length, 1); ok.ok(Math.abs(c.c['CHAOS.raptores'].em - 135 - t) < 3);
});
test('marcar com o atalho funciona sem ser caçador, e desfazer volta ao que era', () => {
  const c = new Campos(); c.marcar('lobos', 200, 'CHAOS'); ok.equal(c.c['CHAOS.lobos'].em, 335); ok.equal(c.c['ORDER.lobos'].em, 0); c.marcar('cima', 210, 'CHAOS'); ok.ok(c.c['rio.cima'].em > 210); c.desfazer(); c.desfazer(); ok.equal(c.c['rio.cima'].em, 0); ok.equal(c.c['CHAOS.lobos'].em, 0); c.desfazer();
});
