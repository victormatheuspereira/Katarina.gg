'use strict';
// Força dos campeões em cada elo. O OP.GG entrega um campeão por vez; aqui o app junta todos, poucos de cada vez, e guarda.
const { lerTexto } = require('./builds'), { NOME } = require('./marca');
const ELOS = { iron: 'Ferro', bronze: 'Bronze', silver: 'Prata', gold: 'Ouro', platinum: 'Platina', emerald: 'Esmeralda', diamond: 'Diamante', master_plus: 'Mestre ou acima' };
const DO_LOL = { IRON: 'iron', BRONZE: 'bronze', SILVER: 'silver', GOLD: 'gold', PLATINUM: 'platinum', EMERALD: 'emerald', DIAMOND: 'diamond', MASTER: 'master_plus', GRANDMASTER: 'master_plus', CHALLENGER: 'master_plus' };
const CAMPOS = ['data.summary.positions[].name', 'data.summary.positions[].stats.{win_rate,pick_rate,ban_rate,play,tier_data}'], ROTAS = ['top', 'jungle', 'mid', 'adc', 'support'];
async function umCampeao(b, id, elo, pos) {
  const r = await b.rpc('tools/call', { name: 'lol_get_champion_analysis', arguments: { game_mode: 'ranked', champion: id.toUpperCase(), position: pos, tier: elo, desired_output_fields: CAMPOS, client_app: NOME + '/0.1.0' } }, 6); if (r.isError) throw new Error(r.content[0].text.slice(0, 160));
  return ((lerTexto(r.content[0].text).data.summary || {}).positions || []).filter((p) => p.stats && p.stats.play >= 100 && p.stats.tier_data).map((p) => [p.name.toLowerCase(), { id, faixa: p.stats.tier_data.tier, ordem: p.stats.tier_data.rank, vit: p.stats.win_rate, esc: p.stats.pick_rate, ban: p.stats.ban_rate, jogos: p.stats.play }]);
}
async function buscarElo(b, campeoes, elo, andou = () => {}) {
  if (!ELOS[elo]) throw new Error('elo desconhecido'); await b.ligar(); const o = Object.fromEntries(ROTAS.map((r) => [r, []])), ids = Object.keys(campeoes); let k = 0, feitos = 0, ruins = 0;
  await Promise.all([0, 1, 2].map(async () => { while (k < ids.length) { const id = ids[k++]; try { for (const [rota, x] of await umCampeao(b, id, elo, (b.base.builds[id] || {}).principal || 'mid')) if (o[rota]) o[rota].push(x); } catch (e) { if (++ruins > 12) throw e; } andou(Math.round(++feitos / ids.length * 100)); } }));
  for (const l of Object.values(o)) l.sort((x, y) => x.ordem - y.ordem); if (Object.values(o).some((l) => l.length < 15)) throw new Error('Vieram poucos campeões neste elo.'); return o;
}
module.exports = { ELOS, DO_LOL, buscarElo };
