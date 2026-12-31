'use strict';
let posLista = 'mid', vistaPerfil = ''; const FAIXA = ['S+', 'S', 'A', 'B', 'C', 'D'], nomeC = (id) => (CAMP.find((c) => c.id === id) || {}).nome || id, dc = (n) => String(n).replace('.', ',');
const FEIT = { 1: ['Purificar', 'SummonerBoost'], 3: ['Exaustão', 'SummonerExhaust'], 4: ['Flash', 'SummonerFlash'], 6: ['Fantasma', 'SummonerHaste'], 7: ['Curar', 'SummonerHeal'], 11: ['Golpear', 'SummonerSmite'], 12: ['Teleporte', 'SummonerTeleport'], 14: ['Incendiar', 'SummonerDot'], 21: ['Barreira', 'SummonerBarrier'] };
const icFeit = (id) => (FEIT[id] ? `<img alt="" src="${DD}${PATCH}/img/spell/${FEIT[id][1]}.png">` : '');
// O que já foi colocado no cliente além das runas.
function faixaPreparo() {
  const p = E.preparo; if (!p || !(p.feiticos || p.itens)) return ''; const f = p.feiticos, i = p.itens;
  return `<div class="jun prep">${f ? `<span class="op ${f.erro ? '' : 'on'}">${(f.ids || []).map(icFeit).join('')}<span><b>${(f.ids || []).map((x) => (FEIT[x] || ['Feitiço'])[0]).join(' e ') || 'Feitiços'}</b><small>${f.erro ? esc(f.erro) : f.seu ? 'sua escolha' : 'já no cliente'}</small></span></span>` : ''}${i ? `<span class="op ${i.erro ? '' : 'on'}"><span><b>Itens na loja</b><small>${i.erro ? esc(i.erro) : i.contra ? 'montados contra este time' : 'build do patch'}</small></span></span>` : ''}</div>`;
}
function dicasSelecao() {
  const d = E.dicas; if (!d) return ''; const l = (t, x, on) => `<div class="bl ${on ? 'agora' : ''}"><h3>${t}</h3><div class="sug">${x.map((c) => `<div>${icCamp(c.id, c.nome)}<b>${esc(c.nome)}</b><small>${esc(c.porque)}</small></div>`).join('')}</div></div>`;
  return `<div class="times dicas">${l(`Boas escolhas para ${{ top: 'o topo', jungle: 'a selva', mid: 'o meio', adc: 'atirador', support: 'suporte' }[d.pos]}`, d.escolhas.slice(0, 4), !d.banindo)}${l('Vale banir', d.bans.slice(0, 4), d.banindo)}</div>`;
}
function telaCampeoes() {
  const f = E.forca || {}, l = (f.lista || {})[posLista] || [], p = (x) => Math.round(x * 100) + '%'; vistaRunas = JSON.stringify(E.runas) + JSON.stringify(E.preparo);
  return `<section class="pag"><h1>Campeões do patch</h1><p>Os mais fortes de cada rota nas ranqueadas, segundo o OP.GG de ${esc(String(f.data || '').split('-').reverse().join('/'))}.</p><div class="seg" style="margin-bottom:12px">${Object.entries(LUGAR).map(([k, n]) => `<button data-faixa="${k}" class="${k === posLista ? 'on' : ''}">${n}</button>`).join('')}</div>
  <div class="tl"><div class="tr0"><span></span><span>Campeão</span><span>Vitória</span><span>Escolha</span><span>Banimento</span><span></span></div>${l.map((x) => `<div class="tr1"><i class="fx f${x.faixa}">${FAIXA[x.faixa] || 'D'}</i><span class="cc">${icCamp(x.id, nomeC(x.id))}<b>${esc(nomeC(x.id))}</b></span><span>${p(x.vit)}</span><span>${p(x.esc)}</span><span>${p(x.ban)}</span>${E.fase === 'selecao' ? '<span></span>' : `<button class="leve" data-montar="${x.id}">Montar runas</button>`}</div>`).join('')}</div></section>`;
}
// Partida: você contra o rival de rota
function ladoComparar() {
  const c = E.comp; if (!c) return ''; const s = (n) => `<b class="${n >= 0 ? 'vit' : 'der'}">${n >= 0 ? '+' : '−'}${ouro(Math.abs(n))}</b>`, li = (n, v) => `<div class="ob"><span>${n}</span>${v}</div>`;
  return `<h3>Você na partida</h3>${E.hab && E.hab.proxima ? li(E.hab.livres ? 'Suba agora' : 'Próxima habilidade', `<b>${E.hab.proxima}</b>`) : ''}${c.rival ? li(`Itens contra ${esc(c.rival.nome)}`, s(c.rival.itens)) : ''}${c.time != null ? li('Itens do time', s(c.time)) : ''}${li('Farm por minuto', `<b>${dc(c.farm)}${c.rival ? ` x ${dc(c.rival.farm)}` : ''}</b>`)}${c.normal ? li('Seu normal', `<b>${dc(c.normal.farm)}</b>`) : ''}`;
}
// Depois da partida
function tabelaFinal(h) {
  const c = h.comp; if (!c) return ''; const r = c.rival, min = h.seg / 60, vis = (v) => dc((v / min).toFixed(1)), L = (n, eu, ele, nor, melhor) => `<tr><th>${n}</th><td class="${melhor == null ? '' : melhor ? 'vit' : 'der'}">${eu}</td>${r ? `<td>${ele}</td>` : ''}${c.normal ? `<td>${nor}</td>` : ''}</tr>`;
  return `<table class="fim"><tr><td></td><td>Você</td>${r ? `<td>${esc(r.nome)}</td>` : ''}${c.normal ? '<td>Seu normal</td>' : ''}</tr>${L('Farm por minuto', dc(h.csMin), r && dc(r.farm), c.normal && dc(c.normal.farm), r ? h.csMin >= r.farm : null)}${L('Ouro em itens', ouro(c.eu), r && ouro(r.valor), '', r ? c.eu >= r.valor : null)}${L('Visão por minuto', vis(h.visao), r && vis(r.visao || 0), c.normal && dc(c.normal.visao.toFixed(1)), r ? h.visao >= r.visao : null)}${L('Abates, mortes e assistências', h.kda.join('/'), r && r.kda.join('/'), '', null)}${c.participacao == null ? '' : L('Participação nos abates', Math.round(c.participacao * 100) + '%', '', '', null)}</table>`;
}
function telaPerfil() {
  const p = E.perfil; if (!p || !p.lista.length) return ''; const l = p.lista.slice(0, 10), v = l.filter((x) => x.venceu).length;
  return `<div class="bl perf"><div class="jun"><h3>${p.elo ? `${esc(p.elo.texto)}, ${p.elo.pdl} PDL` : 'Sem elo nesta temporada'}</h3><span class="dito">${v} vitória${v === 1 ? '' : 's'} nas últimas ${l.length}</span></div><div class="ult10">${l.map((x) => `<div class="${x.venceu ? 'ganhou' : 'perdeu'}">${icCamp(x.campeao, nomeC(x.campeao))}<b>${x.kda.join('/')}</b><small>${dc(x.csMin)} farm</small></div>`).join('')}</div></div>`;
}
