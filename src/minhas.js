'use strict';
// Seu perfil: reconhece a conta aberta no cliente do LoL, com elo, últimas partidas e o seu normal de farm e visão. Nada disso é guardado em disco.
const { pegar } = require('./leitura'); const { eloDe, lerElo } = require('./rivais');
const lugar = (t = {}) => (t.lane === 'JUNGLE' ? 'jungle' : t.lane === 'TOP' ? 'top' : /^MID/.test(t.lane || '') ? 'mid' : t.lane === 'BOTTOM' ? (/SUPPORT/.test(t.role || '') ? 'support' : 'adc') : null);
const FILAS = { 0: 'Personalizada', 400: 'Normal alternada', 420: 'Ranqueada solo', 430: 'Normal às cegas', 440: 'Ranqueada flex', 450: 'ARAM', 480: 'Partida rápida', 490: 'Normal', 700: 'Clash', 900: 'URF', 1700: 'Arena', 1900: 'URF' };
const nomeFila = (g) => FILAS[g.queueId] || (g.mapId === 12 ? 'ARAM' : g.mapId === 11 ? 'Normal' : 'Outro modo');
const itensDe = (s) => [0, 1, 2, 3, 4, 5].map((k) => s['item' + k]).filter(Boolean);
function lerMinhas(h, puuid) {
  return (((h || {}).games || {}).games || []).filter((g) => (g.gameDuration || 0) > 300).sort((a, b) => (b.gameCreation || 0) - (a.gameCreation || 0)).map((g) => {
    const i = (g.participantIdentities || []).find((x) => x.player && x.player.puuid === puuid), p = (g.participants || []).length === 1 ? g.participants[0] : (g.participants || []).find((x) => i && x.participantId === i.participantId); if (!p) return null; const s = p.stats || {}, min = g.gameDuration / 60, cs = (s.totalMinionsKilled || 0) + (s.neutralMinionsKilled || 0);
    return { id: g.gameId || null, fila: nomeFila(g), quando: g.gameCreation || 0, seg: g.gameDuration, mapa: g.mapId, campeao: p.championId, nivel: s.champLevel || null, feiticos: [p.spell1Id, p.spell2Id].filter(Boolean), dano: s.totalDamageDealtToChampions || 0, venceu: !!s.win, kda: [s.kills || 0, s.deaths || 0, s.assists || 0], cs, csMin: +(cs / min).toFixed(1), visaoMin: +((s.visionScore || 0) / min).toFixed(2), pos: g.mapId === 11 ? lugar(p.timeline) : null, itens: itensDe(s) };
  }).filter(Boolean);
}
// Média das suas partidas na mesma rota; com menos de 3, não arrisca um número.
function normalDe(l, pos) { const f = l.filter((x) => x.mapa === 11 && x.pos === pos); if (f.length < 3) return null; const m = (k) => f.reduce((s, x) => s + x[k], 0) / f.length; return { farm: +m('csMin').toFixed(1), visao: +m('visaoMin').toFixed(2), de: f.length }; }
// Resumo das partidas lidas: vitórias, KDA, campeões e rotas mais jogados.
function resumir(l) {
  const kda = (x) => { const [k, d, a] = [0, 1, 2].map((n) => x.reduce((s, j) => s + j.kda[n], 0)); return { k: +(k / x.length).toFixed(1), d: +(d / x.length).toFixed(1), a: +(a / x.length).toFixed(1), razao: d ? +((k + a) / d).toFixed(1) : null }; }, conta = (c) => { const o = new Map(); for (const x of l) if (x[c]) o.set(x[c], [...(o.get(x[c]) || []), x]); return [...o].sort((a, b) => b[1].length - a[1].length); };
  if (!l.length) return null; return { n: l.length, v: l.filter((x) => x.venceu).length, kda: kda(l), campeoes: conta('campeao').slice(0, 6).map(([id, x]) => ({ id, n: x.length, v: x.filter((j) => j.venceu).length, kda: kda(x), farm: +(x.reduce((s, j) => s + j.csMin, 0) / x.length).toFixed(1) })), rotas: conta('pos').map(([pos, x]) => ({ pos, n: x.length, v: x.filter((j) => j.venceu).length })) };
}
// Uma partida inteira, com os dois times.
function lerPartida(g, puuid) {
  const quem = Object.fromEntries((g.participantIdentities || []).map((i) => [i.participantId, i.player || {}])), l = (g.participants || []).map((p) => { const s = p.stats || {}, j = quem[p.participantId] || {}; return { time: p.teamId, eu: !!puuid && j.puuid === puuid, nome: j.gameName || j.summonerName || '', tag: j.tagLine || '', campeao: p.championId, nivel: s.champLevel || null, kda: [s.kills || 0, s.deaths || 0, s.assists || 0], cs: (s.totalMinionsKilled || 0) + (s.neutralMinionsKilled || 0), ouro: s.goldEarned || 0, dano: s.totalDamageDealtToChampions || 0, visao: s.visionScore || 0, itens: itensDe(s), venceu: !!s.win }; });
  const meu = (l.find((x) => x.eu) || l[0] || {}).time; return [...new Set(l.map((x) => x.time))].sort((a, b) => (b === meu) - (a === meu)).map((t) => { const js = l.filter((x) => x.time === t); return { meu: t === meu, venceu: js.some((x) => x.venceu), abates: js.reduce((s, x) => s + x.kda[0], 0), ouro: js.reduce((s, x) => s + x.ouro, 0), jogadores: js }; });
}
class Minhas {
  constructor({ acesso, nomeDe, mudou, anotar }) { Object.assign(this, { acesso, nomeDe, mudou, anotar }); this.dados = null; this.proxima = 0; this.quem = null; this.vistas = new Map(); }
  velho() { this.proxima = Math.min(this.proxima, Date.now() + 20000); }
  sair() { if (!this.quem && !this.dados) return; this.quem = null; this.dados = null; this.proxima = 0; this.vistas.clear(); this.mudou(); }
  async passo() {
    if (this.indo) return; const a = this.acesso(); if (!a) return this.sair(); this.indo = true;
    try {
      const o = { auth: a.auth, timeout: 9000 }, eu = await pegar(a.base + '/lol-summoner/v1/current-summoner', o); if (!eu || !eu.puuid) return;
      if (eu.puuid !== this.quem) { if (this.quem) this.anotar('PERFIL', 'outra conta aberta no cliente'); this.quem = eu.puuid; this.proxima = 0; this.vistas.clear(); this.dados = { conta: this.conta(eu), lendo: true, lista: [] }; this.mudou(); }
      if (Date.now() < this.proxima) return;
      const u = encodeURIComponent(eu.puuid), [rk, h, nome] = await Promise.all([pegar(`${a.base}/lol-ranked/v1/ranked-stats/${u}`, o).catch(() => null), pegar(`${a.base}/lol-match-history/v1/products/lol/${u}/matches?begIndex=0&endIndex=19`, o), this.nomeDe(a, o)]); if (this.quem !== eu.puuid) return;
      const lista = lerMinhas(h, eu.puuid).map((x) => ({ ...x, campeao: nome(x.campeao) })), q = (rk && rk.queueMap) || {};
      this.dados = { conta: this.conta(eu), elo: eloDe(rk), solo: lerElo(q.RANKED_SOLO_5x5, 'Solo'), flex: lerElo(q.RANKED_FLEX_SR, 'Flex'), semElo: !rk, lista, resumo: resumir(lista) }; this.proxima = Date.now() + 600000; this.anotar('PERFIL', `${lista.length} partidas lidas`); this.mudou();
    } catch (e) { this.proxima = Math.max(this.proxima, Date.now() + 30000); if (this.dados && this.dados.lendo) { this.dados = { ...this.dados, lendo: false, erro: true }; this.mudou(); } this.anotar('PERFIL', 'não li agora: ' + e.message); } finally { this.indo = false; }
  }
  conta(eu) { return { nome: eu.gameName || eu.displayName || '', tag: eu.tagLine || '', nivel: eu.summonerLevel || null, icone: eu.profileIconId ?? null }; }
  async partida(id) {
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Essa partida não tem detalhes.'); if (this.vistas.has(id)) return this.vistas.get(id); const a = this.acesso(), dono = this.quem; if (!a) throw new Error('Abra o cliente do LoL para ver os detalhes.'); const o = { auth: a.auth, timeout: 9000 };
    const [g, nome] = await Promise.all([pegar(`${a.base}/lol-match-history/v1/games/${id}`, o), this.nomeDe(a, o)]), t = lerPartida(g, dono); for (const x of t) for (const j of x.jogadores) j.campeao = nome(j.campeao); if (dono === this.quem) this.vistas.set(id, t); return t;
  }
  normal(pos) { return this.dados ? normalDe(this.dados.lista, pos) : null; }
}
module.exports = { Minhas, lerMinhas, normalDe, resumir, lerPartida };
