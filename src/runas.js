'use strict';
/* Runas: descobre o provável adversário de rota, escolhe a página que mais vence contra ele e grava no cliente do LoL.
 * Só mexe em uma página com o nome do app. Nunca apaga nem troca as páginas do jogador sem ele clicar pedindo. */
const { MARCA, nosso } = require('./marca'); const { pegar, mandar } = require('./leitura'); const { POS } = require('./builds'); const { tres } = require('./tres'); const PAGINAS = require('../dados/paginas.json').campeoes;
const POSICOES = ['top', 'jungle', 'mid', 'adc', 'support'];
const FRAG = [[[5008, 'Força adaptativa', 'AdaptiveForce'], [5005, 'Velocidade de ataque', 'AttackSpeed'], [5007, 'Aceleração de habilidade', 'CDRScaling']], [[5008, 'Força adaptativa', 'AdaptiveForce'], [5010, 'Velocidade de movimento', 'MovementSpeed'], [5001, 'Vida por nível', 'HealthPlus']], [[5011, 'Vida', 'HealthScaling'], [5013, 'Tenacidade', 'Tenacity'], [5001, 'Vida por nível', 'HealthPlus']]].map((l) => l.map(([id, nome, ic]) => ({ id, nome, ic: `perk-images/StatMods/StatMods${ic}Icon.png` })));
const lerRunas = (r) => r.map((e) => ({ id: e.id, nome: e.name, ic: e.icon, filas: e.slots.map((s) => s.runes.map((x) => ({ id: x.id, nome: x.name, ic: x.icon, desc: x.shortDesc.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() }))) }));

// Testa todas as formas de encaixar os campeões nas cinco rotas e soma a chance de cada um estar em cada rota.
function chances(ids, rotas) {
  const l = ids.slice(0, 5), soma = l.map(() => ({})); let total = 0; const usado = {}, onde = [];
  const vai = (i, peso) => { if (i === l.length) { total += peso; onde.forEach((p, k) => (soma[k][p] = (soma[k][p] || 0) + peso)); return; } const r = rotas[l[i]]; for (const p of POSICOES) { if (usado[p]) continue; usado[p] = 1; onde[i] = p; vai(i + 1, peso * (r ? Math.max(.004, r[p] || 0) : .2)); usado[p] = 0; } };
  vai(0, 1); return l.map((id, k) => ({ id, rotas: Object.fromEntries(POSICOES.map((p) => [p, (soma[k][p] || 0) / (total || 1)])) }));
}
const provaveis = (inimigos, pos, rotas) => chances(inimigos, rotas).map((x) => ({ id: x.id, p: x.rotas[pos] })).sort((a, b) => b.p - a.p);
const minhaRota = (meu, aliados, rotas) => Object.entries(chances([meu, ...aliados], rotas)[0].rotas).sort((a, b) => b[1] - a[1])[0][0];

class Pagina { // confere e edita uma página: {p, s, pr:[4], sr:[2], mod:[3]}
  constructor(estilos) { this.estilos = estilos; }
  e(id) { return this.estilos.find((x) => x.id === id); }
  certa(g) {
    if (!g || g.p === g.s) return null; const p = this.e(g.p), s = this.e(g.s); if (!p || !s) return null;
    const pr = p.filas.map((f) => (f.find((r) => (g.pr || []).includes(r.id)) || {}).id), filas = (g.sr || []).map((id) => s.filas.findIndex((f, k) => k > 0 && f.some((r) => r.id === id)));
    if (pr.some((x) => !x) || filas.length !== 2 || filas.includes(-1) || filas[0] === filas[1]) return null;
    return { p: g.p, s: g.s, pr, sr: [...g.sr], mod: FRAG.map((f, k) => (f.some((x) => x.id === (g.mod || [])[k]) ? g.mod[k] : f[0].id)) };
  }
  mexer(g, { tipo, id, fila }) {
    const n = { ...g, pr: [...g.pr], sr: [...g.sr], mod: [...g.mod] }, padrao = (e) => [e.filas[1][0].id, e.filas[2][0].id];
    if (tipo === 'p' && this.e(id) && id !== g.p) { n.p = id; n.pr = this.e(id).filas.map((f) => f[0].id); if (n.s === id) { n.s = g.p; n.sr = padrao(this.e(g.p)); } }
    else if (tipo === 's' && this.e(id) && id !== g.p && id !== g.s) { n.s = id; n.sr = padrao(this.e(id)); }
    else if (tipo === 'pr') { const k = this.e(g.p).filas.findIndex((f) => f.some((r) => r.id === id)); if (k >= 0) n.pr[k] = id; }
    else if (tipo === 'sr' && !g.sr.includes(id)) { const f = this.e(g.s).filas, de = (x) => f.findIndex((l) => l.some((r) => r.id === x)), k = de(id); if (k > 0) { const j = g.sr.findIndex((x) => de(x) === k); if (j >= 0) n.sr[j] = id; else n.sr = [g.sr[1], id]; } }
    else if (tipo === 'mod' && FRAG[fila] && FRAG[fila].some((x) => x.id === id)) n.mod[fila] = id;
    return n;
  }
}
const ids = (g) => [...g.pr, ...g.sr, ...g.mod], igual = (a, b) => !!a && !!b && [...a].sort().join() === [...b].sort().join();

