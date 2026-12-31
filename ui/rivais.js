'use strict';
// Fileira dos dois times, com a arte de carregamento de cada campeão.
const LUGAR = { top: 'Topo', jungle: 'Selva', mid: 'Meio', adc: 'Atirador', support: 'Suporte' };
const pontos = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' mi' : n >= 1000 ? Math.round(n / 1000) + ' mil' : String(n));
function cartaoRival(x) {
  const u = x.ultimas || [], v = u.filter(Boolean).length, selo = (c, t) => `<span class="selo ${c}">${t}</span>`, abre = `<article class="rv ${x.meuRival ? 'rival1' : x.eu ? 'eu1' : ''}" style="background-image:url('${DD}img/champion/loading/${esc(x.campeao)}_0.jpg')"><div class="rv-i">`;
  const nome = x.bot ? 'Bot' : x.oculto ? 'Nome oculto' : x.nome ? `${esc(x.nome)}<em>#${esc(x.tag)}</em>` : x.carregando ? 'Pesquisando' : 'Jogador', topo = `<div class="rv-t"><b>${esc(x.nomeCampeao || x.campeao)}</b><small>${LUGAR[x.pos] || ''}${x.meuRival ? ', contra você' : x.eu ? ', você' : ''}</small></div><p class="rv-n">${nome}</p>`;
  if (x.bot || x.oculto || x.carregando) return `${abre}${topo}</div></article>`;
  return `${abre}${topo}<div class="elo t-${x.elo ? x.elo.tier : 'NADA'}"><b>${x.elo ? esc(x.elo.texto) : x.semElo ? 'Sem elo' : 'Elo não encontrado'}</b>${x.elo ? `<small>${x.elo.pdl} PDL${x.elo.fila === 'Flex' ? ' na Flex' : ''}${x.elo.d ? `, ${Math.round(x.elo.v / (x.elo.v + x.elo.d) * 100)}% de vitórias` : ''}</small>` : ''}</div>
  <div class="ult" role="img" aria-label="Últimas ${u.length}: ${v} vitórias e ${u.length - v} derrotas">${u.length ? u.slice().reverse().map((w) => `<i class="${w ? 'v' : 'd'}"></i>`).join('') + `<span>${v}V ${u.length - v}D</span>` : '<span>Sem partidas recentes</span>'}</div>
  <p class="ma">${x.maestria ? (x.maestria.pontos ? `<b>${pontos(x.maestria.pontos)}</b> de maestria` : 'Primeira vez com o campeão') : 'Maestria não encontrada'}</p>
  <div class="selos">${x.main === 'main' ? selo('forte', 'No main') : x.main === 'conhece' ? selo('', `${x.maestria.lugar}º campeão`) : x.main === 'fora' ? selo('fraco', 'Fora do main') : ''}${x.naRota === true ? selo('forte', 'Rota main') : x.naRota === false ? selo('fraco', `Main ${LUGAR[x.rota.pos]}`) : ''}</div></div></article>`;
}
const cartoesRivais = (l) => [true, false].map((az) => l.filter((x) => x.azul === az)).filter((t) => t.length).map((t) => `<section class="time"><h2 class="${t[0].lado}">${t[0].lado === 'meu' ? 'Seu time' : 'Time deles'}</h2><div class="rvs">${t.map(cartaoRival).join('')}</div></section>`).join('');
