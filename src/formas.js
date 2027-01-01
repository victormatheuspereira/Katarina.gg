'use strict';
/* Campeões que escolhem uma forma durante a partida. Hoje é só o Kayn: vermelho (Rhaast, cura e briga longa) ou azul (Assassino das Sombras, mata rápido).
 * A conta junta o time inimigo, a runa principal e a build. Orbes: bater em quem luta de perto enche o vermelho; em quem luta de longe, o azul. */
const RUNA = { 8010: 1.5, 8437: 1.5, 8439: 1, 8465: 1, 8005: .5, 8021: .5, 8112: -1.5, 8128: -1.5, 9923: -1.5, 8369: -1.5, 8230: -.5, 8229: -.5, 8214: -.5 };
const NOME_RUNA = { 8010: 'Conquistador', 8437: 'Aperto dos Mortos-Vivos', 8439: 'Pós-choque', 8465: 'Guardião', 8112: 'Eletrocutar', 8128: 'Colheita Sombria', 9923: 'Chuva de Lâminas', 8369: 'Primeiro Ataque' };
const FORMAS = { Kayn: { vermelho: { rota: 'LUTADOR', nome: 'o vermelho, o Rhaast' }, azul: { rota: 'ASSASSINO', nome: 'o azul, o Assassino das Sombras' } } };
const lista = (l) => l.join(', ').replace(/, ([^,]*)$/, ' e $1');
// rota: a build que a pessoa escolheu na seleção, se escolheu.
function escolherForma(eu, inimigos, motor, rota) {
  const c = motor.campeao(eu.campeao), f = c && FORMAS[c.id]; if (!f) return null; const ini = inimigos.map((j) => motor.campeao(j.campeao)).filter(Boolean); let n = 0;
  const duros = ini.filter((x) => x.papeis[0] === 'tank' || x.resist >= 3), briga = ini.filter((x) => !duros.includes(x) && x.papeis[0] === 'fighter'), moles = ini.filter((x) => !duros.includes(x) && !briga.includes(x)), perto = ini.filter((x) => x.alcance === 'perto'), longe = ini.filter((x) => x.alcance !== 'perto');
  n += duros.length * 1.3 + briga.length * .7 - moles.length * .8 + (perto.length - longe.length) * .3; const r = RUNA[eu.runa] || 0, b = rota === f.vermelho.rota ? 1.5 : rota === f.azul.rota ? -1.5 : 0; n += r + b;
  const cor = n > 0 ? 'vermelho' : 'azul', s = cor === 'vermelho' ? 1 : -1, alvo = cor === 'vermelho' ? perto : longe, por = [];
  if (s > 0 && duros.length) por.push(duros.length > 1 ? `eles têm tanques como ${lista(duros.slice(0, 2).map((x) => x.nome))}` : `eles têm ${duros[0].nome} de tanque`); else if (s > 0 && briga.length) por.push(`eles brigam de perto, com ${lista(briga.slice(0, 2).map((x) => x.nome))}`); else if (s < 0 && moles.length) por.push(`eles têm alvos frágeis como ${lista(moles.slice(0, 2).map((x) => x.nome))}`);
  if (r * s >= 1 && NOME_RUNA[eu.runa]) por.push(`sua runa ${NOME_RUNA[eu.runa]} combina`); if (b * s > 0) por.push('sua build combina');
  if (r * s <= -1 && NOME_RUNA[eu.runa]) por.push(`isso pesa mais que a sua runa ${NOME_RUNA[eu.runa]}`);
  return { cor, nota: n, rota: f[cor].rota, motivos: por, fala: `De ${c.nome}, faz ${f[cor].nome}${por.length ? `: ${por.join(', e ')}` : ''}.${alvo.length ? ` Para encher mais rápido, bate em ${lista(alvo.slice(0, 2).map((x) => x.nome))}.` : ''}${b * s < 0 ? ` Mudei os itens para a build de ${f[cor].rota.toLowerCase()}.` : ''}` };
}
module.exports = { escolherForma, FORMAS };
