'use strict';
/* PDL ao longo do tempo. O cliente do LoL só diz o PDL de agora, então o app anota cada mudança e liga à partida que a causou.
 * Fica só neste Mac, e só para as contas que já foram abertas nele. */
const TIERS = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER'], DIV = { IV: 0, III: 1, II: 2, I: 3 };
// Elo em uma escala só: cada divisão vale 100. De Mestre para cima não há divisão.
function total(q) { const t = q ? TIERS.indexOf(q.tier) : -1; if (t < 0) return null; return (t >= 7 ? 2800 : t * 400 + (DIV[(/ (IV|III|II|I)$/.exec(q.texto) || [])[1]] || 0) * 100) + (q.pdl || 0); }
const FILA = { solo: 'Ranqueada solo', flex: 'Ranqueada flex' };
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
module.exports = { Pdl, total, TIERS };
