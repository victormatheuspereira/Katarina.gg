'use strict';
/* Regras do coach: decide o que falar, quando e com que prioridade. Tudo local, sem IA e sem internet. */
const { Selva, ehSelva, FALADO, noMapa } = require('./selva'); const { habilidade, comparar, inibidores } = require('./comparar'); const { perfil, como } = require('./perfil'); const { VOZES } = require('./vozes'); const { Palpite } = require('./palpite');
const dezena = (s) => (s >= 56 && s <= 64 ? '1 minuto' : s >= 60 ? `${Math.floor(s / 60)} minuto${s >= 120 ? 's' : ''}${s % 60 >= 10 ? ` e ${Math.round((s % 60) / 10) * 10}` : ''}` : `${Math.max(5, Math.round(s / 5) * 5)} segundos`);
const MODULOS = {
  time: ['Leitura do time', 'No começo da partida, conta o que eles têm e se você vai de AP ou AD.'],
  perfil: ['Perfil dos inimigos', 'Fala quem é o seu adversário de rota, quem mais ameaça e como jogar contra.'],
  selva: ['Rota da selva', 'Quando você é caçador: por onde começar, o próximo campo e quando o azul ou o vermelho voltam.'],
  itens: ['Próximo item', 'Fala o item da vez e o motivo. Avisa quando o plano muda.'],
  ouro: ['Ouro para fechar', 'Avisa quando seu ouro já fecha o item.'],
  inimigo: ['Itens do inimigo', 'Avisa quando alguém do outro time fecha um item que muda sua partida.'],
  objetivos: ['Objetivos', 'Dragão, larvas, arauto, barão e ancião, um minuto antes. Avisa na hora quando o outro time leva um.'],
  palpite: ['Palpite de objetivo', 'Avisa quando os inimigos podem estar fazendo um objetivo. É um palpite pelo placar, então às vezes erra.'],
  abates: ['Abates e mortes', 'Uma dica a cada morte, com o que fazer na volta, e um recado depois de matar.'],
  farm: ['Farm', 'Mostra seu CS por minuto e quando ele cai.'],
  mapa: ['Olhar o mapa', 'A cada 30 segundos, um lembrete para olhar o mapa.'],
};
const F = { // [sério, leve]
  mapa: [['Olha para o mapa.', 'Já viu o mapa hoje?', 'Quem sumiu do mapa?', 'Confere o minimapa antes de avançar.', 'Uma olhada rápida no mapa.'], ['Já viu o mapa hoje?', 'Olha o mapa, vai que tem visita.', 'Mapa, mapa, mapa!', 'O mapa está com saudade de você.', 'Uma olhadinha no mapa não dói.']],
  morte: [['Tudo bem. Usa esse tempo para ver a loja.', 'Respira. Volta com calma e pega a próxima leva de tropas.', 'Antes de lutar de novo, vê quem está no mapa.'], ['Acontece. Aproveita a tela cinza para fazer compras.', 'Foi só um cochilo. Volta com calma.', 'Essa a gente não posta. Bora de novo.']],
  abate: [['Boa. Empurra a rota ou pega um objetivo.', 'Boa. Vê se dá torre ou reset.', 'Bem jogado. Aproveita a vantagem no mapa.'], ['Boa! Agora leva a torre de brinde.', 'Que isso! Aproveita e pega um objetivo.', 'Mandou bem! Não vai dar de volta, hein.']],
};
class Coach {
  constructor(motor, cfg) { this.motor = motor; this.cfg = cfg; this.zerar(); }
  zerar() { this.vistos = new Set(); this.ant = null; this.ultimaFala = -99; this.quando = {}; this.itemDito = null; this.fechaDito = null; this.obj = { dragao: 300, larvas: 480, arauto: 900, barao: 1200, anciao: null }; this.dragoes = { ORDER: 0, CHAOS: 0 }; this.avisado = {}; this.itensInimigo = {}; this.rec = null; this.inicio = null; this.historicoItens = []; this.giro = {}; this.fila = []; this.selva = null; this.fortes = new Set(); this.larvas = { nos: 0, eles: 0, total: 0 }; this.algoz = {}; this.palpite = new Palpite(); }
  frase(k) { const v = this.cfg.onze && this.cfg.onze.ligado ? null : VOZES[this.cfg.voz]; if (v && v.frases && !((this.giroV = (this.giroV || 0) + 1) % 2)) { const o = [].concat(v.frases[k]), q = 'v' + k; this.giro[q] = ((this.giro[q] ?? -1) + 1) % o.length; return o[this.giro[q]]; } const l = F[k][this.cfg.tom === 'leve' ? 1 : 0]; this.giro[k] = ((this.giro[k] ?? -1) + 1) % l.length; return l[this.giro[k]]; }
  ligado(m) { return this.cfg.modulos[m] !== false; }

