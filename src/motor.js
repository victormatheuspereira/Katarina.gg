'use strict';
/* Motor de itens.
 * Para cada item possível, simula a compra e mede quanto o dano no time inimigo e a resistência ao dano deles mudam,
 * com os atributos reais da partida. Depois ajusta por campeão (itens centrais) e por situação (cura, escudo, CC...).
 * Os efeitos passivos são aproximações: servem para ordenar opções, não para prever dano exato. */
const S = require('./siglas'), { tipoDe } = require('./padrao');
const G = Object.fromEntries(Object.entries(S).map(([k, v]) => [v, k]));

// atk/def: quanto o papel liga para dano e resistência. auto: fatia do dano que vem de ataques básicos.
// usa: atributos aproveitados. ap/ad: dano extra das habilidades por ponto.
const ARQ = {
  magoBurst: { tipo: 'M', atk: 1, def: .18, auto: .05, rAP: 2.1, rAD: 0, usa: 'ap haste penMF penM mana ms' },
  magoDps: { tipo: 'M', atk: 1, def: .25, auto: .05, rAP: 1.9, rAD: 0, usa: 'ap haste penMF penM mana vida' },
  magoTanque: { tipo: 'M', atk: .75, def: .5, auto: .1, rAP: 1.6, rAD: 0, usa: 'ap haste penMF penM vida armadura rm mana roubo' },
  assassinoAP: { tipo: 'M', atk: 1, def: .18, auto: .12, rAP: 2, rAD: 0, usa: 'ap haste penMF penM ms as roubo' },
  apOnhit: { tipo: 'M', atk: 1, def: .22, auto: .4, rAP: 1.5, rAD: 0, usa: 'ap as haste penMF penM ms' },
  atiradorCrit: { tipo: 'F', atk: 1, def: .15, auto: .8, rAP: 0, rAD: 1.6, usa: 'ad as crit critDano penA letalidade roubo ms' },
  atiradorOnhit: { tipo: 'F', atk: 1, def: .2, auto: .9, rAP: 0, rAD: 1.2, usa: 'ad as penA roubo rm ms' },
  atiradorHab: { tipo: 'F', atk: 1, def: .15, auto: .5, rAP: 0, rAD: 2.2, usa: 'ad haste as crit critDano penA mana roubo' },
  letal: { tipo: 'F', atk: 1, def: .18, auto: .25, rAP: 0, rAD: 2.6, usa: 'ad haste letalidade penA crit ms mana' },
  lutador: { tipo: 'F', atk: .65, def: .55, auto: .4, rAP: 0, rAD: 2.2, usa: 'ad haste vida armadura rm as roubo penA tenacidade' },
  lutadorCrit: { tipo: 'F', atk: .9, def: .3, auto: .75, rAP: 0, rAD: 1.6, usa: 'ad as crit critDano roubo vida penA ms' },
  onhitLutador: { tipo: 'F', atk: .8, def: .45, auto: .8, rAP: 0, rAD: 1.2, usa: 'ad as roubo vida armadura rm tenacidade penA' },
  tanque: { tipo: 'M', atk: .12, def: 1, auto: .2, rAP: .5, rAD: .5, usa: 'vida armadura rm haste tenacidade ms mana' },
  supTanque: { tipo: 'M', atk: .05, def: 1, auto: .1, rAP: .5, rAD: 0, usa: 'vida armadura rm haste ms regenMana', sup: true },
  encantador: { tipo: 'M', atk: .15, def: .35, auto: .1, rAP: 1, rAD: 0, usa: 'ap haste curaEscudo regenMana vida ms mana', sup: true },
};
// Itens que fazem sentido em cada estilo; o número é um empurrão (+) ou freio (-) geral.
const POOL_TXT = {
  magoBurst: 'LUD MAL SHA RAB ZHO:.1 VOI:.1 CRY BAN:.05 HOR STO MOR LIC:-.25 COS HEX:-.2 BFT:-.1 LIA:-.15 ACT:-.2',
  magoDps: 'BFT LIA:.05 RYL SHA RAB ZHO:.1 VOI:.1 CRY BAN:.05 MOR COS HOR ARC ROA LUD MAL:-.1 BLC',
  magoTanque: 'LIA:.1 RYL RIF:.1 ZHO:.1 COS ROA BLC ABY MOR SFI:-.1 UNE:-.1 SPI:-.1 KAE:-.1 JAK THO:-.2 BAN VOI:-.1 RAB:-.2 HOL:-.1 FRO:-.2',
  assassinoAP: 'LIC SHA:.05 RAB ZHO:.12 VOI:.1 BAN:.05 STO MOR LUD:-.05 HGB MAL:-.1 CRY LIA:-.2 DUS',
  apOnhit: 'NAS RAB ZHO:.12 SHA VOI:.1 LIC:-.05 BAN MOR RIF LIA:-.1 GUI:-.2 CRY',
  atiradorCrit: 'IE:.35 COL YUN:-.1 RUN PD RFC NAV LDR:.12 LEM KRA SHB:.12 BTH:.12 GA MER HXO FIE:-.1 STR:-.1 ER:-.15 MAW:-.1',
  atiradorOnhit: 'BOT KRA GUI TER:.15 WIT:.1 RUN PD:-.15 IE:-.2 LDR:-.1 LEM GA MER BTH:-.1 JAK:-.2',
  atiradorHab: 'MUR TRI ER SER:.15 SHO IE LDR:.1 LEM COL BTH GA EDG:-.1 MAW MER NAV:-.1 RFC:-.1 CLE:-.1 ECL:-.1',
  letal: 'PRO YOU HUB VOL EDG:.12 SER:.2 AXI COL:-.05 BAS SPF:-.15 GA:.1 MAW:.05 LEM:-.1 UMB:-.25 ECL:-.1 CLE:-.1 MUR:-.3',
  lutador: 'TRI SUN ECL CLE:.1 STE:.2 SHO DDA:.15 MAW:.05 RAV TIT GA CHE SER:-.15 QUE OVE HXP:-.15 END:-.1 WIT:-.2 SPI:-.1 KAE:-.1 FON:-.15 THO:-.15 RAN:-.1 DMP:-.05 JAK:-.05 HUL FRO:-.2',
  lutadorCrit: 'BOT IE:.35 SHB:.15 PD LDR:.12 LEM RAV KRA:-.1 BTH DDA:.1 WIT GA MAW STE:-.1 QUE JAK:-.2 RAN:-.25',
  onhitLutador: 'BOT KRA WIT:.1 DDA:.12 TIT STE:.1 JAK TER GUI:-.05 SUN GA MAW QUE RAV:-.1 LEM:-.05 HXP:-.1 RAN:-.1 THO:-.1 SPI:-.1 KAE:-.1 BTH:-.1',
  tanque: 'HRT SFI:.05 UNE JAK THO KAE SPI RAN FRO DMP FON HOL ICE WAR:-.15 WIN:-.15 PRT:-.1 STE:-.3 TIT:-.2 ABY:-.2 LOC:-.35 ZEK:-.35',
  supTanque: 'LOC:.3 KNI:.2 ZEK:.2 RED THO:-.1 KAE:-.1 FRO:.05 MIK DMP:-.1 RAN:-.05 SPI:-.25 JAK:-.05 FON:-.2 BPI UNE:-.15 SHU ICE:-.1 SFI:-.2 PRT:-.1',
  encantador: 'MOO:.3 ARD:.3 RED:.3 HEL:.25 SOF:.25 DAW:.25 MIK:.2 IMP:.2 SHU:.15 LOC:.2 KNI:-.1 MOR:.1 ZHO ARC:.1 LIC:-.1 BAN',
};
const POOL = Object.fromEntries(Object.entries(POOL_TXT).map(([a, t]) => [a, Object.fromEntries(t.split(' ').map((x) => { const [k, v] = x.split(':'); if (!S[k]) throw new Error('sigla ' + k); return [S[k], Number(v || 0)]; }))]));
const SUP = new Set([S.LOC, S.KNI, S.ZEK, S.RED, S.MIK, S.MOO, S.HEL, S.ARD, S.SOF, S.DAW, S.IMP, S.SHU, S.BPI, 2526]);
// valor em ouro por ponto, para medir quanto do item o campeão aproveita
const OURO = { ad: 35, ap: 20, as: 25, crit: 40, critDano: 20, vida: 2.67, armadura: 20, rm: 20, haste: 50, letalidade: 30, penA: 45, penMF: 46, penM: 45, mana: 1, roubo: 55, ms: 40, tenacidade: 20, curaEscudo: 60, regenMana: 3 };

