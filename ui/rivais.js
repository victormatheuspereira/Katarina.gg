'use strict';
// Fileira dos dois times, com a arte de carregamento de cada campeão.
const LUGAR = { top: 'Topo', jungle: 'Selva', mid: 'Meio', adc: 'Atirador', support: 'Suporte' };
const pontos = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' mi' : n >= 1000 ? Math.round(n / 1000) + ' mil' : String(n));
const ROTA_IC = { top: 'M4 4h12l-3 3H7v6l-3 3z', jungle: 'M10 3c-2 3-2 5 0 9 2-4 2-6 0-9zM4 6c1 5 3 8 6 11 3-3 5-6 6-11-3 2-5 5-6 9-1-4-3-7-6-9z', mid: 'M4 13L13 4h3v3l-9 9H4z', adc: 'M16 16H4l3-3h6V7l3-3z', support: 'M10 3l3 3-3 3-3-3zM2 7h5l2 3-2 1zM18 7h-5l-2 3 2 1zM10 10l2 6-2 2-2-2z' };
const selo = (c, t) => `<span class="sl ${c}">${t}</span>`;
function cartaoRival(x, clica) {
  const u = x.ultimas || [], v = u.filter(Boolean).length, e = x.elo, tag = clica && x.puuid ? 'button' : 'article', quieto = x.sem || x.bot || x.oculto || x.carregando;
  const nome = x.sem ? x.sem : x.bot ? 'Bot' : x.oculto ? 'Nome oculto' : x.nome ? `${esc(x.nome)} <em>#${esc(x.tag)}</em>` : x.carregando ? 'Pesquisando' : 'Jogador';
  return `<${tag} ${tag === 'button' ? `data-conta="${esc(x.puuid)}" title="Ver perfil"` : ''} class="rv t-${e ? e.tier : 'NADA'} ${x.meuRival ? 'rival1' : x.eu ? 'eu1' : ''}"><span class="rv-a" style="background-image:url('${DD}img/champion/loading/${esc(x.campeao)}_0.jpg')"></span>
  ${x.pos ? `<span class="rv-r"><svg viewBox="0 0 20 20"><path d="${ROTA_IC[x.pos]}"/></svg>${LUGAR[x.pos]}</span>` : ''}${x.meuRival ? '<span class="rv-q">Seu rival</span>' : x.eu ? '<span class="rv-q">Você</span>' : ''}
  <span class="rv-i"><span class="rv-t"><b>${esc(x.nomeCampeao || x.campeao)}</b>${x.agora ? `<span class="rv-k"><b>${x.agora.kda.join('/')}</b><small>nível ${x.agora.nivel}</small></span>` : ''}</span><span class="rv-n">${nome}</span>${quieto ? '' : `
  <span class="rv-e">${e ? `<img alt="" src="elos/${e.tier.toLowerCase()}.webp">` : '<i></i>'}<span><b>${e ? esc(e.texto) : x.semElo ? 'Sem elo' : 'Elo não encontrado'}</b>${e ? `<small>${e.pdl} PDL${e.fila === 'Flex' ? ' na Flex' : ''}${e.d ? `, ${Math.round(e.v / (e.v + e.d) * 100)}%` : ''}</small>` : ''}</span></span>
  <span class="rv-u" role="img" aria-label="Últimas ${u.length}: ${v} vitórias e ${u.length - v} derrotas">${u.length ? u.slice().reverse().map((w) => `<i class="${w ? 'v' : 'd'}"></i>`).join('') + `<small>${v}V ${u.length - v}D</small>` : '<small>Sem partidas recentes</small>'}</span>
  <span class="rv-m">${x.maestria ? (x.maestria.pontos ? `<b>${pontos(x.maestria.pontos)}</b> de maestria` : 'Primeira vez com o campeão') : 'Maestria não encontrada'}</span>
  <span class="rv-s">${x.main === 'main' ? selo('ouro', 'No main') : x.main === 'conhece' ? selo('', `${x.maestria.lugar}º campeão`) : x.main === 'fora' ? selo('fora', 'Fora do main') : ''}${x.naRota === true ? selo('azul', 'Rota main') : x.naRota === false ? selo('fora', `Main ${LUGAR[x.rota.pos]}`) : ''}</span>`}</span></${tag}>`;
}
const cartoesRivais = (l, clica) => [true, false].map((az) => l.filter((x) => x.azul === az)).filter((t) => t.length).map((t) => `<section class="time"><h2 class="${t[0].lado}">${t[0].lado === 'meu' ? 'Seu time' : 'Time deles'}</h2><div class="rvs">${t.map((x) => cartaoRival(x, clica)).join('')}</div></section>`).join('');