  objetivos(p, diz = () => {}) {
    for (const e of p.eventos) {
      const id = e.EventID; if (this.vistos.has(id)) continue; this.vistos.add(id); const t = e.EventTime || 0;
      const dono = this.quem(p, e), deles = dono && dono.time !== p.eu.time, novo = t >= p.seg - 25, fala = (texto) => { if (dono && novo) diz('objetivos', deles ? 'inimigo_obj' : 'nosso_obj', deles ? 90 : 56, texto, 0); }; if (/Kill(ed)?$/.test(e.EventName) && e.EventName !== 'ChampionKill') (this.eventos_ = this.eventos_ || []).push({ seg: Math.round(t), nome: e.EventName, lado: dono ? (deles ? 'eles' : 'nós') : 'não sei' });
      if (e.EventName === 'DragonKill') {
        if (e.DragonType === 'Elder') { this.obj.anciao = t + 360; fala(deles ? 'O time inimigo fez o Ancião. Não luta agora, espera o efeito acabar.' : 'O Ancião é nosso! Junta o time e vai para cima.'); }
        else { if (dono) this.dragoes[dono.time]++; if (Math.max(this.dragoes.ORDER, this.dragoes.CHAOS) >= 4) { this.obj.dragao = null; this.obj.anciao = t + 360; } else this.obj.dragao = t + 300; if (dono) { const n = this.dragoes[dono.time]; fala(deles ? (n >= 4 ? 'O time inimigo pegou a alma do dragão. Evita luta longa e joga pelas torres.' : n === 3 ? 'O time inimigo fez o terceiro dragão. O próximo dá a alma, então esse tem que ser de vocês.' : `O time inimigo fez o ${n === 1 ? 'primeiro' : 'segundo'} dragão. O próximo vem em 5 minutos, chega antes.`) : n >= 4 ? 'A alma é nossa! Agora procura as lutas.' : n === 3 ? 'Terceiro dragão nosso! O próximo é a alma.' : 'Boa, o dragão é nosso.'); } }
      }
      if (e.EventName === 'BaronKill') { this.obj.barao = t + 360; fala(deles ? 'O time inimigo fez o Barão. Segura as torres e não luta longe da base.' : 'O Barão é nosso! Volta, compra e empurra as rotas com o time.'); }
      if (e.EventName === 'HeraldKill') { this.obj.arauto = null; fala(deles ? 'O time inimigo fez o Arauto. Eles vão usar em uma torre, volta para defender.' : 'O Arauto é nosso. Usa na torre que já está mais fraca.'); }
      if (e.EventName === 'AtakhanKill') fala(deles ? 'O time inimigo fez o Atakhan. Joga junto e com calma.' : 'O Atakhan é nosso! Aproveita e procura a luta.');
      if (e.EventName === 'TurretKilled') { const m = /T(1|2|Order|Chaos)_/i.exec(String(e.TurretKilled || '')), minha = m && (/1|order/i.test(m[1]) ? 'ORDER' : 'CHAOS') === p.eu.time; if (minha && novo) diz('objetivos', 'torre', 54, 'O time inimigo derrubou uma torre sua. Cuidado com esse lado do mapa.', 90); }
      if (e.EventName === 'HordeKill') { const l = this.larvas, n = ++l.total; if (dono) l[deles ? 'eles' : 'nos']++; if (n >= 3) this.obj.larvas = null; fala(deles ? (n >= 3 ? (l.eles >= 3 ? 'O time inimigo fez as três larvas. Eles vão bater forte nas torres, não deixa a sua sozinha.' : 'O time inimigo fez a última larva.') : n === 2 ? 'O time inimigo fez mais uma larva. Ainda falta uma, corre!' : 'O time inimigo fez a primeira larva. Corre que dá tempo de fazer as próximas!') : n >= 3 ? 'Larvas feitas. Agora aproveita e bate na torre.' : 'Boa, larva nossa. Pega as próximas!'); }
    }
    if (this.obj.larvas && p.seg > 885) this.obj.larvas = null; if (this.obj.arauto && p.seg > 1185) this.obj.arauto = null;
    const nomes = { dragao: 'Dragão', larvas: 'Larvas do Vazio', arauto: 'Arauto', barao: 'Barão', anciao: 'Dragão Ancião' };
    return Object.entries(this.obj).filter(([, t]) => t != null).map(([k, t]) => ({ id: k, nome: nomes[k], em: Math.round(t - p.seg), vivo: p.seg >= t })).sort((a, b) => a.em - b.em);
  }

