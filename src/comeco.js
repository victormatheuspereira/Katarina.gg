'use strict';
// Diz quando a partida começou de verdade. Na tela de carregamento o LoL já responde, com o relógio parado perto do zero.
class Comeco {
  constructor() { this.zerar(); }
  zerar() { this.foi = false; this.ant = null; this.passos = 0; }
  // seg: relógio do jogo; eventos: lista da API. Devolve true só com o relógio andando e o jogo na tela.
  passo(seg, eventos = []) {
    if (this.foi && seg < this.ant - 5) this.zerar(); // outra partida
    const andou = this.ant !== null && seg > this.ant + .2, primeira = this.ant === null; this.passos = andou ? this.passos + 1 : this.foi ? this.passos : 0; this.ant = seg;
    if (this.foi) return true; // pausa não volta para o carregamento
    const inicio = eventos.some((e) => e.EventName === 'GameStart');
    // App aberto no meio da partida: já entra. Senão, duas leituras seguidas andando e o aviso de início do LoL (ou 15 s de jogo, se ele faltar).
    this.foi = (primeira && seg >= 60) || (this.passos >= 2 && seg >= 1 && (inicio || seg >= 15)); return this.foi;
  }
}
module.exports = { Comeco };
