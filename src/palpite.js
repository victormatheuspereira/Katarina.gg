'use strict';
// Palpite: o jogo só conta um objetivo depois que ele cai. Aqui juntamos sinais do placar para avisar antes, sempre dizendo que é um palpite.
const ALVOS = { dragao: { rio: 'de baixo', nome: 'no dragão', min: 2 }, larvas: { rio: 'de cima', nome: 'nas larvas', min: 2 }, arauto: { rio: 'de cima', nome: 'no Arauto', min: 2 }, barao: { rio: 'de cima', nome: 'no Barão', min: 3 }, anciao: { rio: 'de baixo', nome: 'no Ancião', min: 3 } };
const PERTO = { dragao: ['BOTTOM', 'UTILITY', 'MIDDLE'], anciao: ['BOTTOM', 'UTILITY', 'MIDDLE'], larvas: ['TOP', 'MIDDLE'], arauto: ['TOP', 'MIDDLE'], barao: ['TOP', 'MIDDLE'] };
class Palpite {
  constructor() { this.ditos = {}; this.ultimo = -999; this.farm = null; }
  passo(p, obj, quem) {
    const cac = p.inimigos.find((j) => j.posicao === 'JUNGLE'), nosso = [p.eu, ...p.aliados].find((j) => j.posicao === 'JUNGLE'); if (cac && (!this.farm || this.farm.cs !== cac.cs || cac.morto)) this.farm = { cs: cac.cs, em: p.seg };
    if (p.inimigos.length < 3 || p.seg - this.ultimo < 120) return null; const vivosE = p.inimigos.filter((j) => !j.morto).length, mortosN = [p.eu, ...p.aliados].filter((j) => j.morto), vant = vivosE - (1 + p.aliados.length - mortosN.length);
    // A última luta diz em que parte do mapa o caçador deles estava.
    const lutas = p.eventos.filter((e) => e.EventName === 'ChampionKill' && p.seg - (e.EventTime || 0) < 30), visto = cac && lutas.some((e) => [e.KillerName, e.VictimName, ...(e.Assisters || [])].some((n) => quem(p, { KillerName: n }) === cac));
    for (const o of obj) {
      const a = ALVOS[o.id]; if (!a || !o.vivo || o.em > -15 || vivosE < a.min || (this.ditos[o.id] && this.ditos[o.id].nasceu === p.seg + o.em && this.ditos[o.id].n >= 2)) continue; if (cac && cac.morto && !['barao', 'anciao'].includes(o.id)) continue;
      const perto = mortosN.filter((j) => PERTO[o.id].includes(j.posicao)).length, cacCaido = !!(nosso && nosso.morto && cac && !cac.morto), sumido = !!cac && !cac.morto && !visto && p.seg - (this.farm || {}).em >= 50, grande = o.id === 'barao' || o.id === 'anciao';
      const nota = (cacCaido ? 2 : 0) + (vant >= 3 ? 3 : vant >= 2 ? 2 : 0) + (perto >= 2 ? 1 : 0) + (sumido ? 1 : 0); if (nota < 3 || (grande && vant < 2)) continue;
      const porque = vant >= 2 ? `Eles têm ${vant} a mais vivos` : nosso === p.eu ? 'Você caiu e o caçador deles está livre' : 'Seu caçador caiu e o deles está livre';
      const d = this.ditos[o.id], nasceu = p.seg + o.em; this.ditos[o.id] = d && d.nasceu === nasceu ? { nasceu, n: d.n + 1 } : { nasceu, n: 1 }; this.ultimo = p.seg;
      return { id: o.id, nota, texto: `Palpite meu: eles podem estar ${a.nome}. ${porque}. ${p.eu.morto ? `Avisa o time para olhar o rio ${a.rio}.` : `Olha o rio ${a.rio} antes de avançar.`}` };
    }
    return null;
  }
}
module.exports = { Palpite };
