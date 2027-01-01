'use strict';
// Seu perfil: reconhece a conta aberta no cliente do LoL, com elo, histórico, medalhas e o seu normal de farm e visão. As partidas não são guardadas em disco.
const { pegar, mandar } = require('./leitura'); const { limpar, simplesNick, TAGS } = require('./opgg'), { eloDe, lerElo } = require('./rivais'), { rivalDe } = require('./analise');
const lugar = (t = {}) => (t.lane === 'JUNGLE' ? 'jungle' : t.lane === 'TOP' ? 'top' : /^MID/.test(t.lane || '') ? 'mid' : t.lane === 'BOTTOM' ? (/SUPPORT/.test(t.role || '') ? 'support' : 'adc') : null);
const FILAS = { 0: 'Personalizada', 400: 'Normal alternada', 420: 'Ranqueada solo', 430: 'Normal às cegas', 440: 'Ranqueada flex', 450: 'ARAM', 480: 'Partida rápida', 490: 'Normal', 700: 'Clash', 900: 'URF', 1700: 'Arena', 1900: 'URF' }, ROTAS = ['top', 'jungle', 'mid', 'adc', 'support'], PAG = 20, MAXIMO = 100;
const nomeFila = (g) => FILAS[g.queueId] || (g.mapId === 12 ? 'ARAM' : g.mapId === 11 ? 'Normal' : 'Outro modo');
const itensDe = (s) => [0, 1, 2, 3, 4, 5].map((k) => s['item' + k]).filter(Boolean), csDe = (s) => (s.totalMinionsKilled || 0) + (s.neutralMinionsKilled || 0), kdaDe = (s) => [s.kills || 0, s.deaths || 0, s.assists || 0];
// Modo de treino não é partida: não entra no histórico nem na taxa de vitórias.
const treino = (g) => g.gameMode === 'PRACTICETOOL' || g.queueId === 3140;
function lerMinhas(h, puuid) {
  return (((h || {}).games || {}).games || []).filter((g) => (g.gameDuration || 0) > 300 && !treino(g)).sort((a, b) => (b.gameCreation || 0) - (a.gameCreation || 0)).map((g) => {
    const i = (g.participantIdentities || []).find((x) => x.player && x.player.puuid === puuid), p = (g.participants || []).length === 1 ? g.participants[0] : (g.participants || []).find((x) => i && x.participantId === i.participantId); if (!p) return null; const s = p.stats || {}, min = g.gameDuration / 60, cs = csDe(s);
    return { id: g.gameId || null, fila: nomeFila(g), quando: g.gameCreation || 0, seg: g.gameDuration, mapa: g.mapId, campeao: p.championId, nivel: s.champLevel || null, feiticos: [p.spell1Id, p.spell2Id].filter(Boolean), runas: [s.perk0, s.perkSubStyle].filter(Boolean), dano: s.totalDamageDealtToChampions || 0, ouroMin: Math.round((s.goldEarned || 0) / min), venceu: !!s.win, kda: kdaDe(s), cs, csMin: +(cs / min).toFixed(1), visaoMin: s.visionScore == null ? null : +(s.visionScore / min).toFixed(2), pos: g.mapId === 11 ? lugar(p.timeline) : null, itens: itensDe(s) };
  }).filter(Boolean);
}
// Média das suas partidas na mesma rota; com menos de 3, não arrisca um número.
function normalDe(l, pos) { const f = l.filter((x) => x.mapa === 11 && x.pos === pos); if (f.length < 3) return null; const m = (k) => f.reduce((s, x) => s + x[k], 0) / f.length; const v = f.filter((x) => x.visaoMin != null); return { farm: +m('csMin').toFixed(1), visao: v.length ? +(v.reduce((s, x) => s + x.visaoMin, 0) / v.length).toFixed(2) : null, de: f.length }; }
const kdaMedio = (x) => { const [k, d, a] = [0, 1, 2].map((n) => x.reduce((s, j) => s + j.kda[n], 0)); return { k: +(k / x.length).toFixed(1), d: +(d / x.length).toFixed(1), a: +(a / x.length).toFixed(1), razao: d ? +((k + a) / d).toFixed(1) : null }; };
const juntar = (l, c) => { const o = new Map(); for (const x of l) if (x[c]) o.set(x[c], [...(o.get(x[c]) || []), x]); return [...o].sort((a, b) => b[1].length - a[1].length); }, venc = (l) => l.filter((x) => x.venceu).length;
// Resumo das partidas lidas: vitórias, KDA, campeões e rotas mais jogados.
function resumir(l) {
  if (!l.length) return null; return { n: l.length, v: venc(l), kda: kdaMedio(l), campeoes: juntar(l, 'campeao').slice(0, 12).map(([id, x]) => ({ id, n: x.length, v: venc(x), kda: kdaMedio(x), farm: +(x.reduce((s, j) => s + j.csMin, 0) / x.length).toFixed(1) })), rotas: juntar(l, 'pos').map(([pos, x]) => ({ pos, n: x.length, v: venc(x) })) };
}
// Campeões por rota, com o PDL que cada um rendeu nas partidas em que o app sabe o valor.
function porRota(l, ganhos = {}) {
  const soma = (x) => { const g = x.filter((j) => ganhos[j.id] != null); return g.length ? { v: g.reduce((s, j) => s + ganhos[j.id], 0), de: g.length } : null; };
  return ROTAS.map((pos) => { const x = l.filter((j) => j.mapa === 11 && j.pos === pos); return x.length ? { pos, n: x.length, v: venc(x), pdl: soma(x), campeoes: juntar(x, 'campeao').map(([id, y]) => ({ id, n: y.length, v: venc(y), kda: kdaMedio(y).razao, pdl: soma(y) })).sort((a, b) => b.n - a.n || b.v - a.v) } : null; }).filter(Boolean).sort((a, b) => b.n - a.n);
}
// Uma partida inteira, com os dois times. A nota (0 a 10) compara cada jogador com a média da própria partida.
function lerPartida(g, puuid) {
  const quem = Object.fromEntries((g.participantIdentities || []).map((i) => [i.participantId, i.player || {}])), l = (g.participants || []).map((p) => { const s = p.stats || {}, j = quem[p.participantId] || {}; return { n: p.participantId, time: p.teamId, eu: !!puuid && j.puuid === puuid, nome: j.gameName || j.summonerName || '', tag: j.tagLine || '', pos: g.mapId === 11 ? lugar(p.timeline) : null, campeao: p.championId, nivel: s.champLevel || null, kda: kdaDe(s), cs: csDe(s), ouro: s.goldEarned || 0, dano: s.totalDamageDealtToChampions || 0, sofrido: s.totalDamageTaken || 0, visao: s.visionScore || 0, sentinelas: s.visionWardsBoughtInGame || 0, torres: s.turretKills || 0, multi: s.largestMultiKill || 0, feiticos: [p.spell1Id, p.spell2Id].filter(Boolean), runas: [s.perk0, s.perkSubStyle].filter(Boolean), itens: itensDe(s), venceu: !!s.win }; });
  const abates = (t) => l.filter((x) => x.time === t).reduce((s, x) => s + x.kda[0], 0), razao = (x) => (x.kda[0] + x.kda[2]) / Math.max(1, x.kda[1]); for (const x of l) x.part = Math.min(1, (x.kda[0] + x.kda[2]) / Math.max(1, abates(x.time)));
  const rel = (f) => { const m = l.reduce((s, x) => s + f(x), 0) / Math.max(1, l.length); return (x) => (m ? Math.min(2, f(x) / m) : 1); }, r = [[rel(razao), .25], [rel((x) => x.part), .2], [rel((x) => x.dano), .25], [rel((x) => x.ouro), .15]], rv = rel((x) => x.visao), rc = rel((x) => x.cs);
  for (const x of l) x.nota = +Math.min(10, 5 * (r.reduce((s, [f, p]) => s + f(x) * p, 0) + .15 * Math.max(rv(x), rc(x))) + (x.venceu ? .5 : 0)).toFixed(1);
  for (const t of new Set(l.map((x) => x.time))) { const m = l.filter((x) => x.time === t).sort((a, b) => b.nota - a.nota)[0]; if (m) m.melhor = m.venceu ? 'mvp' : 'destaque'; }
  const meu = (l.find((x) => x.eu) || l[0] || {}).time, info = Object.fromEntries((g.teams || []).map((t) => [t.teamId, t]));
  return [...new Set(l.map((x) => x.time))].sort((a, b) => (b === meu) - (a === meu)).map((t) => { const js = l.filter((x) => x.time === t), i = info[t] || {}; return { meu: t === meu, venceu: js.some((x) => x.venceu), abates: abates(t), ouro: js.reduce((s, x) => s + x.ouro, 0), torres: i.towerKills || 0, dragoes: i.dragonKills || 0, baroes: i.baronKills || 0, bans: (i.bans || []).map((b) => b.championId).filter((x) => x > 0 || typeof x === 'string'), jogadores: js }; });
}
// Medalhas da sua partida, da mais rara para a mais comum.
function medalhas(times) {
  const l = times.flatMap((t) => t.jogadores), eu = l.find((x) => x.eu); if (!eu || l.length < 4) return []; const topo = (f) => f(eu) > 0 && l.every((x) => x === eu || f(x) < f(eu)), noTime = (f) => f(eu) > 0 && l.every((x) => x === eu || x.time !== eu.time || f(x) < f(eu)), o = [], por = (c, n, m, d) => c && o.push({ n, m, d });
  por(eu.multi >= 5, 'Pentakill', 'ouro', 'Cinco abates seguidos'); por(eu.melhor === 'mvp', 'MVP', 'ouro', 'Maior nota do time que venceu'); por(eu.multi === 4, 'Quadrakill', 'ouro', 'Quatro abates seguidos'); por(eu.melhor === 'destaque', 'Destaque', 'prata', 'Maior nota do time que perdeu'); por(!eu.kda[1] && eu.kda[0] + eu.kda[2] >= 5, 'Sem morrer', 'ouro', 'Terminou sem nenhuma morte');
  if (topo((x) => x.dano)) por(1, 'Maior dano', 'ouro', 'Mais dano em campeões na partida'); else por(noTime((x) => x.dano), 'Dano do time', 'prata', 'Mais dano em campeões no seu time'); por(eu.multi === 3, 'Triplekill', 'prata', 'Três abates seguidos'); por(topo((x) => x.cs), 'Dono do farm', 'prata', 'Mais farm na partida'); por(topo((x) => x.ouro), 'Bolso cheio', 'prata', 'Mais ouro na partida'); por(eu.torres >= 3, 'Derruba-torres', 'bronze', `Derrubou ${eu.torres} torres`); por(topo((x) => x.visao), 'Olhos no mapa', 'bronze', 'Maior placar de visão'); return o;
}
// Linha do tempo: vantagem de ouro do seu time a cada minuto e onde aconteceram as suas mortes.
function lerLinha(tl, times) {
  const fr = (tl && tl.frames) || [], js = times.flatMap((t) => t.jogadores.map((x) => ({ ...x, meu: t.meu }))), de = Object.fromEntries(js.map((x) => [x.n, x])), eu = js.find((x) => x.eu); if (fr.length < 3) return null;
  const rv = rivalDe(times, eu), pontos = fr.map((f) => { let d = 0; for (const p of Object.values(f.participantFrames || {})) if (de[p.participantId]) d += (de[p.participantId].meu ? 1 : -1) * (p.totalGold || 0); const q = (n) => Object.values(f.participantFrames || {}).find((p) => p.participantId === n), m = eu && q(eu.n), z = rv && q(rv.n); return { r: m && z ? (m.totalGold || 0) - (z.totalGold || 0) : null, s: Math.round((f.timestamp || 0) / 1000), d, cs: m ? (m.minionsKilled || 0) + (m.jungleMinionsKilled || 0) : null }; });
  const ev = fr.flatMap((f) => f.events || []).filter((e) => e.type === 'CHAMPION_KILL' && eu && (e.victimId === eu.n || e.killerId === eu.n)).map((e) => ({ s: Math.round(e.timestamp / 1000), morte: e.victimId === eu.n, outro: (de[e.victimId === eu.n ? e.killerId : e.victimId] || {}).campeao || null, x: (e.position || {}).x, y: (e.position || {}).y })); return { pontos, lutas: ev };
}
const deFora = (u) => String(u || '').startsWith('og:'), partes = (t) => { const l = limpar(t), i = l.lastIndexOf('#'); return i < 0 ? [simplesNick(l), ''] : [simplesNick(l.slice(0, i)), simplesNick(l.slice(i + 1))]; };
// A mesma partida lida nos dois lugares tem números diferentes. O campeão, o placar e a duração dizem que é ela.
const mesma = (x, y) => x.campeao === y.campeao && x.kda.join() === y.kda.join() && Math.abs(x.seg - y.seg) < 20 && Math.abs(x.quando - y.quando) < 5400000;
const { curva } = require('./pdl'), { analisarPartida, padrao } = require('./analise');
class Minhas {
  constructor({ acesso, nomeDe, mudou, anotar, pdl = null, conta = () => {}, cofre = null, pico = null, opgg = null, contas = () => [] }) { Object.assign(this, { acesso, nomeDe, anotar, pdl, cofre, pico, opgg, contas, guardar: conta, avisar: mudou }); this.buscados = new Map(); this.amigos = { l: [], ate: 0 }; this.limpar(); this.ultima = cofre && cofre.ultima(); if (this.ultima) this.reabrir(this.ultima); }
  // Um perfil aberto pelo OP.GG não depende do LoL: continua na tela quando o cliente abre, fecha ou troca de conta.
  limpar() { const u = this.alvo, p = deFora(u) && this.perfis.get(u); this.dono = null; this.alvo = p ? u : null; this.perfis = new Map(p ? [[u, p]] : []); this.vistas = new Map(); }
  mudou() { this.avisar(); }
  get quem() { return this.alvo || this.dono || this.ultima || null; }
  // Contas dele que o app já leu: ficam neste computador para abrir com o LoL fechado. Só as partidas dele, sem os outros jogadores.
  abrir(puuid) { const d = this.cofre && this.cofre.ler(puuid); if (!d || this.perfis.has(puuid)) return !!d; const p = { proxima: 0, visiveis: PAG, nome: null, lista: [], dados: { ...d.dados, extra: {}, minha: true, lendo: false, erro: false, buscando: false, salva: d.quando, eloEm: d.eloEm || d.quando } }; this.perfis.set(puuid, p); this.montar(p, puuid, d.lista); return true; }
  salvar(puuid, p) { if (this.cofre && this.cofre.minha(puuid)) { const { conta, elo, solo, flex, semElo, pico } = p.dados; this.cofre.gravar(puuid, { quando: Date.now(), eloEm: p.dados.eloEm || Date.now(), dados: { conta, elo, solo, flex, semElo, pico }, lista: p.lista }); } }
  get dados() { const p = this.perfis.get(this.quem); return p ? p.dados : null; }
  velho() { const p = this.perfis.get(this.dono); if (p) { p.proxima = Math.min(p.proxima, Date.now() + 20000); p.rapidas = 4; } } // o PDL demora um pouco para mudar depois da partida
  atualizar() { if (deFora(this.quem)) return this.lerFora(this.quem, null, true); const p = this.perfis.get(this.quem); if (!this.acesso()) { if (p) p.proxima = 0; return this.lerCasa(this.quem, true); } if (p) p.proxima = 0; return this.passo(); }
  // Meus números com um campeão, só com as partidas da minha conta que o app já leu.
  comCampeao(id) { const p = this.perfis.get(this.dono), l = ((p && p.lista) || []).filter((x) => x.campeao === id && x.seg >= 300); return l.length ? { n: l.length, v: venc(l), kda: kdaMedio(l) } : null; }
  // Com o LoL fechado, a última conta continua aberta e se atualiza pela internet.
  sair() { if (!this.dono) return void this.lerCasa(this.quem); const u = this.dono; this.limpar(); this.ultima = u; this.reabrir(u); this.mudou(); }
  // A última conta aparece mesmo que o app ainda não tenha guardado o histórico dela.
  reabrir(u) { if (this.abrir(u)) return; const c = this.contas().find((x) => x.puuid === u); if (c && c.nome) this.perfis.set(u, { proxima: 0, visiveis: PAG, lista: [], dados: { conta: c, minha: true, lendo: true, lista: [], extra: {} } }); }
  ver(puuid, pedido = null) { this.busca = (this.busca || 0) + 1; const novo = puuid && puuid !== this.dono ? puuid : null; if (novo === this.alvo) return; if (novo && !this.perfis.has(novo) && !this.abrir(novo) && !this.acesso() && !pedido) { const c = this.contas().find((x) => x.puuid === novo); if (!c) throw new Error('Não consegui abrir este perfil.'); pedido = { nome: c.nome, tag: c.tag }; } this.alvo = novo; if (novo && !this.perfis.has(novo)) this.perfis.set(novo, { proxima: 0, visiveis: PAG, pedido, dados: { conta: pedido || { nome: '', tag: '' }, minha: false, lendo: true, lista: [] } }); this.mudou(); return deFora(novo) ? undefined : this.acesso() ? this.passo() : this.lerCasa(this.quem); }
  async procurar(nome, tag) {
    nome = limpar(nome); tag = limpar(tag).replace(/^#/, ''); if (!nome || !tag) throw new Error('Escreva o nome com a tag, como Nome#BR1.'); const minha = this.contas().find((c) => simplesNick(c.nome) === simplesNick(nome) && simplesNick(c.tag) === simplesNick(tag)); if (minha) return this.ver(minha.puuid);
    // A tela abre na hora, com o nome digitado, e o resto chega aos poucos. Se ele buscar outra pessoa antes, a busca antiga não troca a tela.
    const u0 = `og:${simplesNick(nome)}#${simplesNick(tag)}`, antes = this.alvo, tinha = this.perfis.has(u0); if (!tinha) this.perfis.set(u0, { proxima: 0, visiveis: PAG, pedido: { nome, tag }, lista: [], dados: { conta: { nome, tag }, minha: false, fonte: 'opgg', lendo: true, lista: [], extra: {} } });
    this.ver(u0); const vez = this.busca, desfaz = (fica) => { if (!tinha) this.perfis.delete(u0); if (this.alvo === u0) { this.alvo = fica; this.mudou(); } };
    const s = await this.noCliente(nome, tag); if (vez !== this.busca) return void (tinha || desfaz(this.alvo)); if (s) { this.lembrar(s); desfaz(antes); return this.ver(s.puuid, { nome: s.nome, tag: s.tag }); } let j = null, erro = null; try { if (this.opgg && this.opgg.adiantar) this.opgg.adiantar(nome, tag); j = this.opgg && await this.opgg.jogador(nome, tag); } catch (e) { erro = e; this.anotar('PERFIL', 'busca: ' + e.message); }
    if (!j) { if (vez !== this.busca) return void (tinha || desfaz(this.alvo)); if (!tinha || !erro) desfaz(antes); throw new Error(!erro ? `Não encontrei ${nome}#${tag}. Confira o nome e a tag.` : this.acesso() ? 'Não consegui buscar agora. Tente de novo em um minuto.' : 'Não consegui buscar agora. Confira a internet e tente de novo.'); }
    const u = this.guardarFora(j); this.lembrar({ ...j.conta, puuid: u }); if (vez !== this.busca) return; if (u !== u0) { desfaz(antes); this.ver(u); } return this.lerFora(u, j);
  }
  // Pergunta ao cliente do LoL se o jogador existe. Cada versão do cliente responde em um destes caminhos.
  async noCliente(nome, tag) {
    const a = this.acesso(); if (!a) return null; const o = { auth: a.auth, timeout: 1500 }, q = `gameName=${encodeURIComponent(nome)}&tagLine=${encodeURIComponent(tag)}`, bom = (s) => { const x = Array.isArray(s) ? s[0] : s; if (!x || !x.puuid) throw new Error('sem jogador'); return x; };
    const s = await Promise.any([pegar(`${a.base}/lol-summoner/v1/summoners?name=${encodeURIComponent(nome + '#' + tag)}`, o).then(bom), pegar(`${a.base}/lol-summoner/v1/alias/lookup?${q}`, o).then(bom), mandar(`${a.base}/lol-summoner/v1/summoners/aliases`, 'POST', [{ gameName: nome, tagLine: tag }], o).then(bom)]).catch(() => null);
    return s && { puuid: s.puuid, nome: s.gameName || nome, tag: s.tagLine || tag, icone: s.profileIconId ?? null, nivel: s.summonerLevel || null };
  }
  guardarFora(j) { const u = `og:${simplesNick(j.conta.nome)}#${simplesNick(j.conta.tag)}`; if (!this.perfis.has(u)) this.perfis.set(u, { proxima: 0, visiveis: PAG, fora: j, lista: [], dados: { conta: j.conta, minha: false, lendo: true, lista: [], extra: {} } }); return u; }
  // Perfil pelo OP.GG: elo, últimas 20 partidas e os times das mais recentes.
  async lerFora(u, j, novo) {
    const p = this.perfis.get(u), vale = () => this.perfis.get(u) === p; if (!p || p.indo) return; p.indo = true;
    try {
      j = j || await this.opgg.jogador((p.pedido || p.dados.conta).nome, (p.pedido || p.dados.conta).tag, novo); if (!j) throw new Error('jogador não encontrado'); p.fora = j; const q = j.filas.queueMap, pc = { solo: lerElo(j.melhor.solo, ''), flex: lerElo(j.melhor.flex, '') };
      // O elo já chegou: aparece antes do histórico.
      if (p.dados.lendo) { p.dados = { ...p.dados, conta: j.conta, comElo: true, elo: eloDe(j.filas), solo: lerElo(q.RANKED_SOLO_5x5, 'Solo'), flex: lerElo(q.RANKED_FLEX_SR, 'Flex'), pico: pc.solo || pc.flex ? pc : null }; this.mudou(); }
      const h = await this.opgg.partidas(j); if (!vale()) return; const de = (x) => this.opgg.nomeDe(x); p.nome = de; p.fim = true; p.dados = { conta: j.conta, minha: false, fonte: 'opgg', elo: eloDe(j.filas), solo: lerElo(q.RANKED_SOLO_5x5, 'Solo'), flex: lerElo(q.RANKED_FLEX_SR, 'Flex'), semElo: false, pico: pc.solo || pc.flex ? pc : null, extra: p.dados.extra || {}, buscando: false }; this.montar(p, u, lerMinhas(h, u).map((x) => ({ ...x, campeao: de(x.campeao) }))); this.anotar('PERFIL', `${p.lista.length} partidas lidas pelo OP.GG`); this.mudou();
      const fila = p.lista.slice(0, 10).filter((x) => !p.dados.extra[x.id]); await Promise.all([0, 1].map(async () => { for (let x; (x = fila.shift());) { const r = vale() && await this.partidaFora(x.id, u).catch(() => null); if (r && vale()) this.resumo(p, x.id, r.times); } })); if (vale()) { p.dados = { ...p.dados }; this.mudou(); }
    } catch (e) { this.anotar('PERFIL', 'OP.GG: ' + e.message); if (vale() && p.dados.lendo) { p.dados = { ...p.dados, lendo: false, erro: true, fonte: 'opgg' }; this.mudou(); } } finally { p.indo = false; }
  }
  /* Uma conta dele com o LoL fechado: junta as partidas novas do OP.GG às que o app já tinha. O elo só troca se o do OP.GG for mais novo que a última leitura no cliente.
   * O PDL guardado não muda aqui, porque a hora exata da mudança só o cliente sabe. */
  async lerCasa(u, pedido) {
    const p = this.perfis.get(u); if (!this.opgg || !p || deFora(u) || p.indo || Date.now() < p.proxima) return; const c = p.dados.conta && p.dados.conta.nome ? p.dados.conta : this.contas().find((x) => x.puuid === u); if (!c || !c.nome || !c.tag) return; p.indo = true; p.proxima = Date.now() + 600000; const vale = () => this.perfis.get(u) === p && !(this.dono === u);
    try {
      const j = await this.opgg.jogador(c.nome, c.tag); if (!j) throw new Error('conta não encontrada no OP.GG'); const h = await this.opgg.partidas(j); if (!vale()) return; const q = j.filas.queueMap, de = (x) => this.opgg.nomeDe(x), novo = !p.dados.eloEm || j.quando > p.dados.eloEm, d = p.dados;
      const pico = { solo: lerElo(j.melhor.solo, ''), flex: lerElo(j.melhor.flex, '') }; p.nome = de; p.dados = { ...d, conta: { ...c, ...j.conta }, minha: true, lendo: false, erro: false, buscando: false, semElo: false, extra: d.extra || {}, pico: d.pico || (pico.solo || pico.flex ? pico : null), lido: Date.now(), ...(novo ? { eloEm: j.quando, elo: eloDe(j.filas), solo: lerElo(q.RANKED_SOLO_5x5, 'Solo'), flex: lerElo(q.RANKED_FLEX_SR, 'Flex') } : {}) };
      const fora = lerMinhas(h, u).map((x) => ({ ...x, campeao: de(x.campeao) })); p.gemeas = { ...p.gemeas }; for (const x of fora) { const y = (p.lista || []).find((z) => typeof z.id === 'number' && mesma(x, z)); if (y) p.gemeas[y.id] = x.id; } this.montar(p, u, fora); this.salvar(u, p); this.anotar('PERFIL', `${p.lista.length} partidas, atualizado sem o LoL`); this.mudou();
      const fila = p.lista.slice(0, 10).filter((x) => !p.dados.extra[x.id]); await Promise.all([0, 1].map(async () => { for (let x; (x = fila.shift());) { const r = vale() && await this.partidaFora(x.id, u).catch(() => null); if (r && vale()) this.resumo(p, x.id, r.times); } })); if (vale()) { p.dados = { ...p.dados }; this.mudou(); }
    } catch (e) { this.anotar('PERFIL', 'sem o LoL: ' + e.message); p.proxima = Date.now() + 60000; if (vale() && p.dados.lendo) { p.dados = { ...p.dados, lendo: false, erro: true }; this.mudou(); } if (pedido) throw new Error('Não consegui atualizar agora. Mostro a última leitura.'); } finally { p.indo = false; }
  }
  async partidaFora(id, u) {
    const k = u + '|' + id, p = this.perfis.get(u); if (this.vistas.has(k)) return this.vistas.get(k); const t = lerPartida(await this.opgg.partida((p.gemeas || {})[id] || id, p.dados.conta), 'eu'), de = (x) => this.opgg.nomeDe(x); for (const x of t) { x.bans = x.bans.map(de); for (const y of x.jogadores) y.campeao = de(y.campeao); } const r = { times: t, medalhas: medalhas(t), linha: null }; if (this.perfis.has(u)) this.vistas.set(k, r); return r;
  }
  /* Sugestões enquanto ele digita. A Riot não oferece uma lista com todos os nicks, então vêm de quem o app já viu: contas dele, buscas de hoje, amigos e quem apareceu nas partidas lidas. Fica só na memória. */
  lembrar(j) { const k = simplesNick(j.nome) + '#' + simplesNick(j.tag); this.buscados.delete(k); this.buscados.set(k, { nome: j.nome, tag: j.tag, icone: j.icone ?? null }); if (this.buscados.size > 30) this.buscados.delete(this.buscados.keys().next().value); }
  async sugerir(texto) {
    const [n, t] = partes(texto); if (!n) return []; const a = this.acesso(); if (a && Date.now() > this.amigos.ate) { this.amigos.ate = Date.now() + 60000; this.amigos.l = await pegar(a.base + '/lol-chat/v1/friends', { auth: a.auth, timeout: 1500 }).then((l) => (Array.isArray(l) ? l : []).filter((x) => x.gameName && x.gameTag).map((x) => ({ nome: x.gameName, tag: x.gameTag, icone: x.icon > 0 ? x.icon : null }))).catch(() => []); } if (!a) this.amigos = { l: [], ate: 0 };
    const achados = new Map(), por = (l, de, peso) => { for (const x of l) { const nn = simplesNick(x.nome), tt = simplesNick(x.tag); if (!nn || !tt || !(t ? nn === n && tt.startsWith(t) : nn.includes(n))) continue; const k = nn + '#' + tt, p = peso + (nn === n ? 40 : nn.startsWith(n) ? 20 : 0), v = achados.get(k); if (v) v.p = Math.max(v.p, p) + 1; else achados.set(k, { nome: x.nome, tag: x.tag, icone: x.icone ?? null, campeao: x.campeao || null, de, p }); } };
    por(this.contas(), 'Sua conta', 9); por([...this.buscados.values()].reverse(), 'Busca recente', 6); por(this.amigos.l, 'Amigo', 5); for (const p of this.perfis.values()) for (const e of Object.values((p.dados || {}).extra || {})) por(e.times.flat().filter((x) => !x.eu).map((x) => ({ nome: x.n, tag: x.t, campeao: x.c })), 'Jogou com você', 1);
    if (this.alvo) for (const x of achados.values()) if (x.de === 'Jogou com você') x.de = 'Visto em partidas'; return [...achados.values()].sort((x, y) => y.p - x.p).slice(0, 6).map(({ p, ...x }) => x);
  }
  // Confere se o nick digitado existe. Sem a tag, tenta a mais comum do servidor.
  async conferir(texto) {
    const i = limpar(texto).lastIndexOf('#'), l = limpar(texto), nome = (i < 0 ? l : l.slice(0, i)).trim(), tag = i < 0 ? '' : l.slice(i + 1).trim(); if (nome.length < 3 || nome.length > 16 || (i >= 0 && (tag.length < 3 || tag.length > 5))) return null;
    let falhou = false; const pad = (Object.entries(TAGS).find(([, r]) => r === ((this.opgg && this.opgg.regiao()) || 'BR')) || ['BR1'])[0], s = await this.noCliente(nome, tag || pad) || (this.opgg && await this.opgg.jogador(nome, tag || pad).then((j) => j && { ...j.conta, elo: (eloDe(j.filas) || {}).texto }).catch(() => { falhou = true; return null; })); return s ? { nome: s.nome, tag: s.tag, icone: s.icone ?? null, nivel: s.nivel, elo: s.elo || null, de: 'Perfil encontrado' } : falhou ? { falhou: true } : null;
  }
  async passo() {
    if (this.indo) return; const a = this.acesso(); if (!a) return this.sair(); this.indo = true;
    try {
      const o = { auth: a.auth, timeout: 9000 }, eu = await pegar(a.base + '/lol-summoner/v1/current-summoner', o).catch((e) => { this.anotar('PERFIL', 'não li agora: ' + e.message); return null; }); if (!eu || !eu.puuid) return;
      if (eu.puuid !== this.dono) { if (this.dono) this.anotar('PERFIL', 'outra conta aberta no cliente'); this.limpar(); this.dono = this.ultima = eu.puuid; if (this.cofre) this.cofre.abriu(eu.puuid); if (!this.abrir(eu.puuid)) this.perfis.set(eu.puuid, { proxima: 0, visiveis: PAG, dados: { conta: this.conta(eu), minha: true, lendo: true, lista: [] } }); this.mudou(); }
      for (const u of new Set([this.quem, this.dono])) if (!deFora(u)) await this.ler(a, o, u, u === eu.puuid ? eu : null);
    } finally { this.indo = false; }
  }
  async ler(a, o, puuid, eu) {
    const p = this.perfis.get(puuid); if (!p || Date.now() < p.proxima) return; const u = encodeURIComponent(puuid), vale = () => this.perfis.get(puuid) === p;
    try {
      const [rk, h, nome, s] = await Promise.all([pegar(`${a.base}/lol-ranked/v1/ranked-stats/${u}`, o).catch(() => null), this.pagina(a, o, u, 0), this.nomeDe(a, o), eu || pegar(`${a.base}/lol-summoner/v2/summoners/puuid/${u}`, o)]); if (!vale()) return;
      const q = (rk && rk.queueMap) || {}, solo = lerElo(q.RANKED_SOLO_5x5, 'Solo'), flex = lerElo(q.RANKED_FLEX_SR, 'Flex'), conta = this.conta(s), novas = this.traduz(h, puuid, nome); if (eu && this.pdl) { this.pdl.anotar(puuid, 'solo', solo); this.pdl.anotar(puuid, 'flex', flex); } if (eu) this.guardar({ puuid, ...conta, elo: solo || flex });
      p.nome = nome; p.dados = { conta, minha: puuid === this.dono, elo: eloDe(rk), solo, flex, semElo: !rk, pico: p.dados.pico || null, extra: p.dados.extra || {}, buscando: !p.fim }; this.montar(p, puuid, novas); this.salvar(puuid, p); p.proxima = Date.now() + (p.rapidas > 0 ? (p.rapidas--, 40000) : 600000); if (((h.games || {}).games || []).length < PAG) p.fim = true; this.anotar('PERFIL', `${p.lista.length} partidas lidas`); this.mudou();
      if (this.pico && !p.picoLido && (solo || flex) && conta.nome && conta.tag) { p.picoLido = true; this.pico(a, o, conta).then((x) => { if (x && vale()) { p.dados = { ...p.dados, pico: x }; this.salvar(puuid, p); this.mudou(); } }).catch((e) => this.anotar('PERFIL', 'melhor elo: ' + e.message)); }
      if (!p.fundo) p.fundo = this.resto(a, o, puuid, p, vale).catch((e) => this.anotar('PERFIL', 'histórico: ' + e.message)).finally(() => { p.fundo = null; if (vale() && p.dados.buscando) { p.dados = { ...p.dados, buscando: false }; this.mudou(); } });
    } catch (e) { p.proxima = Date.now() + 30000; if (this.opgg && p.pedido && vale() && !eu) { this.anotar('PERFIL', 'o cliente não abriu este perfil, tento pelo OP.GG: ' + e.message); const j = await this.opgg.jogador(p.pedido.nome, p.pedido.tag).catch(() => null); if (j && vale()) { const f = this.guardarFora(j); if (this.alvo === puuid) { this.alvo = f; this.mudou(); } return void this.lerFora(f, j); } } if (vale() && p.dados.lendo) { p.dados = { ...p.dados, lendo: false, erro: true }; this.mudou(); } this.anotar('PERFIL', 'não li agora: ' + e.message); }
  }
  pagina(a, o, u, de) { return pegar(`${a.base}/lol-match-history/v1/products/lol/${u}/matches?begIndex=${de}&endIndex=${de + PAG - 1}`, o); }
  traduz(h, puuid, nome) { return lerMinhas(h, puuid).map((x) => ({ ...x, campeao: nome(x.campeao) })); }
  montar(p, puuid, novas) {
    const m = new Map([...(p.lista || []), ...novas].map((x) => [x.id || x.quando, x])), doCliente = [...m.values()].filter((x) => typeof x.id === 'number'); p.lista = [...m.values()].filter((x) => typeof x.id !== 'string' || !doCliente.some((y) => mesma(x, y))).sort((a, b) => b.quando - a.quando).slice(0, MAXIMO); const l = p.lista, g = this.pdl ? this.pdl.ganhos(puuid, l) : {};
    const f = { todas: l, solo: l.filter((x) => x.fila === 'Ranqueada solo'), flex: l.filter((x) => x.fila === 'Ranqueada flex'), normal: l.filter((x) => /^(Normal|Partida rápida)/.test(x.fila)) }; p.dados = { ...p.dados, lista: l, resumo: resumir(l), ganhos: g, pdl: this.pdl ? this.pdl.de(puuid) : { solo: [], flex: [] }, curva: Object.fromEntries(['solo', 'flex'].map((k) => [k, curva(l, k, p.dados[k], this.pdl ? this.pdl.de(puuid)[k] : [], g)])), rotas: Object.fromEntries(Object.entries(f).map(([k, x]) => [k, porRota(x, g)])) };
  }
  // Depois da primeira página, busca com calma as partidas mais antigas e os detalhes das que estão na tela.
  async resto(a, o, puuid, p, vale) {
    await this.detalhar(a, o, puuid, p, vale); const u = encodeURIComponent(puuid);
    for (let de = PAG; de < MAXIMO && !p.fim && vale(); de += PAG) { const h = await this.pagina(a, o, u, de), n = ((h.games || {}).games || []).length; if (!vale()) return; if (n < PAG || de + PAG >= MAXIMO) p.fim = true; this.montar(p, puuid, this.traduz(h, puuid, p.nome)); this.mudou(); } if (vale()) this.salvar(puuid, p);
    if (vale()) await this.detalhar(a, o, puuid, p, vale);
  }
  async detalhar(a, o, puuid, p, vale) {
    const fila = p.lista.slice(0, p.visiveis).filter((x) => x.id && !p.dados.extra[x.id]); if (!fila.length) return; let feitas = 0;
    await Promise.all([0, 1, 2].map(async () => { for (let x; (x = fila.shift());) { if (!vale()) return; const t = await this.partidaDe(a, o, x.id, puuid).catch(() => null); if (!t || !vale()) continue; this.resumo(p, x.id, t); if (++feitas % 7 === 0) { p.dados = { ...p.dados }; this.mudou(); } } }));
    if (vale()) { p.dados = { ...p.dados }; this.mudou(); }
  }
  resumo(p, id, t) { const eu = t.flatMap((y) => y.jogadores).find((y) => y.eu); p.dados.extra[id] = { times: t.map((y) => y.jogadores.map((j) => ({ c: j.campeao, n: j.nome, t: j.tag, eu: j.eu }))), medalhas: medalhas(t), nota: eu && eu.nota, melhor: eu && eu.melhor }; }
  async mais(n) { if (deFora(this.quem)) return; const p = this.perfis.get(this.quem), a = this.acesso(), puuid = this.quem; if (!p || !p.lista || !a) return; p.visiveis = Math.min(MAXIMO, Math.max(p.visiveis, n)); await this.detalhar(a, { auth: a.auth, timeout: 9000 }, puuid, p, () => this.perfis.get(puuid) === p); }
  conta(eu) { return { nome: eu.gameName || eu.displayName || '', tag: eu.tagLine || '', nivel: eu.summonerLevel || null, icone: eu.profileIconId ?? null }; }
  async partidaDe(a, o, id, puuid) { const [g, nome] = await Promise.all([pegar(`${a.base}/lol-match-history/v1/games/${id}`, o), this.nomeDe(a, o)]), t = lerPartida(g, puuid); for (const x of t) { x.bans = x.bans.map(nome); for (const j of x.jogadores) j.campeao = nome(j.campeao); } return t; }
  /* As últimas 5 partidas da conta dele, analisadas. O que já foi analisado por completo fica guardado, e abre mesmo com o LoL fechado. */
  async analises(campeao, guardadas, guardar) {
    const u = this.dono || this.ultima, p = this.perfis.get(u); if (!p || !p.lista) return { l: [], padrao: null, lendo: !!(p && p.dados.lendo) }; const ult = p.lista.filter((x) => x.id).slice(0, 5); let novas = 0;
    const l = await Promise.all(ult.map(async (x) => { const g = guardadas[x.id]; if (g && g.v === 1 && (g.semLinha !== true || !this.acesso() || typeof x.id === 'string')) return g; const d = this.acesso() || (p.gemeas || {})[x.id] || typeof x.id === 'string' ? await this.partida(x.id, u).catch((e) => { this.anotar('ANALISE', e.message); return null; }) : null, a = analisarPartida(x, d, { campeao, normal: normalDe(p.lista.filter((y) => y.id !== x.id), x.pos) }); if (d) { if (!d.linha) a.semLinha = true; guardadas[x.id] = a; novas++; } return a; }));
    if (novas) { const k = Object.keys(guardadas); if (k.length > 60) k.sort((a, b) => guardadas[a].quando - guardadas[b].quando).slice(0, k.length - 60).forEach((i) => delete guardadas[i]); guardar(guardadas); } return { l, padrao: padrao(l), lendo: false };
  }
  async partida(id, dono = this.quem) {
    if (deFora(dono) || typeof id === 'string' || (!this.acesso() && this.opgg)) return this.partidaFora(id, dono);
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Essa partida não tem detalhes.'); const k = dono + '|' + id; if (this.vistas.has(k)) return this.vistas.get(k); const a = this.acesso(); if (!a) throw new Error('Os detalhes desta partida não estão disponíveis agora.'); const o = { auth: a.auth, timeout: 9000 };
    const [times, tl] = await Promise.all([this.partidaDe(a, o, id, dono), pegar(`${a.base}/lol-match-history/v1/game-timelines/${id}`, o).catch(() => null)]), r = { times, medalhas: medalhas(times), linha: tl && lerLinha(tl, times) }; if (this.perfis.has(dono)) this.vistas.set(k, r); return r;
  }
  normal(pos) { const p = this.perfis.get(this.dono); return p && p.lista ? normalDe(p.lista, pos) : null; }
}
module.exports = { Minhas, lerMinhas, normalDe, resumir, porRota, lerPartida, lerLinha, medalhas };