class Runas {
  constructor({ motor, builds, dados, cfg, salvar, mudou, anotar, falar, acesso }) { Object.assign(this, { motor, builds, dados, cfg, salvar, mudou, anotar, falar, acesso }); this.pag = new Pagina(dados.estilos); this.cache = new Map(); this.v = 0; this.limpar(); }
  limpar() { const v = this.t; this.ultimo = v && v.campeao && v.estilo && this.posta && !this.parou && igual(this.posta, ids(v.pagina)) ? { campeao: v.campeao, estilo: v.estilo } : null; this.ultimoAlvo = v && v.campeao && v.alvo ? { campeao: v.campeao, alvo: v.alvo } : null; this.t = { estilo: null, core: null, misto: false, jeitos: false, campeao: null, pos: null, alvo: null, provaveis: [], opcoes: [], opcao: 0, pagina: null, origem: null, carregando: false, noCliente: false, erro: null, cheio: null, emSelecao: false, fechado: false }; this.mao = {}; this.posta = null; this.parou = false; this.dito = null; }
  nome(id) { return (this.motor.campeao(id) || {}).nome || id; }
  chave() { return this.t.campeao + '|' + this.t.pos; }
  itensDe(estilo) { const t = this.t, c = (this.guardadas().cores || {})[estilo], b = this.builds && this.builds.de(t.campeao, t.pos); return (((c || (b && b.core) || {}).ids) || []).slice(0, 2); }
  publico() { const t = this.t; return { ...t, nome: t.campeao && this.nome(t.campeao), alvoNome: t.alvo && this.nome(t.alvo), provaveis: t.provaveis.map((x) => ({ ...x, nome: this.nome(x.id) })), opcoes: t.opcoes.map((x) => ({ ...x, itens: this.itensDe(x.estilo) })), alvoMao: !!this.mao.alvo, temMinha: !!(this.cfg.minhasRunas || {})[this.chave()], minha: this.pag.certa((this.cfg.minhasRunas || {})[this.chave()]), parou: this.parou }; }

