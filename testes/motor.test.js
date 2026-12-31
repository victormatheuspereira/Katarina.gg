'use strict';
const test = require('node:test'), ok = require('node:assert/strict');
const { Motor } = require('../src/motor'), { Builds, lerTexto } = require('../src/builds'), { Coach } = require('../src/coach'), { resumir } = require('../src/leitura'), { Simulador } = require('../src/simulador'), S = require('../src/siglas');
const cat = require('../dados/catalogo.json'), base = require('../dados/builds.json'); const m = new Motor(cat, new Builds(base));
const T = (...n) => n.map((x) => (typeof x === 'string' ? { campeao: x, nivel: 11, itens: [] } : { nivel: 13, itens: [], ...x }));
const rec = (campeao, inimigos, extra = {}) => m.recomendar({ campeao, nivel: 11, itens: [], ouro: 1000, minuto: 15, ...extra }, T('Garen', 'Amumu', 'Ashe', 'Nami'), inimigos);
const plano = (r) => [r.proximo, ...r.depois].map((x) => x.id);

test('todo campeão recebe plano sem repetir item nem quebrar limite da loja, contra times variados', () => {
  const times = [T('Darius', 'LeeSin', 'Zed', 'Jinx', 'Leona'), T('Ornn', 'Sejuani', 'Galio', 'Jhin', 'Braum'), T('Mordekaiser', 'Lillia', 'Syndra', 'Kaisa', 'Lux')];
  for (const c of Object.values(cat.campeoes)) for (const t of times) for (const pos of ['', ...Object.keys((base.builds[c.id] || { rotas: {} }).rotas)]) {
    const r = m.recomendar({ campeao: c.id, nivel: 8, itens: [], ouro: 500, minuto: 8, posicao: pos }, T('Garen', 'Ashe'), t); const ids = plano(r);
    ok.equal(ids.length, 5, c.id + ' ' + ids.length); ok.equal(new Set(ids).size, 5, c.id); const g = {};
    for (const id of ids) for (const x of cat.itens[id].grupos) { ok.ok(!g[x], `${c.id}: ${cat.itens[id].nome} e ${g[x]} não podem ir juntos`); g[x] = cat.itens[id].nome; }
  }
});
test('contra tanques, o plano ganha item de furar resistência ou queimar vida', () => {
  const tanques = [{ campeao: 'Ornn', itens: [3084, 2504] }, { campeao: 'Sejuani', itens: [3084, 3068] }, 'Galio', 'Jhin', { campeao: 'Braum', itens: [3190] }];
  const fura = [S.VOI, S.CRY, S.LIA, S.BLC, S.LDR, S.LEM, S.SER, S.CLE, S.TER, S.BOT];
  for (const c of ['Ahri', 'Syndra', 'Jinx', 'Caitlyn', 'Zed', 'Vayne', 'Lux']) { const pl = plano(rec(c, T(...tanques))); ok.ok(pl.slice(0, 3).some((x) => fura.includes(x)), c + ' ' + pl.map((x) => cat.itens[x].nome)); }
});
test('contra cura, entra anticura; sem cura, não entra', () => {
  const cura = [S.MOR, S.LEM, S.THO, S.CHE];
  for (const c of ['Ahri', 'Jinx', 'Darius', 'Malphite']) { ok.ok(plano(rec(c, T('Aatrox', 'Warwick', 'Vladimir', 'Samira', 'Soraka'))).slice(0, 4).some((x) => cura.includes(x)), c); }
  ok.ok(!plano(rec('Ahri', T('Renekton', 'Vi', 'Orianna', 'Ashe', 'Leona'))).includes(S.MOR));
});
test('tanque troca armadura por resistência mágica conforme o dano deles', () => {
  const st = (r) => plano(r).slice(0, 2).reduce((a, x) => ({ arm: a.arm + (cat.itens[x].stats.armadura || 0), rm: a.rm + (cat.itens[x].stats.rm || 0) }), { arm: 0, rm: 0 });
  const f = st(rec('Malphite', T('Darius', 'LeeSin', 'Zed', 'Jinx', 'Pyke'))), g = st(rec('Malphite', T('Mordekaiser', 'Lillia', 'Syndra', 'Teemo', 'Lux'))); ok.ok(f.arm > f.rm); ok.ok(g.rm > g.arm);
});
test('o que o inimigo compra durante a partida muda o plano', () => {
  const antes = plano(rec('Syndra', T('Renekton', 'Vi', 'Orianna', 'Jhin', 'Nami'), { itens: [6655, 4645] })), depois = plano(rec('Syndra', T({ campeao: 'Renekton', itens: [3111, 3156, 3065] }, { campeao: 'Vi', itens: [2504, 4401] }, { campeao: 'Orianna', itens: [3102] }, 'Jhin', 'Nami'), { itens: [6655, 4645] }));
  ok.ok([S.VOI, S.CRY].includes(depois[0]), cat.itens[depois[0]].nome); ok.notDeepEqual(antes, depois);
});
test('nunca indica item que você já tem, nem depois que ele se transforma', () => {
  ok.ok(!plano(rec('Amumu', T('Lux', 'Ahri', 'Teemo', 'Lillia', 'Sona'), { itens: [8020, 6653] })).includes(8020));
  ok.ok(!plano(rec('Ezreal', T('Garen', 'Vi', 'Ahri', 'Jinx', 'Nami'), { itens: [3042, 3078] })).includes(3004));
});
test('a compra desconta as peças que você já tem', () => {
  const i = m.item(3157), r = m.compra(i, [1058], 100), z = m.compra(i, [], 100); ok.equal(z.falta, i.preco); ok.equal(r.falta, i.preco - 1200); ok.equal(m.compra(i, [1058], 5000).fecha, true);
  ok.ok(m.compra(i, [], 1300).agora.reduce((s, x) => s + x.preco, 0) <= 1300);
});
test('campeão flexível: time todo AD puxa para AP', () => {
  const ini = T('Garen', 'Vi', 'Orianna', 'Ashe', 'Nami'); const r = (al) => m.escolherRota({ campeao: 'Varus' }, al, ini).escolhida.nome;
  ok.equal(r(T('Darius', 'LeeSin', 'Zed', 'Pyke')), 'AP'); ok.equal(r(T('Mordekaiser', 'Lillia', 'Ahri', 'Lux')), 'AD');
});
test('seleção: aponta o tipo de dano que falta e só sugere campeão livre', () => {
  const a = m.selecao(['Darius', 'LeeSin', 'Jinx'], ['Malphite'], ['Ahri', 'Zed', 'Jinx']); ok.equal(a.tipo, 'AP'); ok.equal(a.picks[0].id, 'Ahri'); ok.ok(!a.picks.some((x) => x.id === 'Jinx')); ok.equal(m.selecao(['Mordekaiser', 'Lillia', 'Ahri'], ['Garen']).tipo, 'AD');
});
test('leitor do OP.GG entende a resposta e recusa texto cortado', () => {
  const t = 'class A: nome,itens\nclass I: ids,taxa\n\nA("X, \\"y\\"",[I([1,2],0.5),I([3],None)])'; ok.deepEqual(lerTexto(t), { nome: 'X, "y"', itens: [{ ids: [1, 2], taxa: .5 }, { ids: [3], taxa: null }] }); ok.throws(() => lerTexto(t.slice(0, -6)));
});
test('partida simulada inteira: fala com ritmo, adapta a build e acerta o Ancião', () => {
  const sim = new Simulador(m), c = new Coach(m, { tom: 'serio', modulos: {} }), falas = []; let ultimo;
  while (sim.seg < sim.fim) { sim.avancar(2); const r = c.passo(resumir(sim.dados())); falas.push(...r.falas); sim.comprar(r.rec); ultimo = r; }
  if (process.env.VER) console.log(falas.map((f) => `${Math.floor(f.seg / 60)}:${String(f.seg % 60).padStart(2, '0')} [${f.tipo}] ${f.texto}`).join('\n'), '\n', c.historicoItens, sim.itens.map((x) => m.item(x).nome));
  ok.match(falas[0].texto, /Eles têm/); for (let i = 1; i < falas.length; i++) ok.ok(falas[i].seg - falas[i - 1].seg >= 3);
  ok.ok(falas.length > 20 && falas.length < 150, 'falas: ' + falas.length); ok.ok(falas.some((f) => /Larvas/.test(f.texto))); ok.ok(!falas.some((f) => /undefined|NaN/.test(f.texto)));
  ok.ok(sim.itens.some((x) => [S.VOI, S.CRY, S.LIA, S.MOR].includes(x)), 'adaptou: ' + sim.itens); const repetidos = sim.itens.filter((x) => m.item(x).final); ok.equal(new Set(repetidos).size, repetidos.length); ok.ok(ultimo.rec.fechados.length >= 3);
});
test('Ancião nasce 6 minutos depois da alma', () => {
  const c = new Coach(m, { modulos: {} }), eu = { nome: 'a', time: 'ORDER' }; const p = { seg: 1801, eu, aliados: [], inimigos: [], eventos: [400, 750, 1100, 1800].map((t, i) => ({ EventID: i, EventName: 'DragonKill', DragonType: 'Fire', KillerName: 'a', EventTime: t })) };
  const o = c.objetivos(p); ok.ok(!o.some((x) => x.id === 'dragao')); ok.equal(o.find((x) => x.id === 'anciao').em, 359);
});

