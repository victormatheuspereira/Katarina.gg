'use strict';
/* Vozes de IA (modelo Kokoro, licença Apache 2.0), rodando no próprio computador. As de personagem são criações nossas,
 * feitas com efeitos sobre as vozes base; nenhuma imita a voz de um campeão ou de um dublador. */
const VOZES = {
  dora: { grupo: 'Feminina', nome: 'Dora', desc: 'Clara e calma', sid: 42 },
  dorarapida: { grupo: 'Feminina', nome: 'Lia', desc: 'Mais jovem e animada', sid: 42, tom: 1.09 },
  alex: { grupo: 'Masculina', nome: 'Alex', desc: 'Firme e direto', sid: 43 },
  santa: { grupo: 'Masculina', nome: 'Caio', desc: 'Encorpada, de narrador', sid: 44 },
  guardiao: { grupo: 'Personagem', nome: 'Guardião', desc: 'Cavaleiro de voz grave, dentro da armadura', sid: 44, tom: .86, eco: .28, sala: .5, frases: { time: 'Escudo erguido.', abate: 'Um inimigo a menos. Avance e tome a torre.', morte: 'Levante a cabeça. A próxima luta é nossa.', mapa: 'Vigie o mapa.' }, modo: 'um cavaleiro honrado e protetor' },
  feiticeira: { grupo: 'Personagem', nome: 'Feiticeira', desc: 'Misteriosa, com eco de feitiço', sid: 42, tom: .92, eco: .4, sala: 1.4, frases: { time: 'As cartas já falaram.', abate: 'Previsível. Agora pegue um objetivo.', morte: 'O destino dá outra chance. Volte com calma.', mapa: 'O mapa esconde alguém. Olhe.' }, modo: 'uma feiticeira misteriosa e elegante' },
  fera: { grupo: 'Personagem', nome: 'Fera', desc: 'Criatura rouca das profundezas', sid: 43, tom: .72, rouco: .35, eco: .12, sala: .4, frases: { time: 'Sinto o cheiro deles.', abate: 'Presa abatida. Agora a torre.', morte: 'A caçada continua. Volta com fome.', mapa: 'Fareja o mapa.' }, modo: 'uma fera caçadora, de frases curtas' },
  duende: { grupo: 'Personagem', nome: 'Duende', desc: 'Pequeno, rápido e debochado', sid: 42, tom: 1.34, rapido: 1.06, frases: { time: 'Ihu, vamos aprontar!', abate: 'Há! Caiu direitinho. Corre para a torre!', morte: 'Opa! Finge que foi de propósito.', mapa: 'Espia o mapa, espia!' }, modo: 'um duende travesso e engraçado' },
  automato: { grupo: 'Personagem', nome: 'Autômato', desc: 'Máquina hextec, fala metálica', sid: 43, tom: .97, metal: .55, eco: .1, sala: .2, frases: { time: 'Análise concluída.', abate: 'Alvo eliminado. Próxima tarefa, torre.', morte: 'Reiniciando sistemas. Aguarde o retorno.', mapa: 'Alerta. Verificar mapa.' }, modo: 'uma máquina lógica e precisa' },
};
module.exports = { VOZES };
