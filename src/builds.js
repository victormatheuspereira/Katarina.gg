'use strict';
// Builds mais usadas e vitoriosas por campeão e rota, pelo servidor MCP público e oficial do OP.GG.
const { NOME } = require('./marca'), { resumirItens, trios } = require('./padrao'); let PAGINAS = {}; try { PAGINAS = require('../dados/paginas.json').campeoes || {}; } catch {}
const URL_MCP = 'https://mcp-api.op.gg/mcp';
const POS = { TOP: 'top', JUNGLE: 'jungle', MIDDLE: 'mid', MID: 'mid', BOTTOM: 'adc', ADC: 'adc', UTILITY: 'support', SUPPORT: 'support' };
const I = '{ids[],pick_rate,play,win}';
const CAMPOS = ['champion', 'position', 'data.damage_type', 'data.starter_items.' + I, 'data.boots.' + I, 'data.core_items.' + I, 'data.fourth_items[].' + I, 'data.fifth_items[].' + I, 'data.last_items[].' + I, 'data.summary.positions[].name', 'data.summary.positions[].stats.{role_rate,win_rate,play}', 'data.runes.{primary_page_id,primary_rune_ids[],secondary_page_id,secondary_rune_ids[],stat_mod_ids[],pick_rate}', 'data.skills.{order[],play,pick_rate}', 'data.summoner_spells.{ids[],play,pick_rate}', 'data.weak_counters[].{champion_name,my_win_rate,play}'];

