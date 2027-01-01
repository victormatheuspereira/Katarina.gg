'use strict';
/* Perfil de outros jogadores pelo OP.GG: usado quando o LoL está fechado ou quando o cliente não responde.
 * A resposta é convertida para o formato do cliente do LoL, então o resto do app lê os dois do mesmo jeito. Nada é guardado em disco. */
const { lerTexto } = require('./builds');
const FILA = { SOLORANKED: 420, FLEXRANKED: 440, NORMAL: 490, ARAM: 450, URF: 900, ARENA: 1700, CLASH: 700 }, LUGAR = { TOP: ['TOP', 'SOLO'], JUNGLE: ['JUNGLE', 'NONE'], MID: ['MIDDLE', 'SOLO'], ADC: ['BOTTOM', 'CARRY'], SUPPORT: ['BOTTOM', 'SUPPORT'] };
// Tags que dizem o servidor. As outras são escolhidas pelo jogador e não dizem nada.
const TAGS = { BR1: 'BR', KR1: 'KR', EUW: 'EUW', EUNE: 'EUNE', NA1: 'NA', LAN: 'LAN', LAS: 'LAS', JP1: 'JP', OCE: 'OCE', TR1: 'TR' };
const simples = (t) => String(t || '').normalize('NFD').toLowerCase().replace(/&/g, '').replace(/[^a-z]/g, ''), OUTROS = { wukong: 'MonkeyKing', nunuwillump: 'Nunu', renataglasc: 'Renata' };
// "Kai'Sa" vira "Kaisa", o nome que o resto do app usa.
function campeoesDe(cat) { const m = { ...OUTROS }; for (const c of Object.values(cat)) { m[simples(c.nome)] = c.id; m[simples(c.id)] = c.id; } return (n) => m[simples(n)] || String(n || '').replace(/[^A-Za-z]/g, ''); }
const numeros = (x, venceu) => { const s = x.stats || {}, r = x.rune || {}; return { championId: x.champion_name, spell1Id: (x.spells || [])[0], spell2Id: (x.spells || [])[1], timeline: { lane: (LUGAR[x.position] || [])[0], role: (LUGAR[x.position] || [])[1] },
  stats: { win: venceu, kills: s.kill, deaths: s.death, assists: s.assist, champLevel: s.champion_level, goldEarned: s.gold_earned, totalMinionsKilled: s.minion_kill, neutralMinionsKilled: s.neutral_minion_kill, totalDamageDealtToChampions: s.total_damage_dealt_to_champions, totalDamageTaken: s.total_damage_taken, visionWardsBoughtInGame: s.vision_wards_bought_in_game, largestMultiKill: s.largest_multi_kill, perk0: r.primary_rune_id, perkSubStyle: r.secondary_page_id, ...Object.fromEntries((x.items || []).slice(0, 6).map((i, k) => ['item' + k, i])) } }; };
