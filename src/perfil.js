'use strict';
// Perfil curto de cada inimigo, para ser ouvido: o que ele é, o que está fazendo e como jogar contra.
const COMO = { tank: 'não gasta tudo nele, bate em quem está atrás', assassin: 'guarda sua fuga e não anda sozinho', mage: 'desvia da primeira habilidade e avança enquanto ela recarrega', marksman: 'é frágil, vira o primeiro alvo na luta', fighter: 'é forte de perto, então mantém distância e não estica a troca', support: 'castiga quando ele errar a habilidade principal' };
const TIPO = { tank: 'tanque', assassin: 'assassino', mage: 'mago', marksman: 'atirador', fighter: 'lutador', support: 'suporte' };
function perfil(c, j, time) {
  if (!c) return null; const tq = time && time.tanques.includes(c.nome), papel = tq ? 'tank' : c.papeis[0], tr = []; tr.push(j && j.mag != null ? (j.mag >= .6 ? 'dano mágico' : j.mag <= .35 ? 'dano físico' : 'dano misturado') : c.dano === 'Magic' ? 'dano mágico' : c.dano === 'Mixed' ? 'dano misturado' : 'dano físico');
  if (c.cc >= 3) tr.push('muito controle'); if (time && time.curandeiros.includes(c.nome)) tr.push('cura forte'); const k = j && j.kda, forte = k && k[0] - k[1] >= 3, fraco = k && k[1] - k[0] >= 3;
  return `${c.nome}, ${TIPO[papel] || 'lutador'}, ${tr.join(', ').replace(/, ([^,]*)$/, ' e $1')}. ${tq && c.papeis[0] !== 'tank' ? 'Foi de tanque nesta partida. ' : ''}${forte ? `Está forte, com ${k[0]} abates. ` : fraco ? 'Está atrás na partida, dá para pressionar. ' : ''}${(COMO[papel] || COMO.fighter).replace(/^./, (x) => x.toUpperCase())}.`;
}
// Uma frase sobre como jogar contra, para quando ele acabou de te matar.
const como = (c, time) => (COMO[time && time.tanques.includes(c.nome) ? 'tank' : c.papeis[0]] || COMO.fighter).replace(/^./, (x) => x.toUpperCase());
module.exports = { perfil, como, TIPO };
