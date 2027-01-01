'use strict';
/* Selva: rota de quem é caçador, com os campos do SEU lado. O relógio dos 14 campos do mapa fica em campos.js. Tempos do patch 26: menores 0:55 e 1:07, voltam em 2:15; azul e vermelho em 5:00. */
const T = 14870, P = (x, y) => ({ x: x / T, y: 1 - y / T });
const LADO = {
  ORDER: { azul: P(3821, 7901), gromp: P(2110, 8450), lobos: P(3780, 6443), raptores: P(6823, 5457), vermelho: P(7765, 4020), krugs: P(8482, 2705) },
  CHAOS: { azul: P(11031, 6990), gromp: P(12703, 6443), lobos: P(11008, 8387), raptores: P(7986, 9471), vermelho: P(7101, 10900), krugs: P(6317, 12146) },
};
const RIO = { cima: P(4400, 9600), baixo: P(10500, 5170) };
const OBJ = { dragao: P(9866, 4414), anciao: P(9866, 4414), barao: P(5007, 10471), arauto: P(5007, 10471), larvas: P(5007, 10471) };
const NOMES = { azul: 'Azul', gromp: 'Gromp', lobos: 'Lobos', raptores: 'Raptores', vermelho: 'Vermelho', krugs: 'Krugs', cima: 'Caranguejo de cima', baixo: 'Caranguejo de baixo' };
const FALADO = { azul: 'o azul', gromp: 'o Gromp', lobos: 'os lobos', raptores: 'os raptores', vermelho: 'o vermelho', krugs: 'os Krugs', cima: 'o caranguejo de cima', baixo: 'o caranguejo de baixo' };
const NASCE = { azul: 55, vermelho: 55, lobos: 55, raptores: 55, gromp: 67, krugs: 67, cima: 175, baixo: 175 }, VOLTA = { azul: 300, vermelho: 300, lobos: 135, raptores: 135, gromp: 135, krugs: 135, cima: 150, baixo: 150 };
const ORDEM = ['azul', 'gromp', 'lobos', 'raptores', 'vermelho', 'krugs', 'cima', 'baixo'];
const PET = new Set([1101, 1102, 1103, 1105, 1106, 1107]);
const ehSelva = (eu) => eu.posicao === 'JUNGLE' || (!eu.posicao && eu.itens.some((i) => PET.has(i)));