// Passivas aproximadas. amp: dano geral; vidaAlvo: % da vida máxima do alvo por rotação; onF/onM: dano ao contato.
const FX = {
  RAB: { apMul: .3 }, LUD: { amp: .05 }, BFT: { amp: .07 }, MAL: { amp: .07 }, SHA: { amp: .08 }, STO: { amp: .06 }, HOR: { amp: .08 }, ACT: { amp: .08 },
  LIA: { amp: .04, vidaAlvo: .04 }, RYL: { amp: .03, ehp: .03 }, ROA: { ehp: .06, apFixo: 30 }, ARC: { apFixo: 30, ehp: .05 }, RIF: { amp: .07 }, COS: { amp: .03 },
  LIC: { sheenAP: .4 }, DUS: { sheenAP: .3, ehp: .03 }, NAS: { onM: 15, onMAP: .15 }, BLC: { rasgaM: .22 }, ABY: { rasgaM: .1, ehp: .02 },
  ZHO: { ehp: .06 }, BAN: { ehp: .06 }, HEX: { amp: .04 }, HGB: { amp: .03, ehp: .04 },
  LDR: { gigante: .15 }, HXO: { amp: .06 }, COL: { amp: .05 }, KRA: { onF: 40 }, BOT: { vidaAtual: .06 }, GUI: { onM: 30, amp: .05, asFixo: 25 },
  TER: { onM: 30, penAF: .2, ehp: .05 }, WIT: { onM: 40 }, RUN: { amp: .06 }, STK: { onM: 18 }, STR: { onM: 20 }, RFC: { onM: 15, ehp: .02 }, YUN: { critFixo: 25, asFixo: 8 },
  FIE: { amp: .05 }, NAV: { haste: 15 }, ER: { sheenAD: .8 }, TRI: { sheenAD: 1.6 }, ICE: { sheenAD: 1.2, ehp: .04 }, SHB: { ehp: .08 }, BTH: { ehp: .06 }, GA: { ehp: .22 },
  MUR: { adFixo: 25, amp: .06 }, SER: { amp: .02 }, CLE: { rasgaA: .24 }, SUN: { amp: .05, ehp: .08 }, ECL: { vidaAlvo: .05, ehp: .05 }, SHO: { amp: .1, haste: 15 },
  STE: { adFixo: 30, ehp: .12 }, QUE: { amp: .04 }, DDA: { ehp: .14 }, RAV: { amp: .06 }, TIT: { onF: 25, amp: .03 }, HUL: { onF: 20 }, MAW: {}, OVE: { adFixo: 20 }, END: { haste: 20 }, CHE: {},
  YOU: { amp: .02 }, HUB: { adFixo: 15 }, PRO: { amp: .08 }, VOL: { amp: .07 }, EDG: { ehp: .06 }, AXI: { amp: .03 }, BAS: { amp: .05 }, UMB: {}, SPF: {},
  SFI: { ehp: .05 }, HRT: { ehp: .05 }, JAK: { ehp: .07 }, UNE: { ehp: .06 }, KAE: { escudoM: .2 }, THO: {}, RAN: {}, FRO: {}, DMP: {}, SPI: { ehp: .05 }, FON: { escudoM: .1 }, WAR: { ehp: .03 }, WIN: { ehp: .06 }, PRT: { ehp: .06 },
};
const CURA = { Aatrox: 1, Briar: 1, DrMundo: 1, Fiddlesticks: .7, Soraka: 1.2, Sona: .7, Nami: .6, Yuumi: .8, Vladimir: 1, Swain: .9, Sylas: .8, Warwick: .9, Olaf: .7, Samira: .5, Trundle: .5, Zac: .7, Illaoi: .7, Fiora: .5, Taric: .6, Milio: .6, Seraphine: .5, Senna: .5, Kayn: .5, Viego: .4, Gwen: .4, Belveth: .4, Maokai: .4, Nilah: .4, Darius: .5, Nasus: .4, Irelia: .4, Renekton: .4, MasterYi: .4, Volibear: .4, Udyr: .4 };
const ESCUDO = { Karma: 1, Lulu: 1, Janna: 1, Seraphine: .8, Milio: .8, Ivern: .8, Sett: .7, Mordekaiser: .5, Orianna: .5, Lux: .5, Shen: .5, TahmKench: .7, Riven: .4, Udyr: .4, Yasuo: .3, Yone: .3, Diana: .4, Rumble: .3, Renata: .4, Skarner: .4, Nautilus: .4 };
const ITEM_CURA = new Set([S.BTH, S.RAV, S.BOT, S.SPI, S.RED, S.MOO, S.HGB, S.WAR, S.SUN]);
const ITEM_ESCUDO = new Set([S.STE, S.SHB, S.MAW, S.LOC].filter(Boolean));
const ANTICURA = { F: S.LEM, M: S.MOR, T: S.THO };
const TEM_ANTICURA = new Set([S.LEM, S.MOR, S.THO, S.CHE, 3916, 3123, 3076]);

