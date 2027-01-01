'use strict';
/* Ao confirmar o campeão: feitiços e conjunto de itens da loja no cliente do LoL.
 * Feitiços: grava uma vez e respeita a tecla do seu Flash. Se você trocar depois, fica a sua escolha.
 * Itens: só o conjunto com o nome do app é criado ou trocado; os seus voltam exatamente como estavam. */
const { MARCA, nosso: nossoNome } = require('./marca'); const { pegar, mandar } = require('./leitura');
const LUGAR = { top: 'topo', jungle: 'selva', mid: 'meio', adc: 'atirador', support: 'suporte' }, JOGO = { top: 'TOP', jungle: 'JUNGLE', mid: 'MIDDLE', adc: 'BOTTOM', support: 'UTILITY' };
const mesmos = (a, b) => [...a].sort().join() === [...b].sort().join();
function ordenar(quero, atual) { const [a, b] = quero; if (!quero.includes(4)) return atual[0] === b || atual[1] === a ? [b, a] : [a, b]; const o = a === 4 ? b : a; return atual[1] === 4 ? [o, 4] : [4, o]; }
const avesso = (motor, estilo) => (id) => { const s = (motor.item(id) || {}).stats || {}; return estilo === 'AD' ? s.ap > 0 && !(s.ad > 0) : estilo === 'AP' ? s.ad > 0 && !(s.ap > 0) : false; };
function blocos(motor, build, rec, estilo, coreDele) {
  const fora = avesso(motor, estilo), vale = (l) => [...new Set((l || []).filter((i) => motor.item(i)))], b = (type, ids) => ({ type, hideIfSummonerSpell: '', showIfSummonerSpell: '', items: ids }), um = (ids) => vale(ids).map((id) => ({ id: String(id), count: 1 })), conta = (ids) => { const o = {}; for (const i of (ids || []).filter((x) => motor.item(x))) o[i] = (o[i] || 0) + 1; return Object.entries(o).map(([id, count]) => ({ id, count })); };
  const contra = rec ? [rec.proximo, ...rec.depois].filter(Boolean).map((x) => x.id) : [], fim = [...(build.quarto || []), ...(build.quinto || []), ...(build.sexto || [])].filter(Boolean).flatMap((x) => x.ids).filter((i) => !fora(i)), core = (coreDele || build.core || {}).ids || [], ini = (build.inicio || {}).ids || [], inicio = ini.some(fora) ? (estilo === 'AD' ? [1055, 2003] : [1056, 2003, 2003]) : ini;
  return [b('Começo', conta(inicio)), b('Contra este time', um([...contra, ...(rec && rec.anticura ? [rec.anticura.id] : [])])), b('Mais vence no patch', um([...core, ...((build.bota || {}).ids || [])])), b('Para fechar', um(fim.filter((i) => !core.includes(i)).slice(0, 8))), b('Visão e poções', um([2055, 2003, 3340, 3363, 3364]))].filter((x) => x.items.length);
}
class Preparo {
  constructor({ motor, builds, cfg, acesso, mudou, anotar }) { Object.assign(this, { motor, builds, cfg, acesso, mudou, anotar }); this.zerar(); }
  zerar() { this.f = null; this.i = null; this.posto = null; this.feito = {}; this.falhas = 0; this.espera = 0; }
  publico() { return { feiticos: this.f, itens: this.i }; }
  async passo(sel, t) {
    if (!sel) { if (this.f || this.i || this.falhas) { this.zerar(); this.mudou(); } return; }
    if (sel.aram || !sel.fechado || !sel.meu || t.campeao !== sel.meu || !t.pos || this.indo || this.falhas > 3 || Date.now() < this.espera) return;
    const kf = sel.meu + t.pos, ki = [sel.meu, t.pos, t.estilo, t.alvo, ...sel.inimigos].join(), querF = this.cfg.feiticosAuto !== false && this.feito.f !== kf, querI = this.cfg.itensAuto !== false && this.feito.i !== ki; if (!querF && !querI) return;
    const a = this.acesso(); if (!a) return; this.indo = true;
    try {
      if (this.feito.b !== kf) { this.feito.b = kf; await this.builds.atualizar(sel.meu, JOGO[t.pos]).catch(() => {}); } const build = this.builds.de(sel.meu, JOGO[t.pos]); if (!build) { this.feito.f = kf; this.feito.i = ki; return; }
      if (querF) { await this.feiticos(a, sel, build); this.feito.f = kf; } if (querI) { if (t.alvo && this.builds.rival) await this.builds.rival(sel.meu, JOGO[t.pos], t.alvo, (i) => this.motor.item(i)).catch((e) => this.anotar('PREPARO', 'sem dados do confronto: ' + e.message)); await this.itens(a, sel, t.pos, build, t.estilo, t.core, t.alvo); this.feito.i = ki; } this.falhas = 0;
    } catch (e) { this.falhas++; this.espera = Date.now() + 3000; this.anotar('ERRO', 'preparo ' + e.message); if (this.falhas > 3) { const x = { erro: 'O cliente do LoL não aceitou.' }; if (this.feito.f !== kf) this.f = { ...this.f, ...x }; if (this.feito.i !== ki) this.i = x; } } finally { this.indo = false; this.mudou(); }
  }
  async feiticos(a, sel, build) {
    const q = build.feiticos; if (!q || q.length !== 2) return; const atual = sel.feiticos; if (this.posto && !mesmos(this.posto, atual)) { this.f = { ids: atual, seu: true }; return; }
    if (!mesmos(q, atual)) { const [spell1Id, spell2Id] = ordenar(q, atual); await mandar(a.base + '/lol-champ-select/v1/session/my-selection', 'PATCH', { spell1Id, spell2Id }, { auth: a.auth }); this.anotar('PREPARO', { feiticos: [spell1Id, spell2Id] }); }
    this.posto = q; this.f = { ids: q };
  }
  async itens(a, sel, pos, build, estilo, core, alvo) {
    const o = { auth: a.auth, timeout: 6000 }, eu = await pegar(a.base + '/lol-summoner/v1/current-summoner', o); if (!eu.summonerId) throw new Error('sem identificação da conta'); const url = `${a.base}/lol-item-sets/v1/item-sets/${eu.summonerId}/sets`, j = (campeao) => ({ campeao, nivel: 11, itens: [], kills: 0, mortes: 0, assist: 0, cs: 0, posicao: '' });
    let rec = null; if (sel.inimigos.length >= 3) try { rec = this.motor.recomendar({ ...j(sel.meu), posicao: JOGO[pos], nivel: 1, ouro: 500, minuto: 0, rival: alvo }, sel.aliados.map(j), sel.inimigos.map(j), estilo); } catch (e) { this.anotar('ERRO', 'preparo build ' + e.message); }
    const antes = await pegar(url, o); if (!antes || !Array.isArray(antes.itemSets)) throw new Error('lista de itens ilegível'); // sem ler os conjuntos dele, não grava nada
    const nosso = (x) => nossoNome(x.title), seus = antes.itemSets.filter((x) => !nosso(x)), velho = antes.itemSets.find(nosso);
    const novo = { uid: (velho && velho.uid) || require('crypto').randomUUID(), title: `${MARCA} ${(this.motor.campeao(sel.meu) || {}).nome} ${LUGAR[pos]}`, type: 'custom', mode: 'any', map: 'any', startedFrom: 'blank', sortrank: 0, associatedChampions: [sel.meuId], associatedMaps: [11], preferredItemSlots: [], blocks: blocos(this.motor, build, rec, estilo, core) };
    await mandar(url, 'PUT', { ...antes, timestamp: Date.now(), itemSets: [...seus, novo] }, o); const fim = (await pegar(url, o)).itemSets || []; if (!fim.some((x) => x.title === novo.title)) throw new Error('o conjunto não apareceu na loja');
    this.i = { titulo: novo.title, contra: !!rec }; this.anotar('PREPARO', { itens: novo.title, blocos: novo.blocks.map((b) => b.items.length), outros: seus.length });
  }
}
module.exports = { Preparo, blocos, ordenar };
