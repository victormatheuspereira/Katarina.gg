'use strict';
/* Tela de carregamento: elo, maestria e últimas partidas dos dois times. Lê do próprio cliente do LoL; o OP.GG só entra se ele não responder.
 * Só funciona depois da seleção, quando os nomes já são públicos na tela. Nome oculto (modo streamer) continua oculto e não é pesquisado. Nada é guardado em disco. */
const { pegar } = require('./leitura'); const { lerTexto, POS } = require('./builds'); const { chances, POSICOES } = require('./runas');
const ELO = { IRON: 'Ferro', BRONZE: 'Bronze', SILVER: 'Prata', GOLD: 'Ouro', PLATINUM: 'Platina', EMERALD: 'Esmeralda', DIAMOND: 'Diamante', MASTER: 'Mestre', GRANDMASTER: 'Grão-Mestre', CHALLENGER: 'Desafiante' }, ALTO = ['MASTER', 'GRANDMASTER', 'CHALLENGER'], ROMANO = ['', 'I', 'II', 'III', 'IV'];
function lerElo(q, fila) { if (!q || !ELO[q.tier]) return null; const v = q.wins || 0, d = q.losses || 0; return { tier: q.tier, texto: ELO[q.tier] + (ALTO.includes(q.tier) ? '' : ' ' + (ROMANO[q.division] || q.division)), pdl: q.leaguePoints || 0, fila, v: d ? v : 0, d }; }
const eloDe = (r) => { const m = (r && r.queueMap) || {}; return lerElo(m.RANKED_SOLO_5x5, 'Solo') || lerElo(m.RANKED_FLEX_SR, 'Flex'); };
const lugar = (t = {}) => (t.lane === 'JUNGLE' ? 'jungle' : t.lane === 'TOP' ? 'top' : /^MID/.test(t.lane || '') ? 'mid' : t.lane === 'BOTTOM' ? (/SUPPORT/.test(t.role || '') ? 'support' : 'adc') : null);
function lerPartidas(h, puuid) {
  return (((h || {}).games || {}).games || []).filter((g) => g.gameDuration > 300 || g.gameDuration === undefined).sort((a, b) => (b.gameCreation || 0) - (a.gameCreation || 0)).map((g) => { const ident = (g.participantIdentities || []).find((i) => i.player && i.player.puuid === puuid), p = (g.participants || []).length === 1 ? g.participants[0] : (g.participants || []).find((x) => ident && x.participantId === ident.participantId); return p && { venceu: !!(p.stats || {}).win, campeao: p.championId, pos: g.mapId === 11 || !g.mapId ? lugar(p.timeline) : null }; }).filter(Boolean);
}
// Rota principal: a mais comum, se aparecer em pelo menos 40% de 5 ou mais partidas.
function rotaPrincipal(l) { const c = {}; let n = 0; for (const x of l) if (x.pos) { c[x.pos] = (c[x.pos] || 0) + 1; n++; } const [p, q] = Object.entries(c).sort((a, b) => b[1] - a[1])[0] || []; return n >= 5 && q / n >= .4 ? { pos: p, vezes: q, de: n } : null; }
// Melhor encaixe do time inteiro nas cinco rotas (cada rota uma vez).
function encaixe(ids, rotas) { const c = chances(ids, rotas); let melhor = null; const vai = (i, l, n) => { if (i === c.length) { if (!melhor || n > melhor.n) melhor = { n, l }; return; } for (const p of POSICOES) if (!l.includes(p)) vai(i + 1, [...l, p], n * ((rotas[ids[i]] || {})[p] || .004)); }; vai(0, [], 1); return melhor ? melhor.l : []; }