const cresce = (b, n, lvl) => b + n * (lvl - 1) * (.7025 + .0175 * (lvl - 1));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const BASE_DIF = (t) => -4 + 2.55 * (soma(t.jogadores, (x) => x.nivel) / (t.jogadores.length || 1)); // armadura - RM típico no nível
const soma = (a, f) => a.reduce((s, x) => s + f(x), 0);
const TRANSFORMA = { 3040: 3003, 3042: 3004, 3121: 3119, 2421: 2420 };

class Motor {
  constructor(cat, builds = null) { this.cat = cat; this.builds = builds; this.porNome = {}; for (const c of Object.values(cat.campeoes)) this.porNome[c.nome.toLowerCase()] = c; }
  item(id) { return this.cat.itens[TRANSFORMA[id] || id]; }
  campeao(x) { return this.cat.campeoes[x] || Object.values(this.cat.campeoes).find((c) => c.id.toLowerCase() === String(x).toLowerCase()) || this.porNome[String(x).toLowerCase()] || null; }
  statsDe(ids) { const s = {}; for (const id of ids) { const i = this.item(id); if (i) for (const [k, v] of Object.entries(i.stats)) s[k] = (s[k] || 0) + v; } return s; }

  /* Rotas do campeão (AP, AD, tanque...). A build real do patch (OP.GG) define qual é a principal e quais itens vêm primeiro;
   * a tabela local só cobre as rotas alternativas. */
  rotasDe(c, posicao) {
    const b = this.builds && this.builds.de(c.id, posicao); if (!b || !b.core) return c.rotas.map((r) => ({ ...r, base: {} }));
    const base = {}, poe = (l, f) => (l || []).forEach((x) => x.ids.forEach((id) => { const n = TRANSFORMA[id] || id, i = this.item(n); if (i && i.final) base[n] = Math.max(base[n] || 0, f * Math.min(1, x.taxa * 1.6) + Math.max(-.1, Math.min(.2, (x.vit - .56) * 1.5))); }));
    poe(b.quarto, .5); poe(b.quinto, .55); poe(b.sexto, .55);
    // Quem joga de AP e de AD tem duas listas: item de um jeito nunca entra na conta do outro.
    const pd = this.builds.padrao && this.builds.padrao(c.id, b.pos), misto = !!(pd && pd.itens.AP && pd.itens.AD), estilo = misto ? tipoDe(this.item(b.core.ids[0])) : null;
    const votar = (o, l) => { for (const [id, x] of Object.entries(l || {})) if (this.item(id)) o[id] = Math.max(o[id] === undefined ? -9 : o[id], .55 * Math.min(1, x.t * 1.6) + Math.max(-.1, Math.min(.15, x.v * 1.5))); return o; };
    if (estilo) for (const id of Object.keys(base)) { const t = tipoDe(this.item(id)); if (t && t !== estilo) delete base[id]; }
    if (pd) votar(base, pd.itens[estilo] || pd.itens.G);
    const core = b.core.ids.map((x) => TRANSFORMA[x] || x).filter((x) => this.item(x) && this.item(x).final);
    const encaixe = (r) => { const pool = POOL[r.arq], a = ARQ[r.arq]; return soma(core, (id) => (pool[id] !== undefined ? 1 : -1) + this.aproveita(this.item(id), a) + (r.core.includes(id) ? .5 : 0)) + soma(Object.keys(base), (id) => (pool[id] !== undefined ? .15 : -.1)); };
    const l = c.rotas.map((r) => ({ r, e: encaixe(r) })).sort((x, y) => y.e - x.e); let principal = l[0].r;
    // a build do patch pode ser de um tipo que a tabela não previa (ex.: campeão que virou AD)
    if (l[0].e < core.length * .9) { const [arq] = Object.keys(POOL).map((arq) => [arq, encaixe({ arq, core: [] })]).sort((x, y) => y[1] - x[1])[0]; principal = { nome: ARQ[arq].atk < .2 ? (ARQ[arq].sup ? 'SUPORTE' : 'TANQUE') : ARQ[arq].tipo === 'M' ? 'AP' : 'AD', arq }; }
    const outro = estilo && { AP: 'AD', AD: 'AP' }[estilo], cd = outro && pd.cores[outro];
    return [{ ...principal, core, base, build: b, estilo }, ...c.rotas.filter((r) => r.nome !== principal.nome).map((r) => {
      if (!cd || cd.jogos < 60 || ARQ[r.arq].atk < .5 || (ARQ[r.arq].tipo === 'M' ? 'AP' : 'AD') !== outro) return { ...r, base: {} };
      const ini = b.inicio && !b.inicio.ids.some((x) => { const t = tipoDe(this.item(x)); return t && t !== outro; }) ? b.inicio : null;
      return { ...r, core: cd.ids.map((x) => TRANSFORMA[x] || x), base: votar({}, pd.itens[outro]), estilo: outro, build: { pos: b.pos, core: { ids: cd.ids, jogos: cd.jogos, vit: cd.ganhas / cd.jogos }, bota: null, inicio: ini, runas: null } };
    })];
  }

  // Retrato de um jogador: resistências estimadas, tipo de dano e peso da ameaça.
  retrato(j) {
    const c = this.campeao(j.campeao); if (!c) return null;
    const nivel = clamp(j.nivel || 1, 1, 20), s = this.statsDe(j.itens || []);
    const valor = soma(j.itens || [], (id) => (this.item(id) || { preco: 0 }).preco);
    let mag = c.dano === 'Magic' ? .88 : c.dano === 'Mixed' ? .5 : .1;
    if (c.id === 'Kaisa' || c.id === 'Corki') mag = .35; if (c.id === 'Shyvana') mag = .6;
    const ouroAP = (s.ap || 0) * 20, ouroAD = (s.ad || 0) * 35 + (s.letalidade || 0) * 30 + (s.crit || 0) * 40;
    if (ouroAP + ouroAD > 1500 && c.rotas.length > 1) mag = .4 * mag + .6 * ouroAP / (ouroAP + ouroAD);
    const papelDano = c.papeis[0] === 'tank' || c.papeis[0] === 'support' ? .55 : 1;
    const peso = papelDano * (1 + valor / 5000) * clamp(1 + ((j.kills || 0) - (j.mortes || 0)) * .08 + (j.assist || 0) * .02, .6, 2.4);
    return {
      ...j, c, nivel, valor, mag, peso, crit: s.crit || 0,
      vida: cresce(c.base.vida, c.base.vidaN, nivel) + (s.vida || 0), vidaBonus: s.vida || 0,
      arm: cresce(c.base.arm, c.base.armN, nivel) + (s.armadura || 0), rm: cresce(c.base.rm, c.base.rmN, nivel) + (s.rm || 0), armItens: s.armadura || 0, rmItens: s.rm || 0,
    };
  }