const jogoDe = (g) => ({ gameId: g.id, queueId: FILA[g.game_type] ?? -1, gameCreation: Date.parse(g.created_at), gameDuration: g.game_length_second, mapId: g.game_map === 'SUMMONERS_RIFT' ? 11 : g.game_map === 'HOWLING_ABYSS' ? 12 : 0 });
class Opgg {
  constructor({ builds, regiao, campeoes }) { Object.assign(this, { builds, regiao, nomeDe: campeoesDe(campeoes) }); this.quando = new Map(); this.vistos = new Map(); }
  async pedir(name, args) { await this.builds.ligar(); const r = await this.builds.rpc('tools/call', { name, arguments: args }, 21); if (r.isError) throw Object.assign(new Error('OP.GG: ' + r.content[0].text.slice(0, 120)), { nao: /not found/i.test(r.content[0].text) }); const t = r.content[0].text; return (/^\s*\{/.test(t) ? JSON.parse(t) : lerTexto(t)).data; }
  regioes(tag) { return [...new Set([this.regiao() || 'BR', TAGS[String(tag).toUpperCase()]].filter(Boolean))]; }
  // Procura o jogador no servidor dele e, se a tag disser outro, também no outro. Devolve null se ele não existir.
  // A mesma busca repetida em 2 minutos (a sugestão e o Enter, por exemplo) usa a resposta que já chegou.
  jogador(nome, tag, novo) {
    const k = simplesNick(nome) + '#' + simplesNick(tag), g = this.vistos.get(k); if (g && !novo && Date.now() - g.em < 120000) return g.p; const p = this.buscar(nome, tag); this.vistos.delete(k); this.vistos.set(k, { em: Date.now(), p }); if (this.vistos.size > 40) this.vistos.delete(this.vistos.keys().next().value);
    p.then((j) => { if (!j) this.vistos.delete(k); }, () => this.vistos.delete(k)); return p;
  }
  async buscar(nome, tag) {
    let erro = null; for (const r of await Promise.all(this.regioes(tag).map((region) => this.noServidor(nome, tag, region).catch((e) => { erro = erro || e; return null; })))) if (r) return r; if (erro) throw erro; return null;
  }
  async noServidor(nome, tag, region) {
      const d = await this.pedir('lol_get_summoner_profile', { game_name: nome, tag_line: tag, region, desired_output_fields: ['data.summoner.{game_name,tagline,level,profile_image_url,updated_at}', 'data.summoner.league_stats[].{game_type,win,lose}', 'data.summoner.league_stats[].tier_info.{division,lp,tier}', 'data.summoner.current_season_high_tiers.rank_entries[].game_type', 'data.summoner.current_season_high_tiers.rank_entries[].high_rank_info.{division,lp,tier}'] }).catch((e) => { if (e.nao || /not found/i.test(e.message)) return null; throw e; }), s = d && d.summoner; if (!s || !s.game_name) return null;
      const fila = (l, f) => { const x = (l || []).find((y) => y.game_type === f), t = x && (x.tier_info || x.high_rank_info); return t && t.tier ? { tier: t.tier, division: t.division, leaguePoints: t.lp, wins: x.win || 0, losses: x.lose || 0 } : null; }, hi = (s.current_season_high_tiers || {}).rank_entries;
      return { region, quando: Date.parse(s.updated_at) || 0, conta: { nome: s.game_name, tag: s.tagline, nivel: s.level || null, icone: +(/profileIcon(\d+)/.exec(s.profile_image_url || '') || [])[1] || null }, filas: { queueMap: { RANKED_SOLO_5x5: fila(s.league_stats, 'SOLORANKED'), RANKED_FLEX_SR: fila(s.league_stats, 'FLEXRANKED') } }, melhor: { solo: fila(hi, 'SOLORANKED'), flex: fila(hi, 'FLEXRANKED') } };
  }
  // Ao abrir um perfil pela busca, as partidas são pedidas junto com o perfil, e não depois dele. Cada pedido adiantado serve uma vez só.
  adiantar(nome, tag) { this.antes = new Map(); for (const region of this.regioes(tag)) { const p = this.lerPartidas({ conta: { nome, tag }, region }); p.catch(() => {}); this.antes.set(region + '|' + simplesNick(nome) + '#' + simplesNick(tag), { em: Date.now(), p }); } }
  async partidas(j) {
    const k = j.region + '|' + simplesNick(j.conta.nome) + '#' + simplesNick(j.conta.tag), x = this.antes && this.antes.get(k); if (x) { this.antes.delete(k); if (Date.now() - x.em < 20000) { try { return await x.p; } catch { /* pede de novo */ } } } return this.lerPartidas(j);
  }
  async lerPartidas(j) {
    const d = await this.pedir('lol_list_summoner_matches', { game_name: j.conta.nome, tag_line: j.conta.tag, region: j.region, limit: 20, desired_output_fields: ['data.game_history[].{created_at,game_length_second,game_map,game_type,id}', 'data.game_history[].participants[].{champion_name,position,items[],spells[]}', 'data.game_history[].participants[].rune.{primary_rune_id,secondary_page_id}', 'data.game_history[].participants[].stats.{kill,death,assist,champion_level,gold_earned,minion_kill,neutral_minion_kill,result,total_damage_dealt_to_champions}'] });
    return { games: { games: (d.game_history || []).filter((g) => g.participants && g.participants[0]).map((g) => { const x = g.participants[0]; this.quando.set(g.id, { region: j.region, created_at: g.created_at, jogo: jogoDe(g) }); return { ...jogoDe(g), participants: [{ participantId: 1, ...numeros(x, /^WIN/i.test((x.stats || {}).result)) }] }; }) } };
  }
  // O placar dos dois times. "eu" é o jogador do perfil aberto.
  async partida(id, conta) {
    const q = this.quando.get(id); if (!q) throw new Error('Os detalhes desta partida não estão mais disponíveis.'); const d = await this.pedir('lol_get_summoner_game_detail', { game_id: id, created_at: q.created_at, region: q.region, desired_output_fields: ['data.game_detail.teams[].{key,banned_champions_names[]}', 'data.game_detail.teams[].game_stat.{is_win,tower_kill,dragon_kill,baron_kill}', 'data.game_detail.teams[].participants[].{champion_name,position,items[],spells[]}', 'data.game_detail.teams[].participants[].summoner.{game_name,tagline}', 'data.game_detail.teams[].participants[].rune.{primary_rune_id,secondary_page_id}', 'data.game_detail.teams[].participants[].stats.{kill,death,assist,champion_level,gold_earned,minion_kill,neutral_minion_kill,total_damage_dealt_to_champions,total_damage_taken,vision_wards_bought_in_game,largest_multi_kill}'] });
    const ts = ((d.game_detail || {}).teams || []), igual = (s) => s && simplesNick(s.game_name) === simplesNick(conta.nome) && simplesNick(s.tagline) === simplesNick(conta.tag), ids = [], ps = []; let n = 0;
    for (const t of ts) for (const x of t.participants || []) { n++; const s = x.summoner || {}; ids.push({ participantId: n, player: { puuid: igual(s) ? 'eu' : '', gameName: s.game_name || '', tagLine: s.tagline || '' } }); ps.push({ participantId: n, teamId: t.key === 'BLUE' ? 100 : 200, ...numeros(x, !!(t.game_stat || {}).is_win) }); }
    return { ...q.jogo, participantIdentities: ids, participants: ps, teams: ts.map((t) => ({ teamId: t.key === 'BLUE' ? 100 : 200, towerKills: (t.game_stat || {}).tower_kill, dragonKills: (t.game_stat || {}).dragon_kill, baronKills: (t.game_stat || {}).baron_kill, bans: (t.banned_champions_names || []).filter(Boolean).map((c) => ({ championId: c })) })) };
  }
}
// O LoL copia o nick com marcas invisíveis em volta, e elas atrapalham a busca.
const limpar = (t) => String(t || '').replace(/[\p{Cf}\p{Cc}]/gu, '').replace(/\s+/g, ' ').trim(), simplesNick = (t) => limpar(t).normalize('NFKC').toLowerCase().replace(/\s/g, '');
module.exports = { Opgg, campeoesDe, limpar, simplesNick, TAGS };
