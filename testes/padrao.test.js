'use strict'; // A ordem da build: o que é padrão do campeão (AP ou AD), depois os itens e os campeões deles.
const test = require('node:test'), ok = require('node:assert/strict'); const { Motor } = require('../src/motor'), { Builds } = require('../src/builds'), { resumirItens, trios, tipoDe } = require('../src/padrao'), S = require('../src/siglas');
const cat = require('../dados/catalogo.json'), base = require('../dados/builds.json'), copia = () => JSON.parse(JSON.stringify(base)), pega = (i) => cat.itens[i], JOGO = { top: 'TOP', jungle: 'JUNGLE', mid: 'MIDDLE', adc: 'BOTTOM', support: 'UTILITY' };
const T = (l) => l.map((x) => ({ nivel: 11, itens: [], ...(typeof x === 'string' ? { campeao: x } : x) })), nome = (l) => l.map((i) => cat.itens[i].nome).join(', '), plano = (r) => [r.proximo, ...r.depois].map((x) => x.id);
const comum = T(['Renekton', 'Vi', 'Orianna', 'Caitlyn', 'Nami']);

test('Katarina: build de AP não leva item de AD, e a de AD não leva item de AP', () => {
  const m = new Motor(cat, new Builds(copia())), eu = { campeao: 'Katarina', nivel: 9, itens: [], ouro: 900, minuto: 9, posicao: 'MIDDLE' };
  for (const j of ['AP', 'AD']) for (const t of [comum, T(['Ornn', 'Sejuani', 'Galio', 'Jhin', 'Braum']), T(['Aatrox', 'Warwick', 'Vladimir', 'Samira', 'Soraka'])]) { const r = m.recomendar(eu, [], t, j), l = plano(r); ok.equal(r.rota, j); ok.ok(!l.some((i) => tipoDe(cat.itens[i]) === (j === 'AP' ? 'AD' : 'AP')), j + ': ' + nome(l)); ok.ok(r.base.itens.length === 3); }
});
test('o plano segue o que o campeão compra no OP.GG; fora disso, só com motivo', () => {
  const b = new Builds(copia()), m = new Motor(cat, b); let total = 0, soltos = 0; const quem = [];
  for (const [c, x] of Object.entries(base.builds)) for (const p of Object.keys(x.rotas)) { const pd = b.padrao(c, p); if (!pd) continue; const r = m.recomendar({ campeao: c, nivel: 8, itens: [], ouro: 500, minuto: 12, posicao: JOGO[p] }, [], comum), l = { ...pd.itens.G, ...pd.itens.AP, ...pd.itens.AD }; for (const i of [r.proximo, ...r.depois].slice(0, 3)) { total++; if (!l[i.id] && !i.motivos.length && !r.base.itens.some((z) => z.id === i.id)) { soltos++; quem.push(c + '/' + p + ' ' + i.nome); } } }
  ok.ok(total > 500, 'poucos dados: ' + total); ok.ok(soltos / total < .03, `${soltos} de ${total}: ${quem.slice(0, 8).join('; ')}`);
});
const guia = { single_items: [{ depth: 1, items: [{ ids: [S.LIC], play: 600, win: 300 }, { ids: [S.KRA], play: 400, win: 200 }] }, { depth: 2, items: [{ ids: [S.SHA], play: 400, win: 180 }, { ids: [S.ZHO], play: 300, win: 200 }, { ids: [S.BOT], play: 300, win: 140 }, { ids: [3041], play: 60, win: 56 }] }], core_items: [{ ids: [S.LIC, S.SHA, S.ZHO], play: 300, win: 160 }] };
test('lê os itens de um confronto e separa AP de AD', () => {
  const r = resumirItens([guia], pega); ok.equal(r.jogos, 1000); ok.equal(r.ap, .6); ok.ok(r.itens.AP[S.ZHO].v > r.itens.AP[S.SHA].v); ok.ok(!r.itens.AP[S.BOT] && r.itens.AD[S.BOT]); ok.ok(!r.itens.AP[3041], 'Mejai só fecha quem já está ganhando: não entra na conta'); ok.deepEqual(trios([guia], pega).AP.ids, [S.LIC, S.SHA, S.ZHO]);
});
test('os números contra o rival da rota sobem o item que mais vence, sem repetir a consulta', async () => {
  const b = new Builds(copia()), m = new Motor(cat, b); let n = 0; b.guia = async () => { n++; return guia; }; const eu = { campeao: 'Katarina', nivel: 9, itens: [], ouro: 900, minuto: 9, posicao: 'MIDDLE' }, ini = T([{ campeao: 'Zed', posicao: 'MIDDLE' }, 'Vi', 'Caitlyn', 'Nami', 'Renekton']), nota = () => { const e = { ...eu, c: m.campeao('Katarina') }; e.contra = m.rivalDireto(e, ini); const r = m.escolherRota(e, [], ini); return m.avaliar(e, r.time, r.rotas.find((x) => x.nome === 'AP')).find((x) => x.id === S.ZHO); };
  const antes = nota(); await Promise.all([b.rival('Katarina', 'MIDDLE', 'Zed', pega), b.rival('Katarina', 'MIDDLE', 'Zed', pega)]); await b.rival('Katarina', 'MIDDLE', 'Zed', pega); ok.equal(n, 1); const depois = nota(); ok.ok(depois.nota > antes.nota); ok.ok(depois.motivos.some((x) => /vence mais contra Zed/.test(x)), depois.motivos.join());
  b.guia = async () => { throw new Error('sem rede'); }; await ok.rejects(b.rival('Katarina', 'MIDDLE', 'Ahri', pega)); ok.equal(b.deRival('Katarina', 'MIDDLE', 'Ahri'), null);
});
test('os itens que eles compram mudam a build: resistência mágica pede penetração', () => {
  const m = new Motor(cat, new Builds(copia())), eu = { campeao: 'Ahri', nivel: 13, itens: [S.MAL, S.SHA], ouro: 900, minuto: 20, posicao: 'MIDDLE' }, com = T([{ campeao: 'Renekton', itens: [3111, 3065] }, { campeao: 'Vi', itens: [3065, 4401] }, { campeao: 'Orianna', itens: [3102] }, 'Caitlyn', 'Nami']);
  ok.ok([S.VOI, S.CRY].includes(plano(m.recomendar(eu, [], com))[0])); ok.ok(![S.VOI, S.CRY].includes(plano(m.recomendar({ ...eu, itens: [S.MAL], minuto: 12 }, [], comum))[0]));
});