  // Chamado a cada segundo com a seleção de campeões (ou null fora dela).
  async passo(sel) {
    const t = this.t; if (!sel) { if (t.emSelecao) { this.limpar(); this.mudou(); } return; }
    if (!t.emSelecao) { this.limpar(); this.t.emSelecao = true; } const n = this.t; n.fechado = sel.fechado;
    const pos = this.mao.pos || POS[String(sel.posicao || '').toUpperCase()] || (sel.meu ? minhaRota(sel.meu, sel.aliados, this.dados.rotas) : null);
    n.provaveis = pos ? provaveis(sel.inimigos, pos, this.dados.rotas) : []; if (this.mao.alvo && !sel.inimigos.includes(this.mao.alvo)) delete this.mao.alvo;
    const alvo = this.mao.alvo || (n.provaveis[0] || {}).id || null; if (n.campeao !== sel.meu || n.pos !== pos || n.alvo !== alvo) { if (n.campeao !== sel.meu) { this.mao.pagina = false; delete this.mao.escolha; delete this.mao.estilo; } await this.montar(sel.meu, pos, alvo); }
    if (!sel.aram && sel.fechado && this.cfg.runasAuto !== false && !this.parou && !this.t.carregando && !this.t.cheio && this.t.pagina && !igual(this.posta, ids(this.t.pagina)) && Date.now() > (this.espera || 0)) await this.aplicar({ auto: true });
  }
  async confronto(eu, pos, alvo) { const k = [eu, pos, alvo].join('|'); if (!this.cache.has(k)) { const p = this.builds.confronto(eu, pos, alvo); this.cache.set(k, p); p.catch(() => setTimeout(() => this.cache.delete(k), 5000)); } return this.cache.get(k); }
  async montar(campeao, pos, alvo) {
    const v = ++this.v, t = this.t; Object.assign(t, { campeao, pos, alvo, erro: null, noCliente: false }); if (!campeao) { Object.assign(t, { opcoes: [], pagina: null, origem: null, carregando: false }); return this.mudou(); }
    const geral = this.builds.de(campeao, pos), base = geral && this.pag.certa(geral.runas), pp = this.guardadas(), certas = (l) => l.map((x) => ({ ...x, pag: this.pag.certa(x.pag) })).filter((x) => x.pag); let conf = [], falhou = false;
    if (alvo) { t.carregando = true; this.mudou(); try { conf = certas(await this.confronto(campeao, pos, alvo)); } catch (e) { falhou = true; this.anotar('RUNAS', 'sem dados do confronto: ' + e.message); } if (v !== this.v) return; }
    t.carregando = false; t.opcoes = tres(conf, certas(pp.paginas || []), pp.estilos); t.misto = new Set(Object.values(pp.estilos || {})).size > 1; t.jeitos = pp.cores && pp.cores.AP && pp.cores.AD && Math.min(pp.cores.AP.jogos, pp.cores.AD.jogos) >= 100 && pp.ap >= .15 && pp.ap <= .85 ? true : t.misto;
    if (base && t.opcoes.length < 3 && !t.opcoes.some((x) => x.pag.pr[0] === base.pr[0] && x.pag.s === base.s)) t.opcoes.push({ pag: base, geral: true });
    t.pouco = !!alvo && !falhou && !t.opcoes.some((x) => x.fonte === 'confronto'); t.semNet = falhou;
    if (this.mao.pagina) return this.mudou(); // ele montou a dele: a sugestão muda, a página não
    const e = this.mao.escolha; if (e) { const q = [(x) => e.estilo && x.estilo === e.estilo, (x) => x.pag.pr[0] === e.runa].map((f) => t.opcoes.findIndex(f)).find((k) => k >= 0); return this.usar(q || 0); } // trocou o rival: fica o jeito que ele escolheu
    const minha = this.pag.certa((this.cfg.minhasRunas || {})[this.chave()]); this.usar(minha ? 'minha' : 0);
  }
  paginasDe(id, pos) { const g = ((PAGINAS[id] || {})[pos] || {}), vistas = new Set(); return (g.paginas || []).map((x) => ({ ...x, pag: this.pag.certa(x.pag) })).filter((x) => x.pag && x.jogos >= 30 && !vistas.has(x.pag.pr[0] + "|" + x.pag.s) && vistas.add(x.pag.pr[0] + "|" + x.pag.s)).slice(0, 3).map((x) => ({ pag: x.pag, jogos: x.jogos, vit: x.ganhas / x.jogos, estilo: (g.estilos || {})[x.pag.pr[0]] || null })); }
  guardadas() { return (PAGINAS[this.t.campeao] || {})[this.t.pos] || {}; }
  // A runa principal diz se a partida é de AP ou de AD; os itens da loja e o coach seguem isso.
  marcar() { const t = this.t, pp = this.guardadas(), c = (pp.cores || {}); t.estilo = (t.jeitos && ((t.misto && t.pagina && pp.estilos[t.pagina.pr[0]]) || this.mao.estilo)) || null; t.core = (t.estilo && c[t.estilo]) || null; }
  usar(q) { const t = this.t; if (q === 'minha') { const m = this.pag.certa((this.cfg.minhasRunas || {})[this.chave()]); if (m) Object.assign(t, { pagina: m, origem: 'minha', opcao: null }); } else if (t.opcoes[q]) Object.assign(t, { pagina: t.opcoes[q].pag, origem: 'sugestao', opcao: q }); else Object.assign(t, { pagina: null, origem: null }); this.marcar(); t.noCliente = !!t.pagina && igual(this.posta, ids(t.pagina)); this.mudou(); }

  // Pedidos da tela
  async agir(d) {
    const t = this.t;
    if (d.campeao !== undefined && !t.emSelecao) { this.mao = {}; const c = this.motor.campeao(d.campeao); if (!c) return; const r = this.dados.rotas[c.id] || {}, pos = POSICOES.slice().sort((a, b) => (r[b] || 0) - (r[a] || 0))[0]; if (POSICOES.includes(d.posLivre)) return this.montar(c.id, d.posLivre, null); await this.montar(c.id, pos, null); }
    else if (POSICOES.includes(d.pos)) { this.mao.pos = d.pos; if (!t.emSelecao) await this.montar(t.campeao, d.pos, t.alvo); }
    else if (d.alvo !== undefined) { const c = d.alvo && this.motor.campeao(d.alvo); if (d.alvo && !c) return; this.mao.alvo = c ? c.id : null; this.mao.pagina = false; const id = c ? c.id : (t.provaveis[0] || {}).id || null; await this.montar(t.campeao, t.pos, id); }
    else if (d.usar !== undefined) { const o = t.opcoes[d.usar]; this.mao.pagina = d.usar === 'minha'; if (o && d.usar !== 0) this.mao.escolha = { runa: o.pag.pr[0], estilo: o.estilo }; else delete this.mao.escolha; this.usar(d.usar); }
    else if (['AP', 'AD'].includes(d.estilo) && t.jeitos) { this.mao.estilo = d.estilo; const k = t.opcoes.findIndex((x) => t.misto && x.estilo === d.estilo); if (k >= 0) { this.mao.pagina = false; this.mao.escolha = { runa: t.opcoes[k].pag.pr[0], estilo: d.estilo }; this.usar(k); } else { this.marcar(); this.mudou(); } }
    else if (d.mexer && t.pagina) { this.mao.pagina = true; Object.assign(t, { pagina: this.pag.mexer(t.pagina, d.mexer), origem: 'mao', opcao: null }); this.marcar(); t.noCliente = igual(this.posta, ids(t.pagina)); this.espera = Date.now() + 1500; this.mudou(); }
    else if (d.salvar && t.pagina) { this.cfg.minhasRunas = { ...this.cfg.minhasRunas, [this.chave()]: t.pagina }; t.origem = 'minha'; this.salvar(); this.mudou(); }
    else if (d.apagar) { delete (this.cfg.minhasRunas || {})[this.chave()]; this.salvar(); this.mao.pagina = false; this.usar(0); }
    else if (d.aplicar) { this.parou = false; await this.aplicar({ trocar: !!d.trocar }); if (this.t.erro) throw new Error(this.t.erro); }
  }

