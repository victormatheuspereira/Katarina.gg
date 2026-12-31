'use strict';
/* Regras do coach: decide o que falar, quando e com que prioridade. Tudo local, sem IA e sem internet. */
const { Selva, ehSelva, FALADO, noMapa } = require('./selva'); const { habilidade, comparar, inibidores } = require('./comparar'); const { perfil } = require('./perfil'); const { VOZES } = require('./vozes');
const dezena = (s) => (s >= 56 && s <= 64 ? '1 minuto' : s >= 60 ? `${Math.floor(s / 60)} minuto${s >= 120 ? 's' : ''}${s % 60 >= 10 ? ` e ${Math.round((s % 60) / 10) * 10}` : ''}` : `${Math.max(5, Math.round(s / 5) * 5)} segundos`);
const MODULOS = {
  time: ['Leitura do time', 'No começo da partida, conta o que eles têm e se você vai de AP ou AD.'],
  perfil: ['Perfil dos inimigos', 'Fala quem é o seu adversário de rota, quem mais ameaça e como jogar contra.'],
  selva: ['Rota da selva', 'Quando você é caçador: por onde começar, o próximo campo e quando o azul ou o vermelho voltam.'],
  itens: ['Próximo item', 'Fala o item da vez e o motivo. Avisa quando o plano muda.'],
  ouro: ['Ouro para fechar', 'Avisa quando seu ouro já fecha o item.'],
  inimigo: ['Itens do inimigo', 'Avisa quando alguém do outro time fecha um item que muda sua partida.'],
  objetivos: ['Objetivos', 'Dragão, larvas, arauto, barão e ancião, um minuto antes.'],
  abates: ['Abates e mortes', 'Um recado curto depois de matar ou morrer.'],
  farm: ['Farm', 'Mostra seu CS por minuto e quando ele cai.'],
  mapa: ['Olhar o mapa', 'Lembrete espaçado para conferir o minimapa.'],
};
const F = { // [sério, leve]
  mapa: [['Confere o mapa.', 'Olha o minimapa.', 'Quem sumiu do mapa?'], ['Olha o mapa, vai que tem visita.', 'Minimapa existe, tá? Dá uma olhada.', 'Mapa, mapa, mapa.']],
  morte: [['Tudo bem. Usa esse tempo para ver a loja.', 'Respira. Volta com calma e pega a próxima leva de tropas.', 'Antes de lutar de novo, vê quem está no mapa.'], ['Acontece. Aproveita a tela cinza para fazer compras.', 'Foi só um cochilo. Volta com calma.', 'Essa a gente não posta. Bora de novo.']],
  abate: [['Boa. Empurra a rota ou pega um objetivo.', 'Boa. Vê se dá torre ou reset.', 'Bem jogado. Aproveita a vantagem no mapa.'], ['Boa! Agora leva a torre de brinde.', 'Que isso! Aproveita e pega um objetivo.', 'Mandou bem! Não vai dar de volta, hein.']],
};
class Coach {
  constructor(motor, cfg) { this.motor = motor; this.cfg = cfg; this.zerar(); }
  zerar() { this.vistos = new Set(); this.ant = null; this.ultimaFala = -99; this.quando = {}; this.itemDito = null; this.fechaDito = null; this.obj = { dragao: 300, larvas: 480, arauto: 900, barao: 1200, anciao: null }; this.dragoes = { ORDER: 0, CHAOS: 0 }; this.avisado = {}; this.itensInimigo = {}; this.rec = null; this.inicio = null; this.historicoItens = []; this.giro = {}; this.fila = []; this.selva = null; this.fortes = new Set(); }
  frase(k) { const v = VOZES[this.cfg.voz]; if (v && v.frases && !((this.giroV = (this.giroV || 0) + 1) % 2)) { const o = [].concat(v.frases[k]), q = 'v' + k; this.giro[q] = ((this.giro[q] ?? -1) + 1) % o.length; return o[this.giro[q]]; } const l = F[k][this.cfg.tom === 'leve' ? 1 : 0]; this.giro[k] = ((this.giro[k] ?? -1) + 1) % l.length; return l[this.giro[k]]; }
  ligado(m) { return this.cfg.modulos[m] !== false; }