  // Quem fez o objetivo. Contra bots o nome do evento pode vir de outro jeito, por isso comparo todos os nomes conhecidos.
  quem(p, e) { const l = [p.eu, ...p.aliados, ...p.inimigos], acha = (n) => n && (l.find((j) => (j.apelidos || [j.nome]).some((a) => a === n || a === String(n).split('#')[0])) || l.find((j) => String(n).replace(/ Bot$/i, '') === (j.apelidos || []).at(-1))); return acha(e.KillerName) || (e.Assisters || []).map(acha).find(Boolean) || null; }
  // Dica de cada morte: por que aconteceu e o que fazer na volta.
  dicaMorte(p, rec, obj) {
    const eu = p.eu, e = [...p.eventos].reverse().find((x) => x.EventName === 'ChampionKill' && p.seg - (x.EventTime || 0) < 25 && (eu.apelidos || [eu.nome]).slice(0, -1).includes(x.VictimName)), j = e && this.quem(p, { KillerName: e.KillerName }), c = j && j.time !== eu.time && this.motor.campeao(j.campeao); let a = null;
    if (c) { const n = (this.algoz[c.nome] = (this.algoz[c.nome] || 0) + 1), ajuda = (e.Assisters || []).length; a = n >= 3 ? `${c.nome} já te matou ${n} vezes. Espera ajuda antes de enfrentar de novo.` : ajuda >= 2 ? `Foram ${ajuda + 1} em cima de você. Só avança quando souber onde eles estão.` : j.kills - j.mortes >= 4 ? `${c.nome} está forte. Não luta sozinho contra ele.` : `${c.nome} te pegou. ${como(c, rec && rec.time)}.`; }
    else if (e && /turret/i.test(e.KillerName)) a = 'A torre te pegou. Só entra com a sua leva na frente.';
    const o = obj.find((x) => (x.vivo ? ['dragao', 'barao', 'larvas', 'anciao'].includes(x.id) && x.em > -60 : x.em <= 70)), x = rec && rec.proximo && rec.proximo.compra; const b = o ? (o.vivo ? `${o.nome} está no mapa, volta com o time.` : `${o.nome} em ${dezena(o.em)}, volta direto para lá.`) : x && x.fecha ? `Já dá para fechar ${rec.proximo.nome}.` : x && x.agora && x.agora[0] ? `Aproveita e compra ${x.agora[0].nome}.` : null;
    return [a || this.frase('morte'), b].filter(Boolean).join(' ');
  }
  // Frases que se repetem em toda partida, para a voz da ElevenLabs deixar prontas.
  fixas() { const s = this.cfg.tom === 'leve' ? 1 : 0; return [...F.mapa[s].map((x) => [x, 'mapa']), ['O time inimigo fez a primeira larva. Corre que dá tempo de fazer as próximas!', 'inimigo_obj'], ['O time inimigo fez mais uma larva. Ainda falta uma, corre!', 'inimigo_obj'], ['O time inimigo fez o primeiro dragão. O próximo vem em 5 minutos, chega antes.', 'inimigo_obj'], ['O time inimigo fez o Barão. Segura as torres e não luta longe da base.', 'inimigo_obj']]; }