class Rivais {
  constructor({ acesso, builds, rotas, nomeDe, mudou, anotar }) { Object.assign(this, { acesso, builds, rotas, nomeDe, mudou, anotar }); this.lista = []; this.jogo = null; this.visto = null; this.desde = 0; }
  comecou() { if (this.jogo) this.visto = this.jogo; }
  // Durante a partida os times continuam na aba Ao vivo. Se o app abriu com o jogo rodando, busca agora.
  async naPartida() { if (!this.jogo && Date.now() > (this.proxima || 0)) { this.proxima = Date.now() + 5000; await this.passo(); } this.comecou(); }
  async passo() { // true enquanto a tela de carregamento estiver aberta
    const a = this.acesso(); if (!a) return false; const o = { auth: a.auth }, fase = await pegar(a.base + '/lol-gameflow/v1/gameflow-phase', o).catch(() => null);
    if (fase !== 'GameStart' && fase !== 'InProgress') { if (this.lista.length) this.lista = []; if (fase === 'ChampSelect' || fase === 'Lobby' || fase === 'None') this.jogo = null; return false; }
    if (!this.jogo) { const s = await pegar(a.base + '/lol-gameflow/v1/session', o).catch(() => null), d = s && s.gameData; if (!d || !d.gameId || !(d.teamOne || []).length) return fase === 'GameStart'; if (d.gameId === this.visto) return false; this.jogo = d.gameId; this.lista = []; this.desde = Date.now(); if (['CLASSIC', 'PRACTICETOOL', 'ARAM', 'SWIFTPLAY', 'URF'].includes(((d.queue || {}).gameMode || (s.map || {}).gameMode || 'CLASSIC'))) this.montar(a, o, d).catch((e) => this.anotar('ERRO', 'rivais ' + e.message)); }
    return this.jogo !== this.visto && Date.now() - this.desde < 8 * 60000;
  }
  async montar(a, o, d) {
    const jogo = this.jogo, eu = await pegar(a.base + '/lol-summoner/v1/current-summoner', o), chave = await this.nomeDe(a, o), escolhas = Object.fromEntries((d.playerChampionSelections || []).map((x) => [x.puuid, x.championId])), posDe = (x) => POS[String(x.selectedPosition || '').toUpperCase()] || null; if (jogo !== this.jogo) return;
    const monta = (time, azul) => { const cid = time.map((x) => x.championId || escolhas[x.puuid]), nomes = cid.map((id) => chave(id)), onde = encaixe(nomes.map((x) => x || '?'), this.rotas()); return time.map((x, k) => ({ bruto: { ...x, championId: cid[k] }, r: { campeao: nomes[k], azul, pos: posDe(x) || onde[k] || null, eu: x.puuid === eu.puuid, oculto: x.puuid !== eu.puuid && x.nameVisibilityType === 'HIDDEN', bot: !x.puuid || /^0{8}-/.test(x.puuid), carregando: true } })).sort((p, q) => POSICOES.indexOf(p.r.pos) - POSICOES.indexOf(q.r.pos)); };
    const um = monta(d.teamOne || [], true), dois = monta(d.teamTwo || [], false), souUm = !dois.some((x) => x.r.eu), meu = [...um, ...dois].find((x) => x.r.eu), todos = [...um, ...dois];
    for (const { r } of todos) { r.lado = r.azul === souUm ? 'meu' : 'deles'; r.meuRival = r.lado === 'deles' && !!meu && r.pos === meu.r.pos; if (r.bot || r.oculto) r.carregando = false; } for (const x of todos) if (!x.r.bot && !x.r.oculto) x.r.puuid = x.bruto.puuid;
    this.lista = todos.map((x) => x.r); this.mudou();
    // O outro time primeiro, quatro pessoas de cada vez para não pesar no cliente.
    const fila = todos.filter((x) => x.r.carregando).sort((p, q) => (p.r.lado === 'deles' ? 0 : 1) - (q.r.lado === 'deles' ? 0 : 1));
    await Promise.all([0, 1, 2, 3].map(async () => { for (let x; (x = fila.shift());) { if (jogo !== this.jogo) return; try { Object.assign(x.r, await this.jogador(a, o, x.bruto, x.r)); } catch (e) { this.anotar('ERRO', 'rival ' + e.message); } x.r.carregando = false; if (jogo === this.jogo) this.mudou(); } }));
    if (jogo === this.jogo) this.anotar('RIVAIS', todos.map(({ r: x }) => ({ c: x.campeao, lado: x.lado, pos: x.pos, elo: !!x.elo, maestria: !!x.maestria, partidas: (x.ultimas || []).length, fonte: x.fonte })));
  }
  async jogador(a, o, x, r) {
    const t = { ...o, timeout: 9000 }, u = encodeURIComponent(x.puuid), nada = () => null; let [rk, ma, h, su] = await Promise.all([pegar(`${a.base}/lol-ranked/v1/ranked-stats/${u}`, t).catch(nada), pegar(`${a.base}/lol-champion-mastery/v1/${u}/champion-mastery`, t).catch(nada), pegar(`${a.base}/lol-match-history/v1/products/lol/${u}/matches?begIndex=0&endIndex=19`, t).catch(nada), pegar(`${a.base}/lol-summoner/v2/summoners/puuid/${u}`, t).catch(nada)]);
    const s = {}; if (su && su.gameName) { s.nome = su.gameName; s.tag = su.tagLine; } let elo = eloDe(rk), jogos = lerPartidas(h, x.puuid), fonte = 'cliente';
    if ((!rk || !jogos.length) && su && su.gameName) { const g = await this.opgg(a, o, su).catch((e) => { this.anotar('RIVAIS', 'OP.GG: ' + e.message.slice(0, 120)); return null; }); if (g) { fonte = 'OP.GG'; if (!rk) { elo = g.elo; rk = {}; } if (!jogos.length) jogos = g.jogos; } }
    const m = Array.isArray(ma) ? ma.slice().sort((p, q) => q.championPoints - p.championPoints) : null, i = m ? m.findIndex((c) => c.championId === x.championId) : -1;
    if (m) s.maestria = i < 0 ? { pontos: 0, nivel: 0, lugar: null } : { pontos: m[i].championPoints, nivel: m[i].championLevel, lugar: i + 1 };
    s.elo = elo; s.semElo = !!rk && !elo; s.ultimas = jogos.slice(0, 5).map((j) => j.venceu); s.comEle = jogos.filter((j) => j.campeao === x.championId).length; s.vistas = jogos.length; s.rota = rotaPrincipal(jogos); s.naRota = s.rota && r.pos ? s.rota.pos === r.pos : null;
    s.main = s.maestria && s.maestria.lugar ? (s.maestria.lugar === 1 && s.maestria.pontos >= 20000 ? 'main' : s.maestria.lugar <= 5 && s.maestria.pontos >= 20000 ? 'conhece' : 'fora') : s.maestria ? 'fora' : null; s.fonte = fonte; return s;
  }
  // O melhor elo da temporada, que o cliente do LoL não mostra.
  async pico(a, o, su) {
    this.regiao = this.regiao || (await pegar(a.base + '/riotclient/region-locale', o)).region; await this.builds.ligar(); const r = await this.builds.rpc('tools/call', { name: 'lol_get_summoner_profile', arguments: { game_name: su.nome, tag_line: su.tag, region: this.regiao, desired_output_fields: ['data.summoner.current_season_high_tiers.rank_entries[].game_type', 'data.summoner.current_season_high_tiers.rank_entries[].high_rank_info.{division,lp,tier}'] } }, 13); if (r.isError) return null;
    const d = lerTexto(r.content[0].text).data, l = ((d && d.summoner && d.summoner.current_season_high_tiers) || {}).rank_entries || [], de = (t) => { const x = l.find((y) => y.game_type === t), h = x && x.high_rank_info; return h && h.tier ? lerElo({ tier: h.tier, division: h.division, leaguePoints: h.lp }, '') : null; }; return { solo: de('SOLORANKED'), flex: de('FLEXRANKED') };
  }
  async opgg(a, o, su) {
    this.regiao = this.regiao || (await pegar(a.base + '/riotclient/region-locale', o)).region; const q = { game_name: su.gameName, tag_line: su.tagLine, region: this.regiao }; await this.builds.ligar(); const pede = (name, c, n) => this.builds.rpc('tools/call', { name, arguments: { ...q, ...c } }, n).then((r) => { if (r.isError) throw new Error(r.content[0].text); return lerTexto(r.content[0].text).data; });
    const [p, m] = await Promise.all([pede('lol_get_summoner_profile', { desired_output_fields: ['data.summoner.league_stats[].tier_info.{division,lp,tier}', 'data.summoner.league_stats[].{game_type,win,lose}'] }, 11), pede('lol_list_summoner_matches', { limit: 20, desired_output_fields: ['data.game_history[].participants[].stats.result', 'data.game_history[].participants[].{champion_id,position}', 'data.game_history[].{created_at,game_type}'] }, 12)]);
    const f = (t) => { const l = (p.summoner.league_stats || []).find((x) => x.game_type === t); return l && l.tier_info && l.tier_info.tier ? { tier: l.tier_info.tier, division: l.tier_info.division, leaguePoints: l.tier_info.lp, wins: l.win, losses: l.lose } : null; };
    return { elo: lerElo(f('SOLORANKED'), 'Solo') || lerElo(f('FLEXRANKED'), 'Flex'), jogos: (m.game_history || []).filter((g) => g.participants && g.participants[0]).map((g) => ({ venceu: /^WIN/i.test(g.participants[0].stats.result), campeao: g.participants[0].champion_id, pos: /ARAM|ARENA/.test(g.game_type) ? null : { TOP: 'top', JUNGLE: 'jungle', MID: 'mid', ADC: 'adc', SUPPORT: 'support' }[g.participants[0].position] || null })) };
  }
}
module.exports = { Rivais, lerElo, eloDe, lerPartidas, rotaPrincipal, encaixe };
