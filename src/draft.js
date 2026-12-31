'use strict';
// O coach na seleção de campeões, só por voz: o que banir, quem deve ser o seu rival e que tipo de dano vem do outro lado.
// Usa só o que já está visível na tela de seleção. Não identifica jogadores.
const cento = (t) => String(t).replace(/(\d)%/g, '$1 por cento');
class Draft {
  constructor(nomeDe) { this.nomeDe = nomeDe; this.zerar(); }
  zerar() { this.baniu = false; this.rival = null; this.visto = null; this.trocas = 0; this.dano = false; this.frente = false; }
  // s: seleção; d: sugestões do patch; rivais: [{ id, p }] em ordem de chance; analise: retrato dos times; duelo: 'ruim', 'bom' ou null.
  passo(s, { dicas, rivais = [], analise, duelo } = {}) {
    if (!s || s.aram) return []; const l = [], diz = (texto) => l.push({ texto: cento(texto), tipo: 'time', mod: 'selecao' });
    if (s.banindo && !this.baniu && dicas && dicas.bans[0]) { this.baniu = true; const b = dicas.bans[0]; diz(`Hora de banir! Minha sugestão é ${b.nome}, ${/^vence/.test(b.porque) ? 'que ' + b.porque : b.porque + ' das partidas'}.`); }
    const r = rivais[0], certo = r && r.p >= .55 ? r.id : null;
    // Só fala quando o mesmo palpite aparece em duas leituras seguidas, e corrige no máximo duas vezes.
    if (certo && certo === this.visto && certo !== this.rival && this.trocas < 3) {
      const antes = this.rival, n = this.nomeDe(certo), pct = Math.min(95, Math.round(r.p * 20) * 5); this.rival = certo; this.trocas++;
      diz(`${antes ? `Mudei o palpite: seu rival de rota deve ser ${n}` : `Seu rival de rota deve ser ${n}`}, com ${pct}% de certeza.${duelo === 'ruim' ? ' É um confronto difícil, então joga com calma no começo.' : duelo === 'bom' ? ' Esse confronto é bom para você!' : ''}`);
    }
    this.visto = certo;
    if (!this.dano && s.inimigos.length === 5 && analise) { this.dano = true; const m = analise.magInimigo; if (m >= .65) diz('O time deles tem muito dano mágico. Vale pensar em resistência mágica.'); else if (m <= .3) diz('O time deles é quase todo de dano físico. Armadura vai valer muito.'); }
    if (!this.frente && !s.fechado && analise && analise.faltaTanque && s.aliados.length === 4) { this.frente = true; diz('Seu time está sem ninguém para aguentar na frente. Se você joga bem com um tanque, é uma boa hora.'); }
    return l;
  }
}
module.exports = { Draft };