// A resposta vem como texto: "class X: a,b" seguido de X(valor,valor). Isto lê sem executar nada.
function lerTexto(t) {
  const classes = {}; for (const m of t.matchAll(/^class (\w+): (.*)$/gm)) classes[m[1]] = m[2].split(',').map((x) => x.trim());
  const ini = t.search(/^\w+\(/m); if (ini < 0) throw new Error('resposta sem dados'); let i = ini;
  const valor = () => {
    const c = t[i];
    if (c === '"') { let f = i + 1; while (t[f] !== '"' || t[f - 1] === '\\') { f++; if (f > t.length) throw new Error('texto cortado'); } const s = JSON.parse(t.slice(i, f + 1)); i = f + 1; return s; }
    if (c === '[') { i++; return lista(']'); }
    const m = /^[\w.+-]+/.exec(t.slice(i, i + 60)); if (!m) throw new Error('formato inesperado'); i += m[0].length;
    if (t[i] === '(') { i++; const v = lista(')'), nomes = classes[m[0]] || []; return Object.fromEntries(v.map((x, k) => [nomes[k] || k, x])); }
    return m[0] === 'None' || m[0] === 'null' ? null : /^(true|false)$/i.test(m[0]) ? /^t/i.test(m[0]) : Number(m[0]);
  };
  const lista = (fim) => { const l = []; while (t[i] !== fim) { if (i >= t.length) throw new Error('texto cortado'); if (t[i] === ',' || /\s/.test(t[i])) { i++; continue; } l.push(valor()); } i++; return l; };
  return valor();
}
// O guia de confronto usa outro formato de nome: LEE_SIN, DR_MUNDO.
const GUIA = { KogMaw: 'KOGMAW', RekSai: 'REKSAI', KSante: 'KSANTE', MonkeyKing: 'WUKONG', Renata: 'RENATA_GLASC', Nunu: 'NUNU_WILLUMP' }; const noGuia = (id) => GUIA[id] || id.replace(/([a-z])([A-Z])/g, '$1_$2').toUpperCase();
const simples = (t) => t.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '');
function porNome(campeoes) { const n = { nunuwillump: 'Nunu' }; for (const c of Object.values(campeoes)) { n[simples(c.nome)] = c.id; n[simples(c.id)] = c.id; } return (x) => n[simples(x)]; }
class Builds {
  constructor(base, fetchFn = fetch) { this.base = base || { builds: {} }; this.fetch = fetchFn; this.sessao = null; this.contra = new Map(); this.pedindo = new Map(); }
  async rpc(method, params, id = 1) {
    const h = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }; if (this.sessao) h['mcp-session-id'] = this.sessao;
    const r = await this.fetch(this.url || URL_MCP, { method: 'POST', headers: h, body: JSON.stringify({ jsonrpc: '2.0', id, method, params }), signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error('HTTP ' + r.status);
    this.sessao = r.headers.get('mcp-session-id') || this.sessao; let t = await r.text(); if (!t.startsWith('{')) t = t.split('\n').filter((l) => l.startsWith('data:')).pop().slice(5);
    const j = JSON.parse(t); if (j.error) throw new Error(j.error.message); return j.result;
  }
  async buscar(id, pos) {
    if (!this.pronto) { await this.rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: NOME, version: '0.1.0' } }); this.pronto = true; }
    const r = await this.rpc('tools/call', { name: 'lol_get_champion_analysis', arguments: { game_mode: 'ranked', champion: id.toUpperCase(), position: pos, desired_output_fields: CAMPOS, client_app: NOME + '/0.1.0' } }, 2);
    if (r.isError) throw new Error(r.content[0].text.slice(0, 200));
    const d = lerTexto(r.content[0].text).data; const l = (x) => x && { ids: x.ids, taxa: x.pick_rate, vit: x.play ? x.win / x.play : 0, jogos: x.play };
    const posicoes = d.summary.positions.map((p) => ({ pos: p.name.toLowerCase(), taxa: p.stats.role_rate, vit: p.stats.win_rate, jogos: p.stats.play }));
    return { posicoes, build: { core: l(d.core_items), bota: l(d.boots), inicio: l(d.starter_items), quarto: (d.fourth_items || []).map(l), quinto: (d.fifth_items || []).map(l), sexto: (d.last_items || []).map(l), runas: d.runes && { p: d.runes.primary_page_id, pr: d.runes.primary_rune_ids, s: d.runes.secondary_page_id, sr: d.runes.secondary_rune_ids, mod: d.runes.stat_mod_ids }, ordem: d.skills && d.skills.order ? d.skills.order.join('') : null, feiticos: (d.summoner_spells && d.summoner_spells.ids) || null, ordemTaxa: d.skills && d.skills.play ? { taxa: d.skills.pick_rate, jogos: d.skills.play } : null, feitTaxa: d.summoner_spells && d.summoner_spells.play ? { taxa: d.summoner_spells.pick_rate, jogos: d.summoner_spells.play } : null, dificeis: (d.weak_counters || []).filter((x) => x.play >= 200).map((x) => [x.champion_name, x.my_win_rate]) } };
  }
  async ligar() { if (!this.pronto) { await this.rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: NOME, version: '0.1.0' } }); this.pronto = true; } }
  async confronto(eu, pos, alvo) { // páginas de runas usadas neste confronto, com partidas e vitórias
    return ((await this.guia(eu, pos, alvo)).runes || []).map((x) => ({ jogos: x.play, ganhas: x.win, pag: { p: x.primary_page_id, pr: x.primary_rune_ids, s: x.secondary_page_id, sr: x.secondary_rune_ids, mod: x.stat_mod_ids } }));
  }
  async guia(eu, pos, alvo) {
    await this.ligar(); const r = await this.rpc('tools/call', { name: 'lol_get_lane_matchup_guide', arguments: { position: pos, my_champion: noGuia(eu), opponent_champion: noGuia(alvo), client_app: NOME + '/0.1.0' } }, 3); if (r.isError) throw new Error(r.content[0].text.slice(0, 200));
    return JSON.parse(r.content[0].text).data;
  }
  // Lista de força por rota (tier list) do patch: posição, vitória, escolha e banimento.
  async forca(campeoes) {
    await this.ligar(); const P = ['top', 'jungle', 'mid', 'adc', 'support'], r = await this.rpc('tools/call', { name: 'lol_list_lane_meta_champions', arguments: { position: 'all', desired_output_fields: P.map((p) => `data.positions.${p}[].{champion,tier,rank,win_rate,pick_rate,ban_rate,play}`), client_app: NOME + '/0.1.0' } }, 5); if (r.isError) throw new Error(r.content[0].text.slice(0, 200));
    const id = porNome(campeoes), d = lerTexto(r.content[0].text).data.positions; return Object.fromEntries(P.map((p) => [p, (d[p] || []).map((x) => ({ id: id(x.champion), faixa: x.tier, ordem: x.rank, vit: x.win_rate, esc: x.pick_rate, ban: x.ban_rate, jogos: x.play })).filter((x) => x.id).sort((a, b) => a.ordem - b.ordem)]));
  }
  async rotas(campeoes) { // fração das partidas de cada campeão em cada rota
    await this.ligar(); const P = ['top', 'jungle', 'mid', 'adc', 'support'], r = await this.rpc('tools/call', { name: 'lol_list_lane_meta_champions', arguments: { position: 'all', desired_output_fields: P.map((p) => `data.positions.${p}[].{champion,role_rate}`), client_app: NOME + '/0.1.0' } }, 4); if (r.isError) throw new Error(r.content[0].text.slice(0, 200));
    const achar = porNome(campeoes), o = {}, d = lerTexto(r.content[0].text).data.positions;
    for (const p of P) for (const x of d[p] || []) { const id = achar(x.champion); if (id) (o[id] = o[id] || {})[p] = x.role_rate; } return o;
  }
  de(id, posJogo) { const c = this.base.builds[id]; if (!c) return null; const p = POS[String(posJogo || '').toUpperCase()]; const k = c.rotas[p] ? p : c.principal; return c.rotas[k] ? { ...c.rotas[k], pos: k } : null; }
  posDe(id, posJogo) { return POS[String(posJogo || '').toUpperCase()] || (this.base.builds[id] || {}).principal || null; }
  // O que este campeão costuma comprar na rota, por jeito de jogar: { itens: { G | AP, AD }, cores: { AP, AD } }.
  padrao(id, pos) { const x = (PAGINAS[id] || {})[pos]; return x && x.itens ? { itens: x.itens, cores: x.cores || {}, ap: x.ap } : null; }
  // O mesmo, só com as partidas contra este rival. Fica guardado até o app fechar.
  async rival(id, posJogo, alvo, pega) {
    const pos = this.posDe(id, posJogo); if (!pos || !alvo || alvo === id) return null; const k = [id, pos, alvo].join('|'); if (this.contra.has(k)) return this.contra.get(k); if (this.pedindo.has(k)) return this.pedindo.get(k);
    const p = this.guia(id, pos, alvo).then((d) => { const r = resumirItens([d], pega), x = { alvo, jogos: r.jogos, itens: r.itens, cores: trios([d], pega) }; this.contra.set(k, x); return x; }).finally(() => this.pedindo.delete(k)); this.pedindo.set(k, p); return p;
  }
  deRival(id, posJogo, alvo) { return this.contra.get([id, this.posDe(id, posJogo), alvo].join('|')) || null; }
  async atualizar(id, posJogo) { // chamado no começo da partida; se falhar, vale a base embutida
    const c = this.base.builds[id]; const pos = POS[String(posJogo || '').toUpperCase()] || (c && c.principal); if (!pos) return false;
    const r = await this.buscar(id, pos); if (!r.build.core || r.build.core.jogos < 30) return false;
    this.base.builds[id] = this.base.builds[id] || { principal: pos, rotas: {} }; this.base.builds[id].rotas[pos] = r.build; return true;
  }
}
module.exports = { Builds, lerTexto, POS, porNome };
