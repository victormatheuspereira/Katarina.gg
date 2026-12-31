'use strict';
/* Mover e redimensionar o painel de itens dentro do jogo. A conta usa só a posição do mouse, sem o arrasto do sistema, que traria o app para a frente do LoL.
 * A janela tem 356 x 460 no tamanho 1; o cartão tem 300 de largura e fica a 46 da esquerda e a 6 do topo. */
const LARG = 356, ALT = 460, CARTAO = { x: 46, y: 6, w: 300 }, MIN = 0.6, MAX = 1.8;
const limite = (v, a, b) => Math.max(a, Math.min(Math.max(a, b), v)), escalaDe = (v) => (Number(v) > 0 ? limite(Number(v), MIN, MAX) : 1);
// ini: { x, y } da janela, escala, alto do cartão no tamanho 1. dx e dy: quanto o mouse andou. tela: limites do monitor.
function arrastar(tipo, ini, dx, dy, tela) {
  const s0 = ini.escala, c = { x: ini.x + CARTAO.x * s0, y: ini.y + CARTAO.y * s0, w: CARTAO.w * s0, h: ini.alto * s0 }; let s = s0, x = c.x, y = c.y;
  if (tipo === 'mover') { x += dx; y += dy; } else {
    const o = tipo.includes('o') ? -1 : 1, n = tipo.includes('n') ? -1 : 1; // 'no', 'ne', 'so', 'se': o canto oposto fica parado
    s = limite(s0 * (1 + (o * dx * c.w + n * dy * c.h) / (c.w * c.w + c.h * c.h)), MIN, MAX); if (o < 0) x += (s0 - s) * CARTAO.w; if (n < 0) y += (s0 - s) * ini.alto;
  }
  if (tela) { x = limite(x, tela.x, tela.x + tela.width - CARTAO.w * s); y = limite(y, tela.y, tela.y + tela.height - ini.alto * s); }
  return { escala: s, x: Math.round(x - CARTAO.x * s), y: Math.round(y - CARTAO.y * s), width: Math.round(LARG * s), height: Math.round(ALT * s) };
}
module.exports = { arrastar, escalaDe, LARG, ALT };