  // O que o time inimigo tem, em números e em português.
  analisarTime(jogadores) {
    const t = jogadores.map((j) => this.retrato(j)).filter(Boolean); const p = soma(t, (x) => x.peso) || 1;
    const media = (k) => soma(t, (x) => x[k]) / (t.length || 1);
    const maior = [...t].sort((a, b) => b.peso - a.peso)[0] || null;
    const cura = soma(t, (x) => (CURA[x.c.id] || 0) + ((x.itens || []).some((i) => ITEM_CURA.has(i)) ? .35 : 0));
    // Tanque é quem COMPROU resistência, não só quem nasceu tanque: Renekton de Coração de Aço conta, Malphite todo AP não.
    const duros = t.map((r) => { const it = this.statsDe(r.itens || []), d = (it.vida || 0) + 9 * ((it.armadura || 0) + (it.rm || 0)), atq = 9 * (it.ad || 0) + 5 * (it.ap || 0) + 12 * (it.crit || 0) + 12 * (it.letalidade || 0); return { r, d, nato: r.c.papeis[0] === 'tank' || r.c.resist >= 3, atq }; })
      .filter((x) => (x.nato && x.atq < 700 + x.d) || (x.d >= 700 && x.d > x.atq * 1.3)).sort((a, b) => b.d - a.d);
    return {
      jogadores: t, magico: soma(t, (x) => x.mag * x.peso) / p, arm: media('arm'), rm: media('rm'), vida: media('vida'), vidaBonus: media('vidaBonus'),
      cura, curandeiros: t.filter((x) => (CURA[x.c.id] || 0) >= .6).map((x) => x.c.nome), escudo: soma(t, (x) => (ESCUDO[x.c.id] || 0) + ((x.itens || []).some((i) => ITEM_ESCUDO.has(i)) ? .35 : 0)), anticura: t.filter((x) => (x.itens || []).some((i) => TEM_ANTICURA.has(i))).map((x) => x.c.nome), escudeiros: t.filter((x) => (ESCUDO[x.c.id] || 0) >= .5).map((x) => x.c.nome),
      cc: soma(t, (x) => (x.c.cc >= 3 ? 1 : x.c.cc === 2 ? .35 : 0)), controladores: t.filter((x) => x.c.cc >= 3).map((x) => x.c.nome),
      tanques: duros.map((x) => x.r.c.nome), duros: duros.map((x) => ({ nome: x.r.c.nome, comprou: x.d >= 700, arm: x.r.arm, rm: x.r.rm, vida: x.r.vidaBonus })), dureza: soma(duros, (x) => clamp(x.d / 1300, .3, 1.5)),
      assassinos: t.filter((x) => x.c.papeis.includes('assassin') && x.c.papeis[0] !== 'marksman').map((x) => ({ nome: x.c.nome, mag: x.mag, peso: x.peso })),
      crit: soma(t, (x) => (x.crit >= 40 ? x.peso : 0)) / p, maior,
    };
  }

  // Atributos atuais. Em partida vêm da API do jogo; sem ela, são estimados pelo nível e itens.
  meus(eu) {
    const c = eu.c || this.campeao(eu.campeao), n = clamp(eu.nivel || 1, 1, 20), s = this.statsDe(eu.itens), r = eu.stats;
    if (r) return { ...r, adBase: cresce(c.base.ad, 3, n) };
    return { ad: cresce(c.base.ad, 3, n) + (s.ad || 0), adBase: cresce(c.base.ad, 3, n), ap: (s.ap || 0), as: c.base.as * (1 + .02 * n + (s.as || 0) / 100), crit: s.crit || 0, haste: s.haste || 0, letalidade: s.letalidade || 0, penA: s.penA || 0, penMF: s.penMF || 0, penM: s.penM || 0,
      vida: cresce(c.base.vida, c.base.vidaN, n) + (s.vida || 0), armadura: cresce(c.base.arm, c.base.armN, n) + (s.armadura || 0), rm: cresce(c.base.rm, c.base.rmN, n) + (s.rm || 0) };
  }

  dano(st, fx, a, alvos, nivel) {
    let ap = (st.ap + (fx.apFixo || 0)) * (1 + (fx.apMul || 0)); const ad = st.ad + (fx.adFixo || 0), adB = Math.max(0, ad - st.adBase);
    const crit = clamp(st.crit + (fx.critFixo || 0), 0, 100) / 100, as = Math.min(st.as * (1 + (fx.asFixo || 0) / 100), 3), haste = st.haste + (fx.haste || 0);
    const danoCrit = 1 + crit * (.75 + (st.critDano || 0) / 100);
    let total = 0, p = 0;
    for (const e of alvos) {
      const arm = e.arm * (1 - (fx.rasgaA || 0)) * (1 - clamp((st.penA + (fx.penAF || 0) * 100) / 100, 0, .6)) - st.letalidade;
      const rm = e.rm * (1 - (fx.rasgaM || 0)) * (1 - clamp(st.penM / 100, 0, .6)) - st.penMF;
      const mF = 100 / (100 + Math.max(0, arm)), mM = 100 / (100 + Math.max(0, rm));
      const seg = 5; // janela de luta em segundos
      const golpes = as * seg * a.auto;
      const autoF = golpes * (ad * danoCrit + (fx.onF || 0) + (fx.vidaAtual || 0) * e.vida * .6);
      const autoM = golpes * ((fx.onM || 0) + (fx.onMAP || 0) * ap);
      const hab = (60 + 14 * nivel + a.rAP * ap + a.rAD * adB) * (1 + haste / 130);
      const sheen = (fx.sheenAD || 0) * st.adBase * 2 + (fx.sheenAP || 0) * ap * 1.5 + (fx.sheenAP ? st.adBase : 0);
      const pct = (fx.vidaAlvo || 0) * e.vida;
      const f = (a.tipo === 'F' ? hab + pct : 0) + autoF + (fx.sheenAD ? sheen : 0), m = (a.tipo === 'M' ? hab + pct : 0) + autoM + (fx.sheenAP ? sheen : 0);
      const gig = (fx.gigante || 0) * clamp(e.vidaBonus / 1500, 0, 1);
      total += e.peso * (f * mF + m * mM) * (1 + (fx.amp || 0) + gig) / e.vida; p += e.peso;
    }
    return total / (p || 1);
  }
  resist(st, fx, time) {
    const red = (r) => 1 + Math.max(0, r) / 100;
    const m = time.magico; const reduz = (1 - m) / red(st.armadura) + m * (1 - (fx.escudoM || 0)) / red(st.rm);
    return st.vida / reduz * (1 + (fx.ehp || 0));
  }
  somaFx(ids) { const f = {}; for (const id of ids) for (const [k, v] of Object.entries(FX[G[TRANSFORMA[id] || id]] || {})) f[k] = (f[k] || 0) + v; return f; }
  comItem(st, i) { const n = { ...st }; const s = i.stats; for (const k of ['ad', 'ap', 'crit', 'critDano', 'haste', 'letalidade', 'penMF', 'vida', 'armadura', 'rm', 'mana']) n[k] = (n[k] || 0) + (s[k] || 0);
    n.as = st.as + .65 * (s.as || 0) / 100; for (const k of ['penA', 'penM']) if (s[k]) n[k] = 100 - (100 - (st[k] || 0)) * (1 - s[k] / 100); return n; }

