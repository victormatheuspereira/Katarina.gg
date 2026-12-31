'use strict';
// O nome do app sai daqui e de package.json (productName). ANTIGO reconhece o que as versões até a 0.1.9 gravaram no cliente e no Mac.
const NOME = 'katarina.gg', ANTIGO = 'LOL Coach';
module.exports = { NOME, ANTIGO, nosso: (t) => [NOME, ANTIGO].some((n) => String(t || '').startsWith(n)) };
