'use strict'; /* O que o OP.GG mostra que cada campeão realmente compra, separado por jeito de jogar (AP ou AD).
 * Cada item vira { t: fração das partidas em que aparece, v: quanto vence a mais que os outros itens da mesma vaga, n: partidas }. */
const tipoDe = (item) => { const s = (item || {}).stats || {}; return (s.ap > 0) === (s.ad > 0) ? null : s.ap > 0 ? 'AP' : 'AD'; };
// guias: respostas do OP.GG por confronto. pega(id) devolve o item do catálogo.
function resumirItens(guias, pega) {
  const tot = { AP: 0, AD: 0, G: 0 }, soma = {};
  for (const g of guias) for (const vaga of g.single_items || []) {
    const l = (vaga.items || []).map((x) => ({ id: x.ids[0], n: x.play, w: x.win, i: pega(x.ids[0]) })).filter((x) => x.i && x.i.final && !x.i.bota), n = l.reduce((s, x) => s + x.n, 0), media = n ? l.reduce((s, x) => s + x.w, 0) / n : .5;
    for (const x of l) { const t = tipoDe(x.i); if (vaga.depth === 1) { tot.G += x.n; if (t) tot[t] += x.n; } const o = (soma[x.i.id] = soma[x.i.id] || { t, n: 0, d: 0 }); o.n += x.n; o.d += x.w - x.n * media; }
  }
  const de = (est) => { const base = tot[est]; if (base < 60) return null; const parte = est === 'G' ? 1 : base / (tot.AP + tot.AD || 1), o = {};
    for (const [id, x] of Object.entries(soma)) { if (est !== 'G' && x.t && x.t !== est) continue; const n = x.n * (x.t ? 1 : parte), t = Math.min(1, n / base); if (t >= .02 && n >= 12) o[id] = { t: +t.toFixed(2), v: +(x.d / (x.n + 150)).toFixed(3), n: Math.round(n) }; } return o; };
  const fim = {}; for (const e of ['G', 'AP', 'AD']) { const x = de(e); if (x) fim[e] = x; } return { itens: fim, ap: tot.AP / (tot.AP + tot.AD || 1), jogos: tot.G };
}
// Trio mais usado de cada jeito, entre os três primeiros itens.
function trios(guias, pega) {
  const c = {}; for (const g of guias) for (const x of g.core_items || []) { const l = x.ids.filter((i) => (pega(i) || {}).final && !pega(i).bota), t = tipoDe(pega(l[0])); if (!t || l.length !== 3) continue; const o = (c[t] = c[t] || {}), k = l.join(); (o[k] = o[k] || { ids: l, jogos: 0, ganhas: 0 }); o[k].jogos += x.play; o[k].ganhas += x.win; }
  return Object.fromEntries(Object.entries(c).map(([t, o]) => [t, Object.values(o).sort((a, z) => z.jogos - a.jogos)[0]]));
}
module.exports = { resumirItens, trios, tipoDe };