  aproveita(i, a) { const usa = a.usa.split(' '); let u = 0, t = 0; for (const [k, v] of Object.entries(i.stats)) { const g = (OURO[k] || 0) * v; t += g; if (usa.includes(k)) u += g; } return t ? u / t : .5; }

  // Motivos ligados a esta partida. Cada um muda a nota e vira explicação falada.
  situacao(i, eu, a, time) {
    const m = [], id = i.id, meusItens = eu.itens.map((x) => TRANSFORMA[x] || x), min = eu.minuto || 0;
    const p = (peso, texto) => m.push({ peso, texto });
    const nomes = (l) => l.slice(0, 2).join(' e ');
    if (Object.values(ANTICURA).concat(S.CHE).includes(id) && !meusItens.some((x) => TEM_ANTICURA.has(x) && x > 4000 || [S.LEM, S.MOR, S.THO, S.CHE].includes(x)) && time.cura >= .9 && min >= 8)
      p(clamp(.55 * time.cura, .35, 1.9), time.curandeiros.length ? `corta a cura de ${nomes(time.curandeiros)}` : 'corta a cura do time deles');
    if (id === S.SPF && time.escudo >= 1.2) p(.5, time.escudeiros.length ? `quebra os escudos de ${nomes(time.escudeiros)}` : 'quebra os escudos dos itens deles');
    if (a.tipo === 'F' && [S.LDR, S.LEM, S.SER, S.TER, S.CLE].includes(id) && time.arm >= 85) p(clamp((time.arm - 70) / 80, .1, .6), `fura a armadura deles, que já está em ${Math.round(time.arm)} em média`);
    if (a.tipo === 'M' && [S.VOI, S.CRY, S.BLC].includes(id) && time.rm >= 60) p(clamp((time.rm - 50) / 60, .1, .7), `fura a resistência mágica deles, que já está em ${Math.round(time.rm)} em média`);
    if (a.atk > .5 && (id === S.LIA || id === S.TER || id === S.KRA || id === S.BOT || id === S.LDR) && time.vidaBonus >= 700) p(time.tanques.length >= 2 ? .9 : .35, time.tanques.length ? `derrete a vida de ${nomes(time.tanques)}` : 'derrete quem empilhou vida');
    // Um único tanque bem montado já pesa: quem bate nele a partida toda é você.
    const duro = time.duros.find((x) => x.comprou);
    if (a.atk > .5 && duro && time.tanques.length < 2) {
      const res = a.tipo === 'M' ? duro.rm : duro.arm, alto = a.tipo === 'M' ? 85 : 150;
      if ((a.tipo === 'M' ? [S.VOI, S.CRY, S.BLC] : [S.LDR, S.LEM, S.SER, S.CLE, S.TER]).includes(id) && res >= alto) p(clamp(.55 + (res - alto) / 90, .55, 1.3), `fura ${duro.nome}, que foi de tanque e já tem ${Math.round(res)} de ${a.tipo === 'M' ? 'resistência mágica' : 'armadura'}`);
      if ([S.LIA, S.BOT, S.KRA].includes(id) && duro.vida >= 800) p(clamp(duro.vida / 2200, .35, .8), `derrete a vida de ${duro.nome}, que foi de tanque`);
    }
    const assF = time.assassinos.filter((x) => x.mag < .5), assM = time.assassinos.filter((x) => x.mag >= .5), maiorF = time.maior && time.maior.mag < .5 && time.maior.peso > 1.9, maiorM = time.maior && time.maior.mag >= .5 && time.maior.peso > 1.9;
    if ([S.ZHO, S.GA, S.DDA].includes(id) && time.magico < .62 && (assF.length || maiorF) && min >= 10) p((maiorF ? .75 : .45) + (a.def < .3 ? .35 : 0), `te segura contra ${maiorF ? time.maior.c.nome : nomes(assF.map((x) => x.nome))}`);
    if ([S.BAN, S.MAW, S.KAE, S.WIT, S.FON, S.HOL, S.SPI].includes(id) && time.magico > .42 && (assM.length || maiorM || time.magico > .6)) p((maiorM ? .6 : time.magico > .6 ? .5 : .25) + (a.def < .3 && assM.length ? .25 : 0), maiorM ? `protege do dano mágico de ${time.maior.c.nome}` : 'protege do dano mágico deles');
    if ([S.THO, S.FRO, S.RAN, S.ICE, S.DMP].includes(id) && time.magico < .4) p(.12, 'o dano deles é quase todo físico');
    if (id === S.RAN && time.crit > .15) p(.35, 'reduz o acerto crítico deles');
    if (a.atk > .5 && time.tanques.length >= 2 && [S.VOI, S.CRY, S.LDR, S.LEM, S.SER, S.CLE, S.TER, S.BLC].includes(id)) p(clamp(.4 + .3 * time.dureza, .55, 1.4), `fura a resistência dos tanques, ${nomes(time.tanques)}`);
    if (a.atk > .5 && [S.LIA, S.BOT, S.RYL].includes(id) && time.tanques.length >= 2 && time.vidaBonus < 700) p(.8, `rende contra a linha de frente de ${nomes(time.tanques)}`);
    if ([S.EDG, S.BAN].includes(id) && time.controladores.length >= 2) p(.12, `bloqueia a iniciação de ${nomes(time.controladores)}`);
    if (id === S.MER && time.cc >= 2.6 && min >= 18) p(.45, `te solta do controle de ${nomes(time.controladores)}`);
    if (id === S.MIK && time.cc >= 2.3) p(.35, `solta o aliado do controle de ${nomes(time.controladores)}`);
    return m;
  }

  // Rival direto: na mesma rota ou o que a seleção de campeões apontou.
  rivalDireto(eu, inimigos) { const j = eu.posicao && inimigos.find((x) => x.posicao === eu.posicao), c = j ? this.campeao(j.campeao) : eu.rival && inimigos.some((x) => (this.campeao(x.campeao) || {}).id === eu.rival) ? this.campeao(eu.rival) : null; return c && this.builds && this.builds.deRival ? this.builds.deRival(eu.c.id, eu.posicao, c.id) : null; }

  permitido(i, eu, a, arq) {
    if (!i.final || (POOL[arq][i.id] === undefined && !eu.core.includes(i.id) && eu.base[i.id] === undefined)) return false; const meus = eu.itens.map((x) => this.item(x)).filter(Boolean), ids = new Set(meus.map((x) => x.id));
    if (ids.has(i.id)) return false; // nunca repetir item já fechado
    const consome = this.pecasUsadas(i, eu.itens);
    for (const g of i.grupos) if (meus.some((x) => x.grupos.includes(g) && !consome.has(x.id))) return false;
    if (i.stats.mana >= 300 && !eu.c.mana && !eu.core.includes(i.id)) return false;
    if ([S.MUR, S.ARC, S.WIN, S.ROA].includes(i.id) && (eu.minuto || 0) > 18 && !ids.has(3070) && !consome.size) return false;
    if ([S.RUN, S.RFC, S.HXO].includes(i.id) && eu.c.alcance === 'perto') return false;
    if (i.id === S.HUL && !eu.core.includes(S.HUL)) return false;
    return true;
  }

