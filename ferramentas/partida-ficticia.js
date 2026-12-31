'use strict';
/* Partida fictícia 5x5: sorteia campeões jogados no patch, e os 10 compram ao vivo conforme o motor manda.
 * Uso: node ferramentas/partida-ficticia.js [semente] [--renekton] */
const { Motor } = require('../src/motor'), { Builds } = require('../src/builds'); const cat = require('../dados/catalogo.json'), base = require('../dados/builds.json');
const ROTAS = ['top', 'jungle', 'mid', 'adc', 'support'], RENDA = { top: 7.2, jungle: 6.6, mid: 7.4, adc: 7.8, support: 4.6 };
const sorteio = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function sortearTimes(rnd) {
  const usados = new Set(), um = (pos) => { const l = Object.entries(base.builds).filter(([id, b]) => b.rotas[pos] && b.rotas[pos].jogos >= 5000 && !usados.has(id)); const [id] = l[Math.floor(rnd() * l.length)]; usados.add(id); return { campeao: id, posicao: pos }; };
  return [ROTAS.map(um), ROTAS.map(um)];
}
function jogar(times, { rnd = sorteio(1), minutos = 32, roteiro = {} } = {}) {
  const m = new Motor(cat, new Builds(base)); const all = times.map((t) => t.map((p) => ({ ...p, nivel: 1, itens: [p.posicao === 'support' ? 3865 : p.posicao === 'jungle' ? 1101 : 1055, 3340], ouro: 50, kills: 0, mortes: 0, assist: 0, cs: 0, hist: [], volta: 150 + rnd() * 90, forca: .85 + rnd() * .4 }))); let calculos = 0, ms = 0, pior = 0;
  const compra = (j, i) => { for (const u of m.pecasUsadas(i, j.itens)) j.itens.splice(j.itens.indexOf(u), 1); j.itens.push(i.id); };
  for (let seg = 90; seg <= minutos * 60; seg += 10) for (const [k, time] of all.entries()) for (const j of time) {
    j.ouro += RENDA[j.posicao] * 10 * j.forca * (1 + seg / 5000); j.nivel = Math.min(18, 1 + Math.floor(seg / (j.posicao === 'support' ? 125 : 98))); j.minuto = seg / 60; j.kills = Math.floor(seg / 260 * (j.posicao === 'support' ? .3 : j.forca)); if (seg < j.volta) continue; j.volta = seg + 130 + rnd() * 70;
    const r0 = roteiro[j.campeao], alvoFixo = r0 && r0.find((id) => !j.itens.includes(id));
    if (alvoFixo) { const i = m.item(alvoFixo), c = m.compra(i, j.itens, j.ouro); for (const x of c.agora) if (x.preco <= j.ouro) { j.ouro -= x.preco; compra(j, m.item(x.id)); } if (j.itens.includes(i.id) && !j.hist.some((h) => h.id === i.id)) j.hist.push({ min: Math.round(seg / 60), id: i.id, nome: i.nome, motivo: 'roteiro' }); continue; }
    for (let v = 0; v < 6; v++) {
      const t0 = performance.now(), r = m.recomendar(j, time.filter((x) => x !== j), all[1 - k], j.fixa), dt = performance.now() - t0; calculos++; ms += dt; pior = Math.max(pior, calculos > 20 ? dt : 0); if (!r) break; if (r.fechados.length) j.fixa = r.rota; j.rec = r;
      const vd = r.proximo && r.proximo.compra.vender; if (vd) { j.itens.splice(j.itens.indexOf(vd.id), 1); j.ouro += vd.volta; continue; }
      const l = r.bota && r.bota.agora && r.bota.compra.fecha ? [{ id: r.bota.id, preco: r.bota.compra.falta }] : r.proximo ? r.proximo.compra.agora : []; const x = l.find((y) => y.preco > 0 && y.preco <= j.ouro); if (!x) break;
      j.ouro -= x.preco; compra(j, m.item(x.id)); const i = m.item(x.id); if (i.final || i.bota && i.id !== 1001) j.hist.push({ min: Math.round(seg / 60), id: i.id, nome: i.nome, motivo: r.proximo && x.id === r.proximo.id ? r.proximo.motivos[0] : i.bota ? r.bota.motivo : null });
    }
  }
  return { times: all, motor: m, media: ms / calculos, pior, calculos };
}
module.exports = { jogar, sortearTimes, sorteio };
if (require.main === module) {
  const mostrar = (r) => { r.times.forEach((t, k) => { console.log(`\n${k ? 'TIME VERMELHO' : 'TIME AZUL'}`); for (const j of t) console.log(`${j.posicao.padEnd(8)}${cat.campeoes[j.campeao].nome} (${j.fixa || (j.rec && j.rec.rota) || '-'})\n` + j.hist.map((h) => `    ${String(h.min).padStart(2)} min  ${h.nome}${h.motivo ? '  <- ' + h.motivo : ''}`).join('\n')); }); console.log(`\n${r.calculos} recomendações, média ${r.media.toFixed(2)} ms, pior ${r.pior.toFixed(1)} ms`); };
  if (process.argv.includes('--renekton')) {
    const azul = [['Garen', 'top'], ['LeeSin', 'jungle'], ['Ahri', 'mid'], ['Caitlyn', 'adc'], ['Nami', 'support']], verm = [['Renekton', 'top'], ['Vi', 'jungle'], ['Orianna', 'mid'], ['Ashe', 'adc'], ['Lulu', 'support']]; const f = (t) => t.map(([campeao, posicao]) => ({ campeao, posicao }));
    for (const [n, it] of [['RENEKTON DE DANO', [3142, 6692, 6694, 3814]], ['RENEKTON TANQUE', [3084, 3075, 3143, 6665]]]) { const r = jogar([f(azul), f(verm)], { rnd: sorteio(7), roteiro: { Renekton: it } }); const c = r.times[0][3]; console.log(`\n=== ${n}: ${r.times[1][0].hist.map((h) => h.nome).join(' > ')}`); for (const h of c.hist) console.log(`  Caitlyn ${String(h.min).padStart(2)} min  ${h.nome}${h.motivo ? '  <- ' + h.motivo : ''}`); }
  } else { const s = Number(process.argv[2]) || Date.now() % 1e6; console.log('semente', s); const rnd = sorteio(s); mostrar(jogar(sortearTimes(rnd), { rnd })); }
}
