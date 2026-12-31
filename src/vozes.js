'use strict';
/* As duas vozes de IA do coach (modelo Kokoro, licença Apache 2.0), rodando no próprio computador. */
const VOZES = {
  dora: { grupo: 'Feminina', nome: 'Dora', desc: 'Animada e próxima', sid: 42 },
  santa: { grupo: 'Masculina', nome: 'Caio', desc: 'Encorpada, de narrador', sid: 44 },
};
// Quem usava uma voz que saiu continua com uma do mesmo gênero.
const ANTIGAS = { alex: 'santa', comandante: 'santa', cavaleiro: 'santa', andarilho: 'santa' };
/* Jeito de cada situação: [ritmo, tom]. Festa sai mais rápida e aguda; na morte, mais lenta e grave. */
const JEITO = { multi: [1.1, 1.05], abate: [1.06, 1.03], ace: [1.1, 1.05], torre_nossa: [1.06, 1.03], inib_nosso: [1.08, 1.04], nosso_obj: [1.06, 1.03], inimigo_obj: [1.08, 1.02], vantagem: [1.08, 1.04], rival: [1.05, 1.02], ult: [1.06, 1.03], fim: [1.03, 1.02], morte: [.93, .98] };
const jeito = (tipo) => JEITO[tipo] || [1, 1];
module.exports = { VOZES, ANTIGAS, jeito };
