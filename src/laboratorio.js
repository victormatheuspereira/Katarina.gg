'use strict';
// Pool Lab: olha os seus campeões de uma rota, diz o seu estilo, o que falta na lista e monta um roteiro para a seleção.
const PAPEL = { assassin: 'Assassino', mage: 'Mago', fighter: 'Lutador', tank: 'Tanque', marksman: 'Atirador', support: 'Suporte' }, ROTAS = ['top', 'jungle', 'mid', 'adc', 'support'];
const mag = (c) => (c.dano === 'Magic' ? 1 : c.dano === 'Mixed' ? .5 : 0), pc = (x) => Math.round(x * 100);
const tracos = (c) => ({ magico: mag(c), fisico: 1 - mag(c), controle: c.cc / 3, distancia: c.alcance === 'longe' ? 1 : .25, resistencia: (c.resist - 1) / 2 });
function analisar({ partidas, rota, min = 3, lista, campeoes, dificeis }) {
  const rift = partidas.filter((x) => x.mapa === 11 && x.pos && campeoes[x.campeao]), porRota = Object.fromEntries(ROTAS.map((r) => [r, rift.filter((x) => x.pos === r).length])), pos = ROTAS.includes(rota) ? rota : ROTAS.slice().sort((a, b) => porRota[b] - porRota[a])[0], minhas = rift.filter((x) => x.pos === pos), forca = new Map(((lista || {})[pos] || []).map((x) => [x.id, x]));
  const m = new Map(); for (const x of minhas) m.set(x.campeao, [...(m.get(x.campeao) || []), x]);
  const todos = [...m].map(([id, l]) => { const v = l.filter((x) => x.venceu).length, s = (k) => l.reduce((t, x) => t + x.kda[k], 0), f = forca.get(id); return { id, n: l.length, v, vit: v / l.length, kda: s(1) ? +((s(0) + s(2)) / s(1)).toFixed(1) : null, farm: +(l.reduce((t, x) => t + x.csMin, 0) / l.length).toFixed(1), faixa: f ? f.faixa : null, meta: f ? f.vit : null }; }).sort((a, b) => b.n - a.n || b.v - a.v);
  const pool = todos.filter((x) => x.n >= min), base = { pos, porRota, min, n: minhas.length, v: minhas.filter((x) => x.venceu).length, fora: todos.length - pool.length }; if (!pool.length) return { ...base, pool: [] };
  const jogos = pool.reduce((s, x) => s + x.n, 0), peso = {}, rad = { magico: 0, fisico: 0, controle: 0, distancia: 0, resistencia: 0 };
  for (const x of pool) { const c = campeoes[x.id], t = tracos(c); c.papeis.forEach((p, i) => { peso[p] = (peso[p] || 0) + x.n * (c.papeis.length === 1 ? 1 : i ? .35 : .65); }); for (const k in rad) rad[k] += t[k] * x.n / jogos; }
  const estilo = Object.entries(peso).map(([k, v]) => ({ id: k, nome: PAPEL[k] || k, parte: v / jogos })).sort((a, b) => b.parte - a.parte), topo = pool[0].n / jogos, tipo = topo >= .6 || pool.length === 1 ? 'Especialista' : pool.length <= 4 ? 'Seletivo' : 'Versátil';
  const fortes = [...forca.values()].filter((x) => x.faixa <= 1), meus = new Set(pool.map((x) => x.id)), tenho = fortes.filter((x) => meus.has(x.id)).length;
  // Quem mais atrapalha a lista: aparece entre os difíceis dos campeões mais jogados e é bastante escolhido.
  const ameacas = new Map(); for (const x of pool) for (const d of dificeis(x.id, pos)) { const a = ameacas.get(d.id) || { id: d.id, peso: 0, contra: [] }; a.peso += (x.n / jogos) * (.5 - d.vit) * 100 * (.4 + 8 * ((forca.get(d.id) || {}).esc || 0)); a.contra.push({ id: x.id, vit: d.vit }); ameacas.set(d.id, a); }
  const ruins = [...ameacas.values()].filter((x) => x.peso > 0 && !meus.has(x.id)).sort((a, b) => b.peso - a.peso);
  const falta = rad.fisico < .25 ? 'fisico' : rad.magico < .25 ? 'magico' : null, meuPapel = estilo[0].id;
  const nota = (x, modo) => {
    const c = campeoes[x.id], t = tracos(c), igual = c.papeis.reduce((s, p) => s + (peso[p] || 0) / jogos, 0), vence = ruins.slice(0, 8).filter((r) => dificeis(r.id, pos).some((d) => d.id === x.id)), forte = Math.max(0, Math.min(1, (x.vit - .47) / .07)) * .6 + (1 - Math.min(5, x.faixa) / 5) * .4, cobre = Math.min(1, vence.length / 2), traz = falta && t[falta] >= .9 ? 1 : 0, novo = c.papeis.includes(meuPapel) ? 0 : 1;
    const n = modo === 'subir' ? forte * 58 + cobre * 18 + Math.min(1, igual) * 16 + traz * 8 : forte * 36 + novo * 26 + traz * 22 + cobre * 16, pq = [`${pc(x.vit)}% de vitória`]; if (vence.length) pq.push(`vai bem contra ${campeoes[vence[0].id].nome}`); if (traz) pq.push(falta === 'fisico' ? 'traz o dano físico que falta' : 'traz o dano mágico que falta'); else if (modo === 'subir' && igual >= .6) pq.push('combina com o seu estilo'); else if (modo !== 'subir' && novo) pq.push('um jeito novo de jogar'); return { id: x.id, faixa: x.faixa, nota: Math.round(Math.max(1, Math.min(99, n))), porque: pq };
  };
  const sugerir = (modo) => [...forca.values()].filter((x) => !meus.has(x.id) && x.faixa <= 3 && campeoes[x.id]).map((x) => nota(x, modo)).sort((a, b) => b.nota - a.nota).slice(0, 4);
  // Com poucas partidas a sua porcentagem engana; por isso ela é puxada para a média do campeão.
  const ordem = pool.map((x) => ({ id: x.id, conf: (x.v + 10 * (x.meta || .5)) / (x.n + 10), n: x.n, vit: x.vit })).sort((a, b) => b.conf - a.conf), contra = [...forca.values()].sort((a, b) => b.esc - a.esc).slice(0, 20).map((x) => { if (meus.has(x.id)) return null; const d = dificeis(x.id, pos).filter((k) => meus.has(k.id)).sort((a, b) => a.vit - b.vit)[0]; return d && { contra: x.id, vai: d.id, vit: 1 - d.vit }; }).filter(Boolean).slice(0, 4);
  return { ...base, pool, tipo, estilo, radar: rad, referencia: 3, meta: { tenho, de: fortes.length }, falta, subir: sugerir('subir'), explorar: sugerir('explorar'), guia: { primeiro: ordem[0], reserva: ordem[1] || null, bans: ruins.slice(0, 3).map((x) => ({ id: x.id, contra: x.contra.sort((a, b) => a.vit - b.vit)[0] })), contra } };
}
module.exports = { analisar };