  // Recebe a leitura e devolve { rec, objetivos, falas }. No máximo uma fala por vez.
  passo(p) {
    const min = p.seg / 60, eu = p.eu, ant = this.ant, novas = []; const diz = (mod, tipo, pri, texto, espera = 60) => { if (this.ligado(mod) && p.seg - (this.quando[tipo] ?? -999) >= espera && !this.fila.some((f) => f.tipo === tipo)) this.fila.push({ mod, tipo, pri, texto, ate: p.seg + (pri >= 80 ? 40 : 20) }); };
    if (!this.inicio) this.inicio = p.seg;
    const classico = ['CLASSIC', 'PRACTICETOOL'].includes(p.modo); const obj = classico ? this.objetivos(p, diz) : [];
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
    if (classico) { const g = this.palpite.passo(p, obj, (a, e) => this.quem(a, e)); if (g) diz('palpite', 'palpite', 82, g.texto, 0); }
    if (ant) {
      if (eu.morto && !ant.eu.morto) diz('abates', 'morte', 84, this.dicaMorte(p, rec, obj), 0);
      else if (eu.kills > ant.eu.kills) diz('abates', 'abate', 60, eu.kills - ant.eu.kills > 1 ? 'Dois de uma vez! Aproveita e pega um objetivo.' : this.frase('abate'), 45);
      const sup = eu.posicao === 'UTILITY'; if (!sup && min >= 6 && eu.cs / min < 4.9 && classico) diz('farm', 'farm', 35, `Você está com ${(eu.cs / min).toFixed(1).replace('.', ',')} de farm por minuto. Tenta não perder a próxima leva.`, 300);
      if (p.seg >= 90 && this.ligado('mapa') && p.seg - (this.quando.mapa ?? 60) >= 30 && !this.fila.some((f) => f.tipo === 'mapa')) diz('mapa', 'mapa', 10, this.frase('mapa'), 30);
    }
    const inib = classico ? inibidores(p) : [], build = this.motor.builds && this.motor.builds.de(eu.campeao, eu.posicao), comp = comparar(p, this.motor, this.normal && this.normal(eu.posicao)); this.comp = comp;
    if (classico) for (const x of inib) { const k = 'ib' + x.id + x.volta; if (x.em <= 30 && x.em > 10 && !this.avisado[k]) { this.avisado[k] = 1; diz('objetivos', 'inib' + x.id, 66, x.meu ? `O inibidor ${ONDE[x.rota]} de vocês volta em ${dezena(x.em)}.` : `O inibidor ${ONDE[x.rota]} deles volta em ${dezena(x.em)}. Aproveita agora.`, 0); } }
    this.ant = p; this.rec = rec; this.obj_ = obj;
    this.fila = this.fila.filter((f) => f.ate >= p.seg).sort((a, b) => b.pri - a.pri);
    const f = this.fila[0]; const pausa = f && f.pri >= 88 ? 3 : f && (f.pri >= 80 || f.tipo === 'mapa') ? 7 : f && f.pri >= 50 ? 14 : 30;
    if (f && p.seg - this.ultimaFala >= pausa) { this.fila.shift(); this.ultimaFala = p.seg; this.quando[f.tipo] = p.seg; novas.push({ texto: f.texto, tipo: f.tipo, mod: f.mod, fura: f.pri >= 84, seg: Math.round(p.seg) }); }
    return { rec, objetivos: obj, selva, falas: novas, comp, hab: habilidade(build && build.ordem, eu.hab, eu.nivel, eu.campeao), mapa: classico ? { objetivos: noMapa(obj), inib } : null };
  }
  dica(o) { return { dragao: 'Arruma a rota e já chega com visão.', larvas: 'Se a rota de cima estiver na frente, vai junto.', arauto: 'Bom para abrir a primeira torre.', barao: 'Limpa a visão deles antes.', anciao: 'Esse decide o jogo, não chega atrasado.' }[o.id]; }
  abertura() { const v = this.cfg.onze && this.cfg.onze.ligado ? null : VOZES[this.cfg.voz]; return v && v.frases ? v.frases.time[Math.floor(Math.random() * v.frases.time.length)] + ' ' : ''; }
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