  pecasUsadas(i, ids) { // ids (de catálogo) do inventário que entram na receita
    const inv = ids.map((x) => TRANSFORMA[x] || x), usa = new Set();
    const anda = (n) => { for (const d of n.de) { const k = inv.indexOf(d); if (k >= 0) { inv.splice(k, 1); usa.add(d); } else if (this.item(d)) anda(this.item(d)); } }; anda(i); return usa;
  }

  // Quanto falta e o que dá para comprar agora, descontando as peças que já estão no inventário.
  compra(i, ids, ouro) {
    const inv = ids.map((x) => TRANSFORMA[x] || x);
    const custo = (n) => { const k = inv.indexOf(n.id); if (k >= 0) { inv.splice(k, 1); return { item: n, falta: 0, filhos: [] }; } const filhos = n.de.map((d) => this.item(d)).filter(Boolean).map(custo); return { item: n, falta: n.montagem + soma(filhos, (f) => f.falta), filhos }; };
    const filhos = i.de.map((d) => this.item(d)).filter(Boolean).map(custo), falta = i.montagem + soma(filhos, (f) => f.falta);
    const pecas = filhos.map((f) => ({ id: f.item.id, nome: f.item.nome, falta: f.falta, tem: f.falta === 0, cabe: f.falta > 0 && f.falta <= ouro }));
    let agora = []; let resto = ouro;
    if (falta <= ouro) agora = [{ id: i.id, nome: i.nome, preco: falta }];
    else { const tenta = (l) => { for (const f of [...l].sort((a, b) => b.falta - a.falta)) { if (!f.falta) continue; if (f.falta <= resto) { agora.push({ id: f.item.id, nome: f.item.nome, preco: f.falta }); resto -= f.falta; } else tenta(f.filhos); } }; tenta(filhos); }
    // Mochila: 6 espaços (a sentinela fica à parte). Só indica peça que cabe; se não cabe nada, diz o que vender.
    const ocupa = (l) => l.filter((x) => { const n = this.item(x); return !n || !n.amuleto; }).length; let mochila = [...ids], vender = null; const cabem = [];
    const acha = (id) => (id === i.id ? i : this.item(id));
    for (const x of agora) { const usa = this.pecasUsadas(acha(x.id), mochila), dep = mochila.filter((y) => !usa.has(TRANSFORMA[y] || y)); if (ocupa(dep) < 6) { mochila = [...dep, x.id]; cabem.push(x); } else if (!vender) vender = this.paraVender(ids, i); }
    if (!cabem.length && vender) return { falta, pecas, agora: [], fecha: falta <= ouro, vender };
    // verde só no que dá para levar junto nesta volta
    const leva = cabem.map((x) => x.id); for (const q of pecas) { const k = leva.indexOf(q.id); q.cabe = !q.tem && (falta <= ouro || k >= 0); if (k >= 0) leva.splice(k, 1); }
    return { falta, pecas, agora: cabem, fecha: falta <= ouro };
  }

  // O que sai da mochila cheia: item inicial, depois consumível, depois a peça solta mais barata fora da receita.
  paraVender(ids, alvo) {
    const receita = new Set(), anda = (n) => n.de.forEach((d) => { if (!receita.has(d) && this.item(d)) { receita.add(d); anda(this.item(d)); } }); anda(alvo);
    const l = ids.map((x) => this.item(x)).filter((n) => n && !n.amuleto && !n.final && !n.bota && !receita.has(n.id)), nota = (n) => (/Doran|Garrabrasa/.test(n.nome) ? 0 : n.consumivel ? 1000 : 2000 + n.preco);
    const e = l.sort((x, y) => nota(x) - nota(y))[0]; return e ? { id: e.id, nome: e.nome, volta: Math.round(e.preco * .4) } : null;
  }

  avaliar(eu, time, rota) {
    const a = ARQ[rota.arq], st = this.meus(eu), fx0 = this.somaFx(eu.itens), nivel = eu.nivel || 1;
    const d0 = this.dano(st, fx0, a, time.jogadores, nivel), r0 = this.resist(st, fx0, time), eu2 = { ...eu, core: rota.core, base: rota.base || {} };
    const riv = eu.contra && (eu.contra.itens[rota.estilo] || eu.contra.itens.G), rn = riv && (this.campeao(eu.contra.alvo) || {}).nome, padrao = Object.keys(eu2.base).length >= 7;
    const prontos = eu.itens.filter((x) => (this.item(x) || {}).final).length, res = [];
    for (const i of Object.values(this.cat.itens)) {
      if (!this.permitido(i, eu2, a, rota.arq)) continue;
      const apr = this.aproveita(i, a);
      const n = this.comItem(st, i), fx = this.somaFx([...eu.itens, i.id]);
      const dDano = this.dano(n, fx, a, time.jogadores, nivel) / d0 - 1, dRes = this.resist(n, fx, time) / r0 - 1;
      const eficiencia = 3000 / Math.max(i.preco, 2200); let nota = 100 * (a.atk * dDano + a.def * dRes) * eficiencia * (.45 + .55 * apr);
      const k = rota.core.indexOf(i.id); const real = !!rota.build, votos = eu2.base[i.id]; let bonus = real ? (votos !== undefined ? votos : -.3) + (POOL[rota.arq][i.id] || 0) * .4 : POOL[rota.arq][i.id] || 0;
      if (k >= 0) bonus += (real ? [1.5, 1.1, .8] : [.75, .55, .4])[k] * (prontos >= 2 ? .45 : 1); if (!real && eu.c.riot.includes(i.id)) bonus += .12;
      if (a.sup && !prontos && !SUP.has(i.id)) bonus -= .4;
      if (Object.values(ANTICURA).includes(i.id) && !prontos) bonus -= .55;
      if (a.sup) nota = 12 + nota * .35; // valor de suporte quase não aparece em dano ou vida própria
      if (i.stats.penA >= 30 || i.stats.penM >= 30) bonus += prontos >= 2 ? .3 : -.35;
      if (i.id === S.RAB) bonus += prontos >= 2 ? .1 : -.25; if ((i.id === S.GA || i.id === S.BAN) && prontos < 2) bonus -= .3;
      if (i.stats.roubo && time.anticura.length && !eu.itens.includes(i.id)) bonus -= Math.min(.3, .12 * time.anticura.length); // eles já cortam a sua cura
      const sit = this.situacao(i, eu2, a, time); if (real && votos === undefined && sit.length) bonus += .3; bonus += soma(sit, (x) => x.peso) * (a.atk < .2 ? 1.3 : 1);
      // Contra o rival da rota: vale o que mais vence neste confronto, com o peso do tamanho da amostra.
      const cr = riv && riv[i.id]; if (cr && cr.n >= 40) { const g = clamp(cr.v * 4, -.25, .3) + (votos === undefined ? 0 : clamp((cr.t - .25) * .3, 0, .15)); bonus += g; if (cr.v >= .02 && cr.t >= .08) sit.push({ peso: .1, texto: `vence mais contra ${rn} nas partidas do OP.GG` }); }
      // Fora do padrão do campeão, só entra com um motivo forte desta partida.
      if (real && padrao && k < 0 && !(votos > 0)) { const f = Math.max(0, ...sit.map((x) => x.peso)); if (f < .3) bonus -= .45; }
      nota = (Math.max(nota, 4) + (k >= 0 && real ? 6 : 0)) * Math.max(.1, 1 + bonus);
      res.push({ id: i.id, nome: i.nome, preco: i.preco, nota, dDano, dRes, central: k >= 0, motivos: sit.sort((x, y) => y.peso - x.peso).map((x) => x.texto) });
    }
    return res.sort((x, y) => y.nota - x.nota);
  }

