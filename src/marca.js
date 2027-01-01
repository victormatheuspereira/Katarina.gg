'use strict';
/* O nome do app sai daqui e de package.json (productName). ANTIGOS reconhece o que as versões anteriores gravaram no cliente do LoL e no computador.
 * Nas páginas de runas e itens o nome vem com dois pontos ("DIANA: Ahri"), para nunca confundir com uma página que o jogador fez para a campeã Diana. */
const NOME = 'DIANA', ANTIGOS = ['katarina.gg', 'LOL Coach'], MARCA = NOME + ':';
module.exports = { NOME, ANTIGOS, MARCA, nosso: (t) => [MARCA, ...ANTIGOS].some((n) => String(t || '').startsWith(n)) };