  async aplicar({ auto = false, trocar = false } = {}) {
    const t = this.t, g = t.pagina; if (!g || this.gravando) return; this.gravando = true; const quero = ids(g);
    try {
      const a = this.acesso(); if (!a) throw new Error('Abra o cliente do League of Legends para colocar as runas.'); const o = { auth: a.auth }, R = a.base + '/lol-perks/v1', ver = () => pegar(R + '/pages', o);
      const pags = await ver(), nossa = pags.find((p) => p.isDeletable !== false && nosso(p.name)), atual = pags.find((p) => p.current);
      // Se ele mexeu nas runas no próprio cliente depois de mim, a escolha dele vale.
      if (auto && this.posta && (!nossa || !igual(nossa.selectedPerkIds, this.posta) || (atual && atual.id !== nossa.id))) { this.parou = true; t.noCliente = false; this.anotar('RUNAS', 'mudadas no cliente; parei de trocar'); return; }
      const corpo = { name: `${MARCA} ${this.nome(t.campeao)}${t.alvo ? ' x ' + this.nome(t.alvo) : ''}`, primaryStyleId: g.p, subStyleId: g.s, selectedPerkIds: quero, current: true }; let id;
      const criar = async () => (await mandar(R + '/pages', 'POST', corpo, o)).id;
      if (nossa) { id = nossa.id; try { await mandar(`${R}/pages/${id}`, 'PUT', { ...corpo, id }, o); } catch { await mandar(`${R}/pages/${id}`, 'DELETE', null, o); id = await criar(); } }
      else {
        const inv = await pegar(R + '/inventory', o).catch(() => ({})), cheias = inv.canAddCustomPage === false || pags.filter((p) => p.isDeletable !== false).length >= (inv.ownedPageCount || 99);
        if (cheias && trocar && atual && atual.isDeletable !== false) { id = atual.id; await mandar(`${R}/pages/${id}`, 'PUT', { ...corpo, id }, o); }
        else if (cheias) { t.cheio = { nome: atual && atual.isDeletable !== false ? atual.name : null }; this.anotar('RUNAS', 'sem página livre'); if (!auto) throw new Error('Você não tem página de runas livre no LoL.'); return; }
        else id = await criar();
      }
      await mandar(R + '/currentpage', 'PUT', id, o); const ficou = await pegar(R + '/currentpage', o); if (!igual(ficou.selectedPerkIds, quero)) throw new Error('O LoL não aceitou essas runas.');
      this.posta = quero; Object.assign(t, { noCliente: this.t.pagina === g, erro: null, cheio: null }); this.anotar('RUNAS', { campeao: t.campeao, pos: t.pos, contra: t.alvo, origem: t.origem, ids: quero, auto });
      const frase = t.alvo ? `Suas runas estão prontas para jogar contra ${this.nome(t.alvo)}.` : 'Suas runas estão prontas.'; if (auto && this.dito !== frase) { this.dito = frase; this.falar({ texto: frase, tipo: 'runas', mod: 'runas' }); }
    } catch (e) { t.erro = /HTTP|ECONN|tempo/.test(e.message) ? 'O cliente do LoL não respondeu. Tente de novo.' : e.message; this.espera = Date.now() + 4000; this.anotar('ERRO', 'runas ' + e.message); } finally { this.gravando = false; this.mudou(); }
  }
}
module.exports = { Runas, Pagina, lerRunas, chances, provaveis, minhaRota, ids, FRAG, POSICOES };