const icone = (id, time) => { const { ONDE } = require('./campos'); return ONDE[`${RIO[id] ? 'rio' : time}.${id}`]; };
// Linha reta de uma bolinha até a outra: para na borda das cinzas e passa por cima da laranja, que é a próxima.
const RODA = .0325; const fio = (a, b, deCentro) => { const dx = b.x - a.x, dy = b.y - a.y, c = Math.hypot(dx, dy), u = deCentro ? 0 : RODA / c, v = RODA / c; return [a.x + dx * u, a.y + dy * u, b.x - dx * v, b.y - dy * v]; };
const noMapa = (l) => l.filter((o) => OBJ[o.id] && (o.vivo || o.em < 900)).map((o) => ({ ...o, ...OBJ[o.id] })).filter((o, k, t) => t.findIndex((z) => z.x === o.x) === k);
class Selva {
  constructor() { this.campos = Object.fromEntries(ORDEM.map((id) => [id, { em: NASCE[id], feito: 0 }])); this.janela = []; this.ultima = -99; this.marcas = []; this.primeira = null; this.ant = null; }
  // Começa do lado oposto à rota mais fácil de ajudar, para terminar perto dela.
  planejar(p, motor) {
    const nota = (pos) => { const a = p.aliados.filter((j) => pos.includes(j.posicao)), i = p.inimigos.filter((j) => pos.includes(j.posicao)); const c = (j) => motor.campeao(j.campeao) || {}; return { n: a.reduce((s, j) => s + (c(j).cc || 0), 0) / (a.length || 1) + i.reduce((s, j) => s + (3 - (c(j).resist || 1)), 0) / (i.length || 1), quem: a.map((j) => c(j).nome).filter(Boolean) }; };
    const cima = nota(['TOP']), baixo = nota(['BOTTOM', 'UTILITY']), fim = baixo.n >= cima.n ? 'baixo' : 'cima'; const azulEmCima = p.eu.time === 'ORDER', comecaAzul = (fim === 'baixo') === azulEmCima;
    this.primeira = comecaAzul ? ['azul', 'gromp', 'lobos', 'raptores', 'vermelho', 'krugs'] : ['vermelho', 'krugs', 'raptores', 'lobos', 'gromp', 'azul'];
    const q = (fim === 'baixo' ? baixo : cima).quem.slice(0, 2).join(' e '); this.fala = `Você está na selva. Começa ${comecaAzul ? 'no azul' : 'no vermelho'}, faz os campos em ordem e termina ${fim === 'baixo' ? 'embaixo' : 'em cima'}${q ? `, perto de ${q}, que é a rota mais fácil de ajudar` : ''}.`;
  }
  pos(id, time) { return RIO[id] || LADO[time][id]; }
  // Campo limpo agora. Quem marca é o ouro que entrou (estimativa) ou o seu atalho.
  marcar(id, seg, auto = false) { const c = this.campos[id]; if (!c) return; this.marcas.push({ id, primeira: this.primeira, em: c.em, feito: c.feito, onde: this.onde }); c.em = seg + VOLTA[id]; c.feito++; this.onde = id; this.ultima = seg; this.janela = []; this.alvo = null; this.auto = auto; this.novo = id; if (this.primeira) { this.primeira = this.primeira.filter((x) => x !== id); if (!this.primeira.length) this.primeira = null; } }
  desfazer() { this.alvo = null; const m = this.marcas.pop(); if (m) { Object.assign(this.campos[m.id], { em: m.em, feito: m.feito }); this.onde = m.onde; this.primeira = m.primeira; } }
  caminho(p, objetivos = [], n = 3) {
    const seg = p.seg, time = p.eu.time; let l = []; if (this.primeira && seg < 420) l = [...this.primeira]; else { this.primeira = null; if (this.alvo && !p.eu.morto) l = [this.alvo]; }
    let t = seg, onde = p.eu.morto || !this.onde ? (time === 'ORDER' ? { x: .04, y: .96 } : { x: .96, y: .04 }) : this.pos(this.onde, time); const perto = objetivos.find((o) => !o.vivo && o.em <= 75); const lado = perto && (['dragao', 'anciao'].includes(perto.id) ? 1 : -1);
    const usados = new Set(l);
    while (l.length < n) {
      const op = ORDEM.slice(0, 6).filter((id) => !usados.has(id)).map((id) => { const q = this.pos(id, time), anda = Math.hypot(q.x - onde.x, q.y - onde.y) * T * 1.3 / 400, espera = Math.max(0, this.campos[id].em - (t + anda)), doLado = lado && Math.sign(q.x + q.y - 1) === lado; return { id, q, anda, espera, custo: anda + espera * 1.1 - (NASCE[id] === 55 && VOLTA[id] === 300 ? 10 : 0) - (doLado ? 12 : 0) }; }).sort((a, b) => a.custo - b.custo)[0];
      if (!op) break; l.push(op.id); usados.add(op.id); t += op.anda + op.espera + 9; onde = op.q;
    }
    return l.slice(0, n);
  }
  /* Bolinhas numeradas e linhas do minimapa, na ordem da rota. A primeira é o próximo campo (em = segundos que faltam para nascer).
   * Só na primeira volta: campo feito fica com o relógio, e depois do último a rota some. Daí em diante, quem diz o próximo campo é a voz. */
  trilha(p, objetivos = []) {
    if (!this.primeira || p.seg >= 420) return []; const time = p.eu.time, n = this.marcas.filter((m) => m.primeira && !RIO[m.id]).length, l = this.primeira.map((id, k) => { const [x, y] = icone(id, time); return { id, n: n + k + 1, x, y, em: Math.max(0, Math.ceil(this.campos[id].em - p.seg)) }; });
    return l.map((b, k) => (k ? { ...b, de: fio(l[k - 1], b, k === 1) } : b));
  }
  // O ícone continua lá: o palpite do ouro errou o campo, e a contagem da rota volta atrás.
  engano(id, seg) { const c = this.campos[id]; if (c.em - seg > 30) { const k = this.marcas.map((m) => m.id).lastIndexOf(id); if (k >= 0) { const [m] = this.marcas.splice(k, 1); c.feito--; if (m.primeira && m.primeira.includes(id)) this.primeira = [id, ...(this.primeira || [])]; } } c.em = Math.min(c.em, seg); }
  passo(p, objetivos, motor) {
    const eu = p.eu, a = this.ant; if (this.fala === undefined) this.planejar(p, motor);
    if (a) {
      const dt = p.seg - a.seg, ganho = eu.ouro - a.ouro, luta = eu.kills > a.kills || eu.assist > a.assist || p.eventos.slice(a.ev).some((e) => ['TurretKilled', 'InhibKilled', 'DragonKill', 'HeraldKill', 'HordeKill', 'BaronKill', 'FirstBrick'].includes(e.EventName));
      if (luta || ganho < 0 || ganho > 260 || eu.morto) { this.janela = []; this.calmo = p.seg + 3; } else if (dt > 0) { this.janela.push({ t: p.seg, g: dt > 10 ? 0 : Math.max(-4, ganho - 2.6 * dt) }); this.janela = this.janela.filter((x) => p.seg - x.t <= 16); }
      const soma = this.janela.reduce((s, x) => s + (p.seg - x.t <= 8 ? x.g : 0), 0), pingado = this.janela.reduce((s, x) => s + x.g, 0), salto = ganho - 2.6 * dt;
      /* Os Krugs pagam em pedaços (o grande, os médios e os pequenos), em mais tempo que os outros campos. */ const ouro = this.janela.filter((x) => x.g > 4), fim = ouro.length ? ouro[ouro.length - 1].t : p.seg, perto = this.campos.krugs.em <= p.seg && this.caminho(p, objetivos, 2).indexOf('krugs'), parou = p.seg - fim > 3, pedacos = ouro.every((x) => x.g < 40), nosKrugs = perto === 0 || perto === 1 ? pingado >= 40 && parou && pedacos : false, falta = perto === 0 && pedacos && !parou;
      if ((nosKrugs || (soma >= 46 && !falta)) && p.seg >= 60 && p.seg - this.ultima >= 12 && p.seg >= (this.calmo || 0)) {
        const vivos = ORDEM.slice(0, 6).filter((id) => this.campos[id].em <= p.seg), prox = this.caminho(p, objetivos, 6).filter((id) => vivos.includes(id)); let id = prox[0];
        const b = prox.filter((x) => VOLTA[x] === 300); if (salto >= 86 && salto <= 97 && b.length) id = b[0]; else if (salto >= 77 && salto < 86 && vivos.includes('gromp')) id = 'gromp';
        if (nosKrugs) id = 'krugs'; if (id) this.marcar(id, nosKrugs ? fim : p.seg, true); // o relógio dos Krugs conta desde o último pedaço
      }
    }
    this.ant = { seg: p.seg, ouro: eu.ouro, kills: eu.kills, assist: eu.assist, ev: p.eventos.length };
    // O campo escolhido não muda no meio do caminho. Só troca quando um campo acaba, quando você morre ou se ele ficou 45 s esperando.
    if (eu.morto || (this.alvo && p.seg - this.campos[this.alvo].em > 45 && p.seg - this.desde > 45)) this.alvo = null;
    const rota = this.caminho(p, objetivos); if (!this.primeira && !this.alvo && !eu.morto) { this.alvo = rota[0]; this.desde = p.seg; } return { rota, nomes: rota.map((x) => NOMES[x]), pontos: ORDEM.map((id, k) => { const c = this.campos[id], em = Math.ceil(c.em - p.seg); const q = icone(id, eu.time); return { id, nome: NOMES[id], n: k + 1, ...this.pos(id, eu.time), ix: q[0], iy: q[1], em, vivo: em <= 0, prox: rota.indexOf(id) + 1, rio: k > 5 }; }).filter((x) => !x.rio || p.seg > 120), novo: (([n]) => { this.novo = null; return n; })([this.novo]) };
  }
}
module.exports = { P, fio, NASCE, noMapa, Selva, ehSelva, NOMES, FALADO, ORDEM, VOLTA };
