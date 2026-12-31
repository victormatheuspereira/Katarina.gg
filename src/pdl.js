'use strict';
/* PDL ao longo do tempo. O cliente do LoL só diz o PDL de agora, então o app anota cada mudança e liga à partida que a causou.
 * Fica só neste Mac, e só para as contas que já foram abertas nele. */
const TIERS = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER'], DIV = { IV: 0, III: 1, II: 2, I: 3 };
// Elo em uma escala só: cada divisão vale 100. De Mestre para cima não há divisão.
function total(q) { const t = q ? TIERS.indexOf(q.tier) : -1; if (t < 0) return null; return (t >= 7 ? 2800 : t * 400 + (DIV[(/ (IV|III|II|I)$/.exec(q.texto) || [])[1]] || 0) * 100) + (q.pdl || 0); }
const FILA = { solo: 'Ranqueada solo', flex: 'Ranqueada flex' };
// O contrário de total(): o elo que vale aquele número.
const NOMES = ['Ferro', 'Bronze', 'Prata', 'Ouro', 'Platina', 'Esmeralda', 'Diamante'];
function eloDoTotal(n) { n = Math.max(0, Math.round(n)); if (n >= 2800) return { tier: 'MASTER', texto: 'Mestre', pdl: n - 2800 }; const t = Math.floor(n / 400); return { tier: TIERS[t], texto: `${NOMES[t]} ${['IV', 'III', 'II', 'I'][Math.floor((n % 400) / 100)]}`, pdl: n % 100 }; }
const DIAS = 14, MEDIA = 20;
/* A curva das últimas duas semanas, uma marca por ranqueada. O LoL só diz o PDL de agora, então a conta volta no tempo a partir dele:
 * onde o app anotou o PDL, vale o anotado; no resto, vitórias e derrotas pela média de PDL da própria conta (ou 20), marcadas com 'aprox'. */
function curva(lista, fila, q, anotados = [], ganhos = {}, agora = Date.now()) {
  const n0 = total(q); if (n0 == null) return null; const nome = FILA[fila], j = lista.filter((x) => x.fila === nome && x.quando >= agora - DIAS * 864e5 && x.seg >= 300).sort((a, b) => b.quando - a.quando), fim = (x) => x.quando + x.seg * 1000;
  const g = lista.filter((x) => x.fila === nome && ganhos[x.id]).map((x) => Math.abs(ganhos[x.id])), media = g.length >= 3 ? Math.round(g.reduce((a, b) => a + b, 0) / g.length) : MEDIA, l = []; let t = n0, certo = true;
  j.forEach((x, k) => {
    const ate = k ? fim(j[k - 1]) : Infinity, a = k ? anotados.filter((y) => y.t >= fim(x) && y.t < ate).pop() : null; if (a) { t = a.total; certo = true; }
    l.push({ t: fim(x), ...(a ? { tier: a.tier, texto: a.texto, pdl: a.pdl } : k ? eloDoTotal(t) : { tier: q.tier, texto: q.texto, pdl: q.pdl }), total: t, venceu: !!x.venceu, aprox: !certo, exato: ganhos[x.id] != null });
    const d = ganhos[x.id]; if (d == null) certo = false; t = Math.max(0, t - (d ?? (x.venceu ? media : -media)));
  });
  if (j.length) l.push({ t: j[j.length - 1].quando, ...eloDoTotal(t), total: t, aprox: !certo, inicio: true }); const v = j.filter((x) => x.venceu).length; return { dias: DIAS, n: j.length, v, d: j.length - v, pontos: l.reverse(), aprox: l.some((x) => x.aprox) };
}
class Pdl {
  constructor(dados, salvar) { this.d = dados && typeof dados === 'object' ? dados : {}; this.salvar = salvar; }
  anotar(puuid, fila, q, quando = Date.now()) {
    const n = total(q); if (n == null || !FILA[fila]) return false; const c = (this.d[puuid] = this.d[puuid] || {}), l = (c[fila] = c[fila] || []), u = l[l.length - 1];
    if (u && u.total === n && u.tier === q.tier) return false; l.push({ t: quando, tier: q.tier, texto: q.texto, pdl: q.pdl, total: n }); if (l.length > 800) l.splice(0, l.length - 800); this.salvar(this.d); return true;
  }
  de(puuid) { const c = this.d[puuid] || {}; return { solo: c.solo || [], flex: c.flex || [] }; }
  // Só dá um valor à partida quando ela é a única daquela fila entre duas mudanças. Na dúvida, não inventa.
  ganhos(puuid, lista) {
    const o = {}; for (const [f, nome] of Object.entries(FILA)) { const l = this.de(puuid)[f]; for (let k = 1; k < l.length; k++) { const j = lista.filter((x) => { const fim = x.quando + x.seg * 1000; return x.id && x.fila === nome && fim > l[k - 1].t && fim <= l[k].t; }), d = l[k].total - l[k - 1].total; if (j.length === 1 && Math.abs(d) <= 150 && d > 0 === j[0].venceu) o[j[0].id] = d; } } return o;
  }
  esquecer(puuid) { delete this.d[puuid]; this.salvar(this.d); }
}
module.exports = { Pdl, total, curva, eloDoTotal, TIERS };
