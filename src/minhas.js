'use strict';
// Seu perfil: elo, últimas partidas e o seu normal de farm e visão. Lê do cliente do LoL e não guarda em disco.
const { pegar } = require('./leitura'); const { eloDe } = require('./rivais');
const lugar = (t = {}) => (t.lane === 'JUNGLE' ? 'jungle' : t.lane === 'TOP' ? 'top' : /^MID/.test(t.lane || '') ? 'mid' : t.lane === 'BOTTOM' ? (/SUPPORT/.test(t.role || '') ? 'support' : 'adc') : null);
function lerMinhas(h, puuid) {
  return (((h || {}).games || {}).games || []).filter((g) => (g.gameDuration || 0) > 300).sort((a, b) => (b.gameCreation || 0) - (a.gameCreation || 0)).map((g) => {
    const i = (g.participantIdentities || []).find((x) => x.player && x.player.puuid === puuid), p = (g.participants || []).length === 1 ? g.participants[0] : (g.participants || []).find((x) => i && x.participantId === i.participantId); if (!p) return null; const s = p.stats || {}, min = g.gameDuration / 60, cs = (s.totalMinionsKilled || 0) + (s.neutralMinionsKilled || 0);
    return { quando: g.gameCreation || 0, seg: g.gameDuration, mapa: g.mapId, campeao: p.championId, venceu: !!s.win, kda: [s.kills || 0, s.deaths || 0, s.assists || 0], cs, csMin: +(cs / min).toFixed(1), visaoMin: +((s.visionScore || 0) / min).toFixed(2), pos: g.mapId === 11 ? lugar(p.timeline) : null, itens: [0, 1, 2, 3, 4, 5].map((k) => s['item' + k]).filter(Boolean) };
  }).filter(Boolean);
}
// Média das suas partidas na mesma rota; com menos de 3, não arrisca um número.
function normalDe(l, pos) { const f = l.filter((x) => x.mapa === 11 && x.pos === pos); if (f.length < 3) return null; const m = (k) => f.reduce((s, x) => s + x[k], 0) / f.length; return { farm: +m('csMin').toFixed(1), visao: +m('visaoMin').toFixed(2), de: f.length }; }
class Minhas {
  constructor({ acesso, nomeDe, mudou, anotar }) { Object.assign(this, { acesso, nomeDe, mudou, anotar }); this.dados = null; this.proxima = 0; }
  velho() { this.proxima = Math.min(this.proxima, Date.now() + 20000); }
  async passo() {
    if (this.indo || Date.now() < this.proxima) return; const a = this.acesso(); if (!a) { this.dados = null; return; } this.indo = true;
    try { const o = { auth: a.auth, timeout: 9000 }, eu = await pegar(a.base + '/lol-summoner/v1/current-summoner', o), u = encodeURIComponent(eu.puuid), [rk, h, nome] = await Promise.all([pegar(`${a.base}/lol-ranked/v1/ranked-stats/${u}`, o).catch(() => null), pegar(`${a.base}/lol-match-history/v1/products/lol/${u}/matches?begIndex=0&endIndex=19`, o), this.nomeDe(a, o)]);
      const lista = lerMinhas(h, eu.puuid).map((x) => ({ ...x, campeao: nome(x.campeao) })); this.dados = { elo: eloDe(rk), lista }; this.proxima = Date.now() + 600000; this.anotar('PERFIL', `${lista.length} partidas lidas`); this.mudou();
    } catch (e) { this.proxima = Date.now() + 60000; this.anotar('PERFIL', 'não li agora: ' + e.message); } finally { this.indo = false; }
  }
  normal(pos) { return this.dados ? normalDe(this.dados.lista, pos) : null; }
}
module.exports = { Minhas, lerMinhas, normalDe };
