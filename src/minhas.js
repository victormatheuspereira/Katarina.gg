'use strict';
// Seu perfil: reconhece a conta aberta no cliente do LoL, com elo, histórico, medalhas e o seu normal de farm e visão. As partidas não são guardadas em disco.
const { pegar } = require('./leitura'); const { eloDe, lerElo } = require('./rivais'), { rivalDe } = require('./analise');
const lugar = (t = {}) => (t.lane === 'JUNGLE' ? 'jungle' : t.lane === 'TOP' ? 'top' : /^MID/.test(t.lane || '') ? 'mid' : t.lane === 'BOTTOM' ? (/SUPPORT/.test(t.role || '') ? 'support' : 'adc') : null);
const FILAS = { 0: 'Personalizada', 400: 'Normal alternada', 420: 'Ranqueada solo', 430: 'Normal às cegas', 440: 'Ranqueada flex', 450: 'ARAM', 480: 'Partida rápida', 490: 'Normal', 700: 'Clash', 900: 'URF', 1700: 'Arena', 1900: 'URF' }, ROTAS = ['top', 'jungle', 'mid', 'adc', 'support'], PAG = 20, MAXIMO = 100;
const nomeFila = (g) => FILAS[g.queueId] || (g.mapId === 12 ? 'ARAM' : g.mapId === 11 ? 'Normal' : 'Outro modo');
const itensDe = (s) => [0, 1, 2, 3, 4, 5].map((k) => s['item' + k]).filter(Boolean), csDe = (s) => (s.totalMinionsKilled || 0) + (s.neutralMinionsKilled || 0), kdaDe = (s) => [s.kills || 0, s.deaths || 0, s.assists || 0];
// Modo de treino não é partida: não entra no histórico nem na taxa de vitórias.
const treino = (g) => g.gameMode === 'PRACTICETOOL' || g.queueId === 3140;
function lerMinhas(h, puuid) {
  return (((h || {}).games || {}).games || []).filter((g) => (g.gameDuration || 0) > 300 && !treino(g)).sort((a, b) => (b.gameCreation || 0) - (a.gameCreation || 0)).map((g) => {
    const i = (g.participantIdentities || []).find((x) => x.player && x.player.puuid === puuid), p = (g.participants || []).length === 1 ? g.participants[0] : (g.participants || []).find((x) => i && x.participantId === i.participantId); if (!p) return null; const s = p.stats || {}, min = g.gameDuration / 60, cs = csDe(s);
    return { id: g.gameId || null, fila: nomeFila(g), quando: g.gameCreation || 0, seg: g.gameDuration, mapa: g.mapId, campeao: p.championId, nivel: s.champLevel || null, feiticos: [p.spell1Id, p.spell2Id].filter(Boolean), runas: [s.perk0, s.perkSubStyle].filter(Boolean), dano: s.totalDamageDealtToChampions || 0, ouroMin: Math.round((s.goldEarned || 0) / min), venceu: !!s.win, kda: kdaDe(s), cs, csMin: +(cs / min).toFixed(1), visaoMin: +((s.visionScore || 0) / min).toFixed(2), pos: g.mapId === 11 ? lugar(p.timeline) : null, itens: itensDe(s) };
  }).filter(Boolean);
}
// Média das suas partidas na mesma rota; com menos de 3, não arrisca um número.
function normalDe(l, pos) { const f = l.filter((x) => x.mapa === 11 && x.pos === pos); if (f.length < 3) return null; const m = (k) => f.reduce((s, x) => s + x[k], 0) / f.length; return { farm: +m('csMin').toFixed(1), visao: +m('visaoMin').toFixed(2), de: f.length }; }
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
  return [...new Set(l.map((x) => x.time))].sort((a, b) => (b === meu) - (a === meu)).map((t) => { const js = l.filter((x) => x.time === t), i = info[t] || {}; return { meu: t === meu, venceu: js.some((x) => x.venceu), abates: abates(t), ouro: js.reduce((s, x) => s + x.ouro, 0), torres: i.towerKills || 0, dragoes: i.dragonKills || 0, baroes: i.baronKills || 0, bans: (i.bans || []).map((b) => b.championId).filter((x) => x > 0), jogadores: js }; });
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
const { curva } = require('./pdl'), { analisarPartida, padrao } = require('./analise');
class Minhas {
  constructor({ acesso, nomeDe, mudou, anotar, pdl = null, conta = () => {}, cofre = null, pico = null }) { Object.assign(this, { acesso, nomeDe, anotar, pdl, cofre, pico, guardar: conta, avisar: mudou }); this.limpar(); this.ultima = cofre && cofre.ultima(); if (this.ultima) this.abrir(this.ultima); }
  limpar() { this.dono = null; this.alvo = null; this.perfis = new Map(); this.vistas = new Map(); }
  mudou() { this.avisar(); }
  get quem() { return this.alvo || this.dono || this.ultima || null; }
  // Contas dele que o app já leu: ficam neste computador para abrir com o LoL fechado. Só as partidas dele, sem os outros jogadores.
  abrir(puuid) { const d = this.cofre && this.cofre.ler(puuid); if (!d || this.perfis.has(puuid)) return !!d; const p = { proxima: 0, visiveis: PAG, nome: null, lista: [], dados: { ...d.dados, extra: {}, minha: true, lendo: false, erro: false, buscando: false, salva: d.quando } }; this.perfis.set(puuid, p); this.montar(p, puuid, d.lista); return true; }
  salvar(puuid, p) { if (this.cofre && this.cofre.minha(puuid)) { const { conta, elo, solo, flex, semElo, pico } = p.dados; this.cofre.gravar(puuid, { quando: Date.now(), dados: { conta, elo, solo, flex, semElo, pico }, lista: p.lista }); } }
  get dados() { const p = this.perfis.get(this.quem); return p ? p.dados : null; }
  velho() { const p = this.perfis.get(this.dono); if (p) { p.proxima = Math.min(p.proxima, Date.now() + 20000); p.rapidas = 4; } } // o PDL demora um pouco para mudar depois da partida
  atualizar() { if (!this.acesso()) throw new Error('Abra o LoL para atualizar. Enquanto isso, mostro a última leitura.'); const p = this.perfis.get(this.quem); if (p) p.proxima = 0; return this.passo(); }
  // Meus números com um campeão, só com as partidas da minha conta que o app já leu.
  comCampeao(id) { const p = this.perfis.get(this.dono), l = ((p && p.lista) || []).filter((x) => x.campeao === id && x.seg >= 300); return l.length ? { n: l.length, v: venc(l), kda: kdaMedio(l) } : null; }
  sair() { if (!this.dono) return; const u = this.dono; this.limpar(); this.ultima = u; this.abrir(u); this.mudou(); }
  ver(puuid) { const novo = puuid && puuid !== this.dono ? puuid : null; if (novo === this.alvo) return; if (novo && !this.perfis.has(novo) && !this.abrir(novo) && !this.acesso()) throw new Error('Abra o LoL para buscar este perfil.'); this.alvo = novo; if (novo && !this.perfis.has(novo)) this.perfis.set(novo, { proxima: 0, visiveis: PAG, dados: { conta: { nome: '', tag: '' }, minha: false, lendo: true, lista: [] } }); this.mudou(); return this.passo(); }
  async procurar(nome, tag) {
    const a = this.acesso(); if (!a) throw new Error('Abra o cliente do LoL para procurar um jogador.'); const o = { auth: a.auth, timeout: 9000 }, q = `gameName=${encodeURIComponent(nome)}&tagLine=${encodeURIComponent(tag)}`;
    const s = await pegar(`${a.base}/lol-summoner/v1/alias/lookup?${q}`, o).catch(() => pegar(`${a.base}/lol-summoner/v1/summoners?name=${encodeURIComponent(nome + '#' + tag)}`, o)).catch(() => null); if (!s || !s.puuid) throw new Error(`Não encontrei ${nome}#${tag} neste servidor.`); return this.ver(s.puuid);
  }
  async passo() {
    if (this.indo) return; const a = this.acesso(); if (!a) return this.sair(); this.indo = true;
    try {
      const o = { auth: a.auth, timeout: 9000 }, eu = await pegar(a.base + '/lol-summoner/v1/current-summoner', o).catch((e) => { this.anotar('PERFIL', 'não li agora: ' + e.message); return null; }); if (!eu || !eu.puuid) return;
      if (eu.puuid !== this.dono) { if (this.dono) this.anotar('PERFIL', 'outra conta aberta no cliente'); this.limpar(); this.dono = this.ultima = eu.puuid; if (this.cofre) this.cofre.abriu(eu.puuid); if (!this.abrir(eu.puuid)) this.perfis.set(eu.puuid, { proxima: 0, visiveis: PAG, dados: { conta: this.conta(eu), minha: true, lendo: true, lista: [] } }); this.mudou(); }
      for (const u of new Set([this.quem, this.dono])) await this.ler(a, o, u, u === eu.puuid ? eu : null);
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
    } catch (e) { p.proxima = Date.now() + 30000; if (vale() && p.dados.lendo) { p.dados = { ...p.dados, lendo: false, erro: true }; this.mudou(); } this.anotar('PERFIL', 'não li agora: ' + e.message); }
  }
  pagina(a, o, u, de) { return pegar(`${a.base}/lol-match-history/v1/products/lol/${u}/matches?begIndex=${de}&endIndex=${de + PAG - 1}`, o); }
  traduz(h, puuid, nome) { return lerMinhas(h, puuid).map((x) => ({ ...x, campeao: nome(x.campeao) })); }
  montar(p, puuid, novas) {
    const m = new Map([...(p.lista || []), ...novas].map((x) => [x.id || x.quando, x])); p.lista = [...m.values()].sort((a, b) => b.quando - a.quando).slice(0, MAXIMO); const l = p.lista, g = this.pdl ? this.pdl.ganhos(puuid, l) : {};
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
    await Promise.all([0, 1, 2].map(async () => { for (let x; (x = fila.shift());) { if (!vale()) return; const t = await this.partidaDe(a, o, x.id, puuid).catch(() => null); if (!t || !vale()) continue; const eu = t.flatMap((y) => y.jogadores).find((y) => y.eu); p.dados.extra[x.id] = { times: t.map((y) => y.jogadores.map((j) => ({ c: j.campeao, n: j.nome, t: j.tag, eu: j.eu }))), medalhas: medalhas(t), nota: eu && eu.nota, melhor: eu && eu.melhor }; if (++feitas % 7 === 0) { p.dados = { ...p.dados }; this.mudou(); } } }));
    if (vale()) { p.dados = { ...p.dados }; this.mudou(); }
  }
  async mais(n) { const p = this.perfis.get(this.quem), a = this.acesso(), puuid = this.quem; if (!p || !p.lista || !a) return; p.visiveis = Math.min(MAXIMO, Math.max(p.visiveis, n)); await this.detalhar(a, { auth: a.auth, timeout: 9000 }, puuid, p, () => this.perfis.get(puuid) === p); }
  conta(eu) { return { nome: eu.gameName || eu.displayName || '', tag: eu.tagLine || '', nivel: eu.summonerLevel || null, icone: eu.profileIconId ?? null }; }
  async partidaDe(a, o, id, puuid) { const [g, nome] = await Promise.all([pegar(`${a.base}/lol-match-history/v1/games/${id}`, o), this.nomeDe(a, o)]), t = lerPartida(g, puuid); for (const x of t) { x.bans = x.bans.map(nome); for (const j of x.jogadores) j.campeao = nome(j.campeao); } return t; }
  /* As últimas 5 partidas da conta dele, analisadas. O que já foi analisado por completo fica guardado, e abre mesmo com o LoL fechado. */
  async analises(campeao, guardadas, guardar) {
    const u = this.dono || this.ultima, p = this.perfis.get(u); if (!p || !p.lista) return { l: [], padrao: null, lendo: !!(p && p.dados.lendo) }; const ult = p.lista.filter((x) => x.id).slice(0, 5); let novas = 0;
    const l = await Promise.all(ult.map(async (x) => { const g = guardadas[x.id]; if (g && g.v === 1) return g; const d = this.acesso() ? await this.partida(x.id, u).catch((e) => { this.anotar('ANALISE', e.message); return null; }) : null, a = analisarPartida(x, d, { campeao, normal: normalDe(p.lista.filter((y) => y.id !== x.id), x.pos) }); if (d) { guardadas[x.id] = a; novas++; } return a; }));
    if (novas) { const k = Object.keys(guardadas); if (k.length > 60) k.sort((a, b) => guardadas[a].quando - guardadas[b].quando).slice(0, k.length - 60).forEach((i) => delete guardadas[i]); guardar(guardadas); } return { l, padrao: padrao(l), lendo: false };
  }
  async partida(id, dono = this.quem) {
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Essa partida não tem detalhes.'); const k = dono + '|' + id; if (this.vistas.has(k)) return this.vistas.get(k); const a = this.acesso(); if (!a) throw new Error('Abra o cliente do LoL para ver os detalhes.'); const o = { auth: a.auth, timeout: 9000 };
    const [times, tl] = await Promise.all([this.partidaDe(a, o, id, dono), pegar(`${a.base}/lol-match-history/v1/game-timelines/${id}`, o).catch(() => null)]), r = { times, medalhas: medalhas(times), linha: tl && lerLinha(tl, times) }; if (this.perfis.has(dono)) this.vistas.set(k, r); return r;
  }
  normal(pos) { const p = this.perfis.get(this.dono); return p && p.lista ? normalDe(p.lista, pos) : null; }
}
module.exports = { Minhas, lerMinhas, normalDe, resumir, porRota, lerPartida, lerLinha, medalhas };