  // Peça barata de anticura para quando ainda não é hora do item inteiro.
  pecaAnticura(eu, time, rota) {
    const a = ARQ[rota.arq], min = eu.minuto || 0; if (time.cura < 1.3 || min < 6 || eu.itens.some((x) => TEM_ANTICURA.has(x))) return null;
    const i = this.item(a.atk < .2 && !a.sup ? 3076 : a.tipo === 'M' ? 3916 : 3123); if (!i) return null;
    return { id: i.id, nome: i.nome, preco: i.preco, motivo: time.curandeiros.length ? `corta a cura de ${time.curandeiros.slice(0, 2).join(' e ')}` : 'corta a cura do time deles' };
  }

  botas(eu, time, rota) {
    const a = ARQ[rota.arq]; if (eu.itens.some((x) => { const i = this.item(x); return i && i.bota && i.id !== S.BOTA; })) return null; if (eu.c.id === 'Cassiopeia') return null;
    const pes = {};
    pes[S.FEITICEIRO] = a.tipo === 'M' && a.atk > .6 ? 1.1 : 0; pes[S.BERSERKER] = a.auto >= .7 || rota.arq === 'apOnhit' ? 1.15 : 0; pes[S.LUCIDEZ] = ['letal', 'atiradorHab', 'encantador', 'supTanque'].includes(rota.arq) ? 1 : .55;
    const perto = eu.c.alcance !== 'perto' ? 0 : ['letal', 'assassinoAP'].includes(rota.arq) ? .08 : .35;
    pes[S.GALVANIZADAS] = .35 + perto + (1 - time.magico) * .55 - (time.magico > .55 ? .4 : 0); pes[S.MERCURIO] = .15 + perto + time.magico * .55 + time.cc * .13;
    const bb = rota.build && rota.build.bota && rota.build.bota.ids[0]; if (bb && pes[bb] !== undefined) pes[bb] += .3; else if (bb && this.item(bb)) pes[bb] = .95;
    const [id] = Object.entries(pes).sort((x, y) => y[1] - x[1])[0]; const i = this.item(id);
    const motivo = { [S.GALVANIZADAS]: 'a maior parte do dano deles é físico', [S.MERCURIO]: time.cc >= 2 ? 'eles têm muito controle de grupo' : 'eles têm bastante dano mágico', [S.FEITICEIRO]: 'a penetração mágica rende cedo', [S.BERSERKER]: 'você precisa de velocidade de ataque', [S.LUCIDEZ]: 'você usa muita habilidade' }[id] || 'é a bota que mais rende no seu campeão';
    return { id: i.id, nome: i.nome, preco: i.preco, motivo };
  }

  // AP ou AD? Compara as rotas do campeão com três itens fechados contra este time.
  escolherRota(eu, aliados, inimigos) {
    const c = eu.c || this.campeao(eu.campeao), time = this.analisarTime(inimigos), al = aliados.map((j) => this.retrato(j)).filter(Boolean);
    const magAliado = al.length ? soma(al, (x) => x.mag * (x.c.papeis[0] === 'support' ? .5 : 1)) / soma(al, (x) => (x.c.papeis[0] === 'support' ? .5 : 1)) : .5;
    const r = this.rotasDe(c, eu.posicao).map((rota, k) => {
      const a = ARQ[rota.arq]; let nota = 1 - k * .16; const por = [];
      if (c.rotas.length > 1) {
        if (a.atk > .5) {
          const ganho = a.tipo === 'M' ? (time.arm - time.rm - BASE_DIF(time)) / 90 : (time.rm - time.arm + BASE_DIF(time)) / 90; nota += ganho;
          if (magAliado < .3 && a.tipo === 'M' && al.length >= 2) { nota += .34; por.push('seu time quase não tem dano mágico'); }
          if (magAliado > .7 && a.tipo === 'F' && al.length >= 2) { nota += .34; por.push('seu time quase não tem dano físico'); }
          if (ganho > .08) por.push(a.tipo === 'M' ? 'eles têm mais armadura que resistência mágica' : 'eles têm mais resistência mágica que armadura');
          if (time.tanques.length >= 2 && ['atiradorOnhit', 'magoDps', 'apOnhit', 'onhitLutador'].includes(rota.arq)) { nota += .12; por.push('eles têm linha de frente pesada'); }
          if (time.tanques.length >= 2 && ['letal', 'magoBurst', 'assassinoAP'].includes(rota.arq)) nota -= .1;
        } else { const temTanque = al.some((x) => x.c.papeis[0] === 'tank'); if (!temTanque && al.length >= 3) { nota += .15; por.push('seu time não tem linha de frente'); } else if (temTanque) nota -= .06; }
      }
      // Jeito de jogar sem partidas suficientes no OP.GG nesta rota só entra com motivo forte.
      if (k > 0 && eu.posicao && !rota.build && this.builds && this.builds.de(c.id, eu.posicao)) nota -= .25;
      // ADC com build do patch só troca de tipo de dano com motivo forte.
      if (k > 0 && /BOTTOM|adc/i.test(eu.posicao || '')) nota -= .3;
      return { rota, nota, por };
    }).sort((x, y) => y.nota - x.nota);
    return { rotas: r.map((x) => x.rota), escolhida: r[0].rota, motivos: r[0].por, opcoes: r.map((x) => x.rota.nome), flexivel: c.rotas.length > 1, time, magAliado };
  }