  objetivos(p) {
    for (const e of p.eventos) {
      const id = e.EventID; if (this.vistos.has(id)) continue; this.vistos.add(id); const t = e.EventTime || 0;
      const dono = [p.eu, ...p.aliados, ...p.inimigos].find((j) => j.nome === e.KillerName);
      if (e.EventName === 'DragonKill') {
        if (e.DragonType === 'Elder') { this.obj.anciao = t + 360; }
        else { if (dono) this.dragoes[dono.time]++; if (Math.max(this.dragoes.ORDER, this.dragoes.CHAOS) >= 4) { this.obj.dragao = null; this.obj.anciao = t + 360; } else this.obj.dragao = t + 300; }
      }
      if (e.EventName === 'BaronKill') this.obj.barao = t + 360;
      if (e.EventName === 'HeraldKill') this.obj.arauto = null;
      if (e.EventName === 'HordeKill') { this.larvasMortas = (this.larvasMortas || 0) + 1; if (this.larvasMortas >= 3) this.obj.larvas = null; }
    }
    if (this.obj.larvas && p.seg > 885) this.obj.larvas = null; if (this.obj.arauto && p.seg > 1185) this.obj.arauto = null;
    const nomes = { dragao: 'Dragão', larvas: 'Larvas do Vazio', arauto: 'Arauto', barao: 'Barão', anciao: 'Dragão Ancião' };
    return Object.entries(this.obj).filter(([, t]) => t != null).map(([k, t]) => ({ id: k, nome: nomes[k], em: Math.round(t - p.seg), vivo: p.seg >= t })).sort((a, b) => a.em - b.em);
  }