const { jogar, sortearTimes, sorteio } = require('../ferramentas/partida-ficticia');
test('Renekton tanque muda a build do ADC; Renekton de dano não conta como tanque', () => {
  const f = (l) => l.map(([campeao, posicao]) => ({ campeao, posicao })), verm = f([['Renekton', 'top'], ['Vi', 'jungle'], ['Orianna', 'mid'], ['Ashe', 'adc'], ['Lulu', 'support']]);
  const fura = [S.LDR, S.LEM, S.TER, S.BOT, S.SER, S.CLE];
  for (const adc of ['Caitlyn', 'Jinx', 'MissFortune', 'Ashe', 'Jhin', 'Vayne']) {
    const v = adc === 'Ashe' ? verm.map((x) => (x.campeao === 'Ashe' ? { ...x, campeao: 'Sivir' } : x)) : verm, az = f([['Garen', 'top'], ['LeeSin', 'jungle'], ['Ahri', 'mid'], [adc, 'adc'], ['Nami', 'support']]);
    const q = (it) => { const r = jogar([az, v], { rnd: sorteio(7), roteiro: { Renekton: it } }); return { h: r.times[0][3].hist, t: r.motor.analisarTime(r.times[1]).tanques }; };
    const tq = q([3084, 3075, 3143, 6665]), dn = q([3142, 6692, 6694, 3814]); if (process.env.VER) console.log(adc, '\n  tanque:', tq.h.map((x) => x.min + ' ' + x.nome).join(' > '), '\n  dano:  ', dn.h.map((x) => x.min + ' ' + x.nome).join(' > '));
    ok.ok(tq.t.includes('Renekton')); ok.ok(!dn.t.includes('Renekton'));
    const pos = (h) => { const k = h.filter((x) => cat.itens[x.id].final).findIndex((x) => fura.includes(x.id)); return k < 0 ? 9 : k; }; ok.ok(pos(tq.h) <= 2, adc + ' demorou para furar o tanque'); ok.ok(pos(tq.h) <= pos(dn.h), adc);
    ok.ok(tq.h.some((x) => /Renekton/.test(x.motivo || '')), adc + ' não citou o Renekton');
  }
});
test('200 partidas sorteadas do patch: os 10 fecham build sem repetir item e rápido', () => {
  let n = 0, soltas = 0, tres = 0; for (let s = 1; s <= 200; s++) { const rnd = sorteio(s), r = jogar(sortearTimes(rnd), { rnd, minutos: 30 }); ok.ok(r.media < 15, 'média ' + r.media);
    for (const j of r.times.flat()) { n++; const fin = j.itens.filter((x) => cat.itens[x].final); soltas += j.itens.filter((x) => !cat.itens[x].final && !cat.itens[x].bota && !cat.itens[x].amuleto && cat.itens[x].preco > 450).length; tres += fin.length >= 3; ok.equal(new Set(fin).size, fin.length, j.campeao); ok.ok(fin.length >= (j.posicao === 'support' ? 1 : 2), `${s} ${j.campeao} ${j.posicao} fechou ${fin.length}: ${j.itens.map((x) => cat.itens[x].nome)}`); if (j.ouro > 3600) { const k = r.times.findIndex((t) => t.includes(j)), q = r.motor.recomendar(j, r.times[k].filter((x) => x !== j), r.times[1 - k], j.fixa).proximo; ok.ok(!q || q.compra.agora.length || q.compra.vender, `${s} ${j.campeao} travou: ${j.itens.map((x) => cat.itens[x].nome)}`); } ok.ok(j.itens.filter((x) => cat.itens[x].bota).length <= 1, j.campeao); ok.ok(j.itens.filter((x) => x !== 3340).length <= 6, `${j.campeao} ${j.itens.map((x) => cat.itens[x].nome)}`); } }
  ok.equal(n, 2000); if (process.env.VER) console.log('soltas', soltas / n, 'três fechados', tres / n);
});