  // Recomendação completa para o momento atual.
  recomendar(eu, aliados, inimigos, rotaFixa) {
    if (!inimigos.length) inimigos = ['Renekton', 'Vi', 'Orianna', 'Ashe', 'Nami'].map((campeao) => ({ campeao, nivel: eu.nivel, itens: [] })); // modo treino: compara com um time comum
    const c = eu.c || this.campeao(eu.campeao); if (!c) return null; eu = { ...eu, c, itens: eu.itens || [], ouro: eu.ouro || 0 }; eu.contra = this.rivalDireto(eu, inimigos);
    const esc = this.escolherRota(eu, aliados, inimigos), rota = esc.rotas.find((r) => r.nome === rotaFixa) || esc.escolhida, time = esc.time;
    if (!time.jogadores.length) return null;
    const caminho = []; let sim = { ...eu, itens: [...eu.itens] }; if (eu.stats) sim.stats = { ...eu.stats };
    const fechados = eu.itens.map((x) => this.item(x)).filter((i) => i && i.final), temBota = eu.itens.some((x) => { const i = this.item(x); return i && i.bota; }), vagas = Math.max(0, 5 - fechados.length);
    let topo = [];
    for (let n = 0; n < vagas; n++) {
      let l = this.avaliar(sim, time, rota); if (!l.length) break;
      if (n === 0) { // quem já começou um item termina, salvo se outro for muito melhor
        l = l.map((x) => { const i = this.item(x.id), gasto = i.preco - this.compra(i, eu.itens, 0).falta; return { ...x, nota: x.nota * (1 + .45 * gasto / i.preco) }; }).sort((x, y) => y.nota - x.nota); topo = l;
      }
      const e = l[0], i = this.item(e.id); caminho.push(e);
      const usa = this.pecasUsadas(i, sim.itens); let base = sim.stats; if (base) base = this.comItem(base, i);
      sim = { ...sim, stats: base, itens: [...sim.itens.filter((x) => !usa.has(TRANSFORMA[x] || x)), i.id], minuto: (sim.minuto || 0) + 5, nivel: Math.min(18, (sim.nivel || 1) + 2) };
    }
    const bota = this.botas(eu, time, rota), cBota = bota && this.compra(this.item(bota.id), eu.itens, eu.ouro), alvo = caminho[0] || null; let proximo = null;
    if (alvo) proximo = { ...alvo, compra: this.compra(this.item(alvo.id), eu.itens, eu.ouro), alternativa: topo[1] && topo[1].nota > alvo.nota * .8 ? topo[1] : null };
    const planoIds = [...fechados.map((i) => i.id), ...caminho.map((x) => x.id)].slice(0, Math.max(4, fechados.length + 2)), sairam = rota.build ? rota.core.filter((x) => !planoIds.slice(0, 4).includes(x)) : [];
    const trocas = sairam.length ? caminho.filter((x) => !rota.core.includes(x.id) && x.motivos.length).slice(0, sairam.length).map((x, k) => ({ sai: { id: sairam[k], nome: this.item(sairam[k]).nome }, entra: { id: x.id, nome: x.nome }, motivo: x.motivos[0] })) : [];
    const anticura = alvo && [...Object.values(ANTICURA), S.CHE].includes(alvo.id) ? null : this.pecaAnticura(eu, time, rota);
    return { campeao: c.nome, idCampeao: c.id, anticura, trocas, base: rota.build ? { itens: rota.core.map((x) => ({ id: x, nome: this.item(x).nome })), jogos: rota.build.core.jogos, vit: rota.build.core.vit, pos: rota.build.pos, inicio: rota.build.inicio && rota.build.inicio.ids, runas: rota.build.runas } : null, rota: rota.nome, flexivel: esc.flexivel, motivosRota: esc.motivos, sugerida: esc.escolhida.nome, opcoes: esc.opcoes, fechados: fechados.map((i) => ({ id: i.id, nome: i.nome })), proximo, depois: caminho.slice(1), bota: bota && { ...bota, compra: cBota, agora: !cBota.vender && (fechados.length >= 1 || eu.ouro >= bota.preco && !temBota && (eu.minuto || 0) > 4) }, time: { magico: time.magico, arm: time.arm, rm: time.rm, cura: time.cura, curandeiros: time.curandeiros, tanques: time.tanques, controladores: time.controladores, assassinos: time.assassinos.map((x) => x.nome), maior: time.maior && { nome: time.maior.c.nome, id: time.maior.c.id, mag: time.maior.mag, peso: time.maior.peso }, jogadores: time.jogadores.map((x) => ({ id: x.c.id, nome: x.c.nome, mag: x.mag, peso: x.peso, arm: Math.round(x.arm), rm: Math.round(x.rm), itens: x.itens || [], kda: [x.kills || 0, x.mortes || 0, x.assist || 0], nivel: x.nivel, cs: x.cs || 0 })) } };
  }

  // Seleção de campeões: o time precisa de AP ou de AD?
  selecao(aliados, inimigos, favoritos = []) {
    const time = this.analisarTime(inimigos.map((campeao) => ({ campeao, nivel: 11 }))), al = aliados.map((campeao) => this.retrato({ campeao, nivel: 11 })).filter(Boolean);
    const mag = al.length ? soma(al, (x) => x.mag) / al.length : .5; let ap = 0; const por = [];
    if (al.length >= 1) { ap += (.5 - mag) * 1.4; if (al.length >= 2 && mag < .35) por.push('seu time está quase todo AD'); if (al.length >= 2 && mag > .65) por.push('seu time está quase todo AP'); }
    if (time.jogadores.length) { const dif = clamp((time.arm - time.rm - BASE_DIF(time)) / 45, -.35, .35); ap += dif; if (dif > .12) por.push('eles têm mais armadura natural que resistência mágica'); if (dif < -.05) por.push('eles têm resistência mágica alta para o começo'); }
    const tipo = ap > .08 ? 'AP' : ap < -.08 ? 'AD' : 'TANTO FAZ';
    const livres = favoritos.map((f) => this.campeao(f)).filter((c) => c && ![...aliados, ...inimigos].includes(c.id));
    const faltaTanque = al.length >= 3 && !al.some((x) => x.c.papeis[0] === 'tank' || x.c.resist >= 3);
    const picks = livres.map((c) => { const r = this.escolherRota({ c }, aliados.map((campeao) => ({ campeao, nivel: 11 })), inimigos.map((campeao) => ({ campeao, nivel: 11 }))); const m = ARQ[r.escolhida.arq].tipo === 'M' ? 1 : -1; return { id: c.id, nome: c.nome, rota: r.escolhida.nome, nota: m * ap + (faltaTanque && c.resist >= 3 ? .3 : 0) }; }).sort((x, y) => y.nota - x.nota).slice(0, 3);
    return { tipo, motivos: por, magAliado: mag, inimigos: time.jogadores.map((x) => ({ id: x.c.id, nome: x.c.nome, mag: x.mag })), aliados: al.map((x) => ({ id: x.c.id, nome: x.c.nome, mag: x.mag })), magInimigo: time.magico, faltaTanque, picks };
  }
}
module.exports = { Motor, ARQ };
