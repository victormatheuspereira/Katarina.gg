'use strict';
// Lê a API local oficial da partida (Live Client Data, porta 2999). Só leitura, nada de memória do jogo.
const https = require('https'), http = require('http');
function pegar(url, opc = {}) {
  return new Promise((ok, erro) => {
    const u = new URL(url); if (u.hostname !== '127.0.0.1') return erro(new Error('só endereços locais'));
    // O certificado da Riot é próprio; a exceção vale apenas para 127.0.0.1 (checado acima).
    const r = (u.protocol === 'https:' ? https : http).get(u, { rejectUnauthorized: false, timeout: 1800, ...opc }, (res) => { let t = ''; res.setEncoding('utf8'); res.on('data', (d) => (t += d)); res.on('end', () => { if (res.statusCode !== 200) return erro(new Error('HTTP ' + res.statusCode)); try { ok(JSON.parse(t)); } catch (e) { erro(e); } }); });
    r.on('timeout', () => r.destroy(new Error('tempo esgotado'))); r.on('error', erro);
  });
}
const nomeDe = (p) => p.riotIdGameName || p.summonerName || '';
const idCampeao = (p) => (/_([A-Za-z]+)$/.exec(p.rawChampionName || '') || [])[1] || p.championName;
const IDS = { FiddleSticks: 'Fiddlesticks' };

function resumir(d) {
  if (!d || !d.allPlayers || !d.gameData) return null;
  const ap = d.activePlayer || {}, meuNome = nomeDe(ap), jog = d.allPlayers.map((p) => {
    const s = p.scores || {}, id = idCampeao(p);
    return { nome: nomeDe(p), apelidos: [nomeDe(p), p.summonerName, p.riotId, String(p.summonerName || p.riotId || '').split('#')[0], p.championName].filter(Boolean), campeao: IDS[id] || id, time: p.team, posicao: /^(TOP|JUNGLE|MIDDLE|BOTTOM|UTILITY)$/.test(p.position) ? p.position : '', nivel: p.level || 1, kills: s.kills || 0, mortes: s.deaths || 0, assist: s.assists || 0, cs: s.creepScore || 0, visao: Math.round(s.wardScore || 0), morto: !!p.isDead, itens: (p.items || []).flatMap((i) => Array(Math.max(1, i.count > 1 && i.price < 100 ? 1 : i.count || 1)).fill(i.itemID)) };
  });
  const eu = jog.find((p) => p.nome === meuNome); if (!eu || !meuNome) return { carregando: true };
  const cru = d.allPlayers.find((p) => nomeDe(p) === meuNome); eu.runa = Number((((ap.fullRunes || {}).keystone || ((cru || {}).runes || {}).keystone) || {}).id) || 0;
  const c = ap.championStats || {}; eu.ouro = Math.floor(ap.currentGold || 0); eu.vidaPct = c.maxHealth ? c.currentHealth / c.maxHealth : 1;
  if (c.maxHealth) eu.stats = { ad: c.attackDamage || 0, ap: c.abilityPower || 0, as: c.attackSpeed || .65, crit: (c.critChance || 0) * (c.critChance > 1 ? 1 : 100), haste: c.abilityHaste || 0, letalidade: c.physicalLethality || c.armorPenetrationFlat || 0,
    penA: 100 * (1 - (c.armorPenetrationPercent ?? 1)), penMF: c.magicPenetrationFlat || 0, penM: 100 * (1 - (c.magicPenetrationPercent ?? 1)), vida: c.maxHealth, armadura: c.armor || 0, rm: c.magicResist || 0 };
  const ab = ap.abilities; if (ab && ab.Q && ab.R) eu.hab = Object.fromEntries(['Q', 'W', 'E', 'R'].map((k) => [k, (ab[k] || {}).abilityLevel || 0]));
  const seg = d.gameData.gameTime || 0; eu.minuto = seg / 60;
  return { seg, modo: d.gameData.gameMode, mapa: d.gameData.mapNumber, eu, aliados: jog.filter((p) => p !== eu && p.time === eu.time), inimigos: jog.filter((p) => p.time !== eu.time), eventos: ((d.events || {}).Events || []) };
}
// Escreve no cliente do LoL (só usado para a página de runas). Mesma regra: apenas 127.0.0.1.
function mandar(url, metodo, corpo, opc = {}) {
  return new Promise((ok, erro) => {
    const u = new URL(url); if (u.hostname !== '127.0.0.1') return erro(new Error('só endereços locais')); const t = corpo === null ? '' : JSON.stringify(corpo);
    const r = (u.protocol === 'https:' ? https : http).request(u, { method: metodo, rejectUnauthorized: false, timeout: 3000, ...opc, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(t) } }, (res) => { let d = ''; res.setEncoding('utf8'); res.on('data', (x) => (d += x)); res.on('end', () => { if (res.statusCode >= 300) return erro(new Error(`HTTP ${res.statusCode} ${metodo}`)); try { ok(d ? JSON.parse(d) : {}); } catch { ok({}); } }); });
    r.on('timeout', () => r.destroy(new Error('tempo esgotado'))); r.on('error', erro); r.end(t);
  });
}
module.exports = { pegar, mandar, resumir };