test('todos os campeões: o plano segue o OP.GG e reage ao que o outro time compra', () => {
  const S = require('../src/siglas'), { Motor, ARQ } = require('../src/motor'), { Builds } = require('../src/builds'), base = require('../dados/builds.json'), cat = require('../dados/catalogo.json'), b = new Builds(base), m = new Motor(cat, b), P = { top: 'TOP', jungle: 'JUNGLE', mid: 'MIDDLE', adc: 'BOTTOM', support: 'UTILITY' }, L = ['Renekton', 'Vi', 'Orianna', 'Ashe', 'Nami'], fora = []; let n = 0, fura = 0;
  for (const [id, c] of Object.entries(base.builds)) for (const pos of Object.keys(c.rotas)) {
    if (L.includes(id)) continue; const r = m.recomendar({ campeao: id, posicao: P[pos], nivel: 6, itens: [], ouro: 1300, minuto: 6 }, ['Garen', 'Nami'].filter((x) => x !== id).map((campeao) => ({ campeao, nivel: 6 })), L.map((campeao) => ({ campeao, nivel: 6 }))), pl = [r.proximo, ...r.depois].slice(0, 3); if (!r.base || pl.filter((x) => r.base.itens.some((y) => y.id === x.id)).length < 2) fora.push(id + '/' + pos);
    const core = b.de(id, P[pos]).core.ids.slice(0, 2), t = m.recomendar({ campeao: id, posicao: P[pos], nivel: 13, itens: core, ouro: 1500, minuto: 20 }, [], L.map((campeao, k) => ({ campeao, nivel: 13, itens: [[S.KAE, S.SPI, S.THO], [S.FON, S.RAN], [S.BAN, S.ZHO], [S.WIT, S.GA], [S.LOC]][k] }))), a = ARQ[m.rotasDe(m.campeao(id), P[pos]).find((x) => x.nome === t.rota).arq]; if (a.atk < .6) continue; n++; if ([...core, ...[t.proximo, ...t.depois].map((x) => x.id)].some((x) => [S.VOI, S.CRY, S.BLC, S.LDR, S.LEM, S.SER, S.CLE, S.TER].includes(x))) fura++;
  }
  ok.ok(fora.length <= 3, fora.join(' ')); ok.ok(fura / n > .95, `${fura}/${n}`);
});