  // Recebe a leitura e devolve { rec, objetivos, falas }. No máximo uma fala por vez.
  passo(p) {
    const min = p.seg / 60, eu = p.eu, ant = this.ant, novas = []; const diz = (mod, tipo, pri, texto, espera = 60) => { if (this.ligado(mod) && p.seg - (this.quando[tipo] ?? -999) >= espera && !this.fila.some((f) => f.tipo === tipo)) this.fila.push({ mod, tipo, pri, texto, ate: p.seg + (pri >= 80 ? 40 : 20) }); };
    if (!this.inicio) this.inicio = p.seg;
    const classico = ['CLASSIC', 'PRACTICETOOL'].includes(p.modo); const obj = classico ? this.objetivos(p) : [];
    const rec = this.motor.recomendar(eu, p.aliados, p.inimigos, this.rotaFixa); if (rec && !this.rotaFixa && (rec.fechados.length || eu.itens.some((x) => (this.motor.item(x) || {}).preco >= 800 && !(this.motor.item(x) || {}).bota))) this.rotaFixa = rec.rota; // depois da primeira compra grande a rota não troca sozinha
    if (rec) {
      const t = rec.time, forte = t.maior;
      if (!this.vistos.has('time')) { this.vistos.add('time'); if (p.seg < 600) if (this.ligado('time')) this.fila.push({ mod: 'time', tipo: 'time', pri: 100, texto: this.abertura() + (p.inimigos.length ? this.leitura(rec) : `Modo treino, sem inimigos. Sigo a build do patch. ${rec.proximo ? `Primeiro item, ${rec.proximo.nome}.` : ''}`), ate: p.seg + 60 }); this.quando.item = p.seg; }
      const x = rec.proximo;
      if (x && this.itemDito !== x.id) {
        const primeira = this.itemDito == null, fechou = ant && rec.fechados.length > this.nFechados, porque = x.motivos[0];
        // o plano só muda de verdade se a troca se mantiver por três leituras
        this.cand = this.cand && this.cand.id === x.id ? { id: x.id, n: this.cand.n + 1 } : { id: x.id, n: 1 };
        if (primeira || fechou || this.cand.n >= 3) {
          if (!primeira) { const abre = fechou ? 'Item fechado. Agora' : 'Mudei o plano. Agora'; diz('itens', 'item', 85, `${abre} faz ${x.nome}${porque ? ', que ' + porque : ''}.`, 0); this.historicoItens.push({ seg: Math.round(p.seg), nome: x.nome, id: x.id, motivo: porque || (x.central ? 'está na build que mais funciona neste patch' : 'melhor ganho agora') }); }
          else this.historicoItens.push({ seg: Math.round(p.seg), nome: x.nome, id: x.id, motivo: porque || 'está na build que mais funciona neste patch' });
          this.itemDito = x.id; this.fechaDito = null; this.cand = null;
        }
      }
      this.nFechados = rec.fechados.length;
      if (x && x.compra.fecha && this.fechaDito !== x.id && this.itemDito === x.id) { this.fechaDito = x.id; diz('ouro', 'ouro', 75, `Você já tem ouro para fechar ${x.nome}. ${x.compra.vender ? `Vende ${x.compra.vender.nome} para abrir espaço.` : 'Volta para a base quando der.'}`, 0); }
      else if (x && !x.compra.fecha && eu.ouro >= 1800 && !eu.morto) diz('ouro', 'parado', 55, `Você está com ${Math.floor(eu.ouro / 100) * 100} de ouro parado. ${x.compra.agora[0] ? `Já dá para comprar ${x.compra.agora[0].nome}.` : 'Volta e compra.'}`, 150);
      if (rec.anticura && min > 7) diz('itens', 'anticura', 60, `Na próxima volta, compra ${rec.anticura.nome}. ${rec.anticura.motivo[0].toUpperCase() + rec.anticura.motivo.slice(1)}.`, 9999);
      for (const j of p.inimigos) { // itens fechados pelo outro time
        const fin = j.itens.filter((i) => (this.motor.item(i) || {}).final), v = this.itensInimigo[j.nome]; if (v) for (const i of fin) if (!v.includes(i)) { const it = this.motor.item(i), n = (this.motor.campeao(j.campeao) || {}).nome; const alvo = forte && forte.nome === n && forte.peso > 1.6; diz('inimigo', 'ini' + j.nome, alvo ? 70 : 45, `${n} fechou ${it.nome}.${alvo ? ' É quem mais ameaça vocês, não luta sozinho contra ele.' : ''}`, 90); }
        this.itensInimigo[j.nome] = fin;
      }
    }
    let selva = null; if (classico && ehSelva(eu)) {
      this.selva = this.selva || new Selva(); selva = this.selva.passo(p, obj, this.motor); if (!this.vistos.has('selva')) { this.vistos.add('selva'); if (p.seg < 150) diz('selva', 'rota', 95, this.selva.fala, 0); }
      if (selva.novo && p.seg > 200 && selva.rota[0]) { const c = this.selva.campos[selva.rota[0]], f = Math.round(c.em - p.seg); diz('selva', 'campo', 52, f > 25 ? `Campos limpos. Hora de ajudar uma rota. ${FALADO[selva.rota[0]].replace(/^./, (z) => z.toUpperCase())} só daqui a ${dezena(f)}.` : `Agora faz ${FALADO[selva.rota[0]]}${selva.rota[1] ? `, depois ${FALADO[selva.rota[1]]}` : ''}.`, 25); }
      for (const id of ['azul', 'vermelho']) { const c = this.selva.campos[id], f = c.em - p.seg; if (c.feito && f <= 25 && f > 8 && this.avisado['b' + id] !== c.feito) { this.avisado['b' + id] = c.feito; diz('selva', 'buff', 58, `${id === 'azul' ? 'Azul' : 'Vermelho'} volta em ${dezena(f)}.`, 0); } }
    }
    if (rec) { // perfil dos inimigos
      const J = (j) => perfil(this.motor.campeao(j.campeao), rec.time.jogadores.find((k) => k.id === (this.motor.campeao(j.campeao) || {}).id), rec.time); const op = eu.posicao && p.inimigos.find((j) => j.posicao === eu.posicao);
      if (op && p.seg >= 25 && p.seg < 240 && !this.vistos.has('perfil')) { this.vistos.add('perfil'); if (this.ligado('perfil')) this.fila.push({ mod: 'perfil', tipo: 'perfil', pri: 72, texto: `Seu adversário é ${J(op)}`, ate: p.seg + 80 }); }
      for (const j of p.inimigos) if (j.kills - j.mortes >= 4 && !this.fortes.has(j.nome)) { this.fortes.add(j.nome); if (ant) diz('perfil', 'forte', 62, `Cuidado. ${J(j)}`, 60); }
    }
    if (classico) for (const o of obj) { const chave = o.id + Math.round((p.seg + o.em) / 30); if (o.em <= 60 && o.em > 20 && !this.avisado[chave]) { this.avisado[chave] = 1; diz('objetivos', 'obj' + o.id, 80, `${o.nome} em ${dezena(o.em)}. ${this.dica(o)}`, 0); } }
    if (ant) {
      if (eu.morto && !ant.eu.morto) diz('abates', 'morte', 65, this.frase('morte'), 40);
      else if (eu.kills > ant.eu.kills) diz('abates', 'abate', 60, eu.kills - ant.eu.kills > 1 ? 'Dois de uma vez! Aproveita e pega um objetivo.' : this.frase('abate'), 45);
      const sup = eu.posicao === 'UTILITY'; if (!sup && min >= 6 && eu.cs / min < 4.9 && classico) diz('farm', 'farm', 35, `Você está com ${(eu.cs / min).toFixed(1).replace('.', ',')} de farm por minuto. Tenta não perder a próxima leva.`, 300);
      if (min > 2.5 && min < 30) diz('mapa', 'mapa', 10, this.frase('mapa'), 110);
    }
    const inib = classico ? inibidores(p) : [], build = this.motor.builds && this.motor.builds.de(eu.campeao, eu.posicao), comp = comparar(p, this.motor, this.normal && this.normal(eu.posicao)); this.comp = comp;
    if (classico) for (const x of inib) { const k = 'ib' + x.id + x.volta; if (x.em <= 30 && x.em > 10 && !this.avisado[k]) { this.avisado[k] = 1; diz('objetivos', 'inib' + x.id, 66, x.meu ? `O inibidor ${ONDE[x.rota]} de vocês volta em ${dezena(x.em)}.` : `O inibidor ${ONDE[x.rota]} deles volta em ${dezena(x.em)}. Aproveita agora.`, 0); } }
    this.ant = p; this.rec = rec; this.obj_ = obj;
    this.fila = this.fila.filter((f) => f.ate >= p.seg).sort((a, b) => b.pri - a.pri);
    const f = this.fila[0]; const pausa = f && f.pri >= 80 ? 7 : f && f.pri >= 50 ? 14 : 30;
    if (f && p.seg - this.ultimaFala >= pausa) { this.fila.shift(); this.ultimaFala = p.seg; this.quando[f.tipo] = p.seg; novas.push({ texto: f.texto, tipo: f.tipo, mod: f.mod, seg: Math.round(p.seg) }); }
    return { rec, objetivos: obj, selva, falas: novas, comp, hab: habilidade(build && build.ordem, eu.hab, eu.nivel, eu.campeao), mapa: classico ? { objetivos: noMapa(obj), inib } : null };
  }
  dica(o) { return { dragao: 'Arruma a rota e já chega com visão.', larvas: 'Se a rota de cima estiver na frente, vai junto.', arauto: 'Bom para abrir a primeira torre.', barao: 'Limpa a visão deles antes.', anciao: 'Esse decide o jogo, não chega atrasado.' }[o.id]; }
  abertura() { const v = VOZES[this.cfg.voz]; return v && v.frases ? v.frases.time[Math.floor(Math.random() * v.frases.time.length)] + ' ' : ''; }
  leitura(rec) {
    const t = rec.time, m = Math.round(t.magico * 10), tipo = m >= 6 ? 'quase todo dano mágico' : m <= 4 ? 'quase todo dano físico' : 'dano misturado'; const mais = [];
    if (t.tanques.length >= 2) mais.push(`linha de frente de ${t.tanques.slice(0, 2).join(' e ')}`); if (t.curandeiros.length) mais.push(`cura de ${t.curandeiros.slice(0, 2).join(' e ')}`); if (!t.tanques.length) mais.push('ninguém que aguente muito dano');
    const rota = rec.flexivel ? `De ${rec.campeao}, vai de ${falado(rec.rota)}${rec.motivosRota[0] ? ', porque ' + rec.motivosRota[0] : ''}.` : `Seu ${rec.campeao} vai de ${falado(rec.rota)}.`;
    const x = rec.proximo; return `Eles têm ${tipo}${mais.length ? ', com ' + mais.slice(0, 2).join(' e ') : ''}. ${rota}${x ? ` Primeiro item, ${x.nome}.` : ''}`;
  }
}
const ONDE = { L: 'de cima', C: 'do meio', R: 'de baixo' };
const falado = (r) => ({ TANQUE: 'tanque', SUPORTE: 'suporte', ASSASSINO: 'assassino', LUTADOR: 'lutador', LETAL: 'letalidade' }[r] || r);
module.exports = { Coach, MODULOS, falado, dezena };