const { Selva, ORDEM } = require('../src/selva');
test('selva: rota começa no buff, relógio de volta certo e campo marcado pelo ouro', () => {
  const j = (campeao, posicao, time) => ({ nome: campeao + time, campeao, posicao, time, itens: [], kills: 0, mortes: 0, assist: 0 }); const eu = { ...j('LeeSin', 'JUNGLE', 'ORDER'), ouro: 0 }, al = [j('Garen', 'TOP', 'ORDER'), j('Jinx', 'BOTTOM', 'ORDER'), j('Leona', 'UTILITY', 'ORDER')], ini = [j('Ornn', 'TOP', 'CHAOS'), j('Ashe', 'BOTTOM', 'CHAOS'), j('Soraka', 'UTILITY', 'CHAOS')];
  const s = new Selva(), p = (seg, ouro) => s.passo({ seg, eu: { ...eu, ouro }, aliados: al, inimigos: ini, eventos: [] }, [], m); let r = p(20, 0); ok.deepEqual(r.rota, ['azul', 'gromp', 'lobos']); ok.match(s.fala, /Jinx/);
  p(80, 0); r = p(81, 92); ok.equal(r.novo, 'azul'); ok.equal(r.pontos.find((x) => x.id === 'azul').em, 300); ok.equal(r.rota[0], 'gromp'); r = p(83, 97); ok.equal(r.novo, null, 'renda normal não marca');
  s.marcar('gromp', 100); ok.equal(s.campos.gromp.em, 235); s.desfazer(); ok.equal(s.campos.gromp.em, 67); for (const x of r.pontos) ok.ok(x.x > 0 && x.x < 1 && x.y > 0 && x.y < 1);
  const antes = s.campos.gromp.em; p(120, 5000); ok.equal(s.campos.gromp.em, antes, 'ouro do modo treino não marca campo');
});
test('selva simulada: marca os campos na ordem e fala a rota', () => {
  const sim = new Simulador(m, true), c = new Coach(m, { tom: 'serio', modulos: {} }), falas = [], campos = []; while (sim.seg < 900) { sim.avancar(1); const r = c.passo(resumir(sim.dados())); falas.push(...r.falas); if (r.selva.novo) campos.push(r.selva.novo); sim.comprar(r.rec); }
  if (process.env.VER) console.log(campos.join(' '), '\n', falas.map((f) => f.seg + ' ' + f.texto).join('\n')); ok.deepEqual(new Set(campos.slice(0, 6)).size, 6); ok.ok(campos.length > 20); ok.ok(falas.some((f) => /Você está na selva/.test(f.texto))); ok.ok(!falas.some((f) => /undefined|NaN|null/.test(f.texto)));
});
test('modo treino sem inimigos ainda recomenda a build do patch', () => { const r = m.recomendar({ campeao: 'Jinx', nivel: 1, itens: [], ouro: 500, minuto: 0 }, [], []); ok.ok(r.proximo.central); });
test('perguntas locais: campo, inimigo e item', () => { const { local } = require('../src/perguntas'), r = rec('Ahri', T('Zac', 'Zed', 'Lux', 'Jinx', 'Soraka')); ok.match(local('como eu jogo contra o Zac?', r, [], m), /^Zac, tanque/); ok.match(local('que item eu faço agora', r, [], m), /\w/); ok.equal(local('conta uma piada', r, [], m), null); });
