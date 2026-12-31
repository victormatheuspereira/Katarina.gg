'use strict';
/* Três runas para escolher: a que mais vence contra o rival e mais duas boas.
 * Em quem joga de AP e de AD, os dois jeitos sempre aparecem. */
const nota = (x, media) => (x.ganhas + media * 120) / (x.jogos + 120); // vitória corrigida pelo tamanho da amostra
const media = (l) => { const n = l.reduce((s, x) => s + x.jogos, 0); return n ? l.reduce((s, x) => s + x.ganhas, 0) / n : .5; };
const jeito = (g) => g.pr[0] + '-' + g.s, seis = (g) => [...g.pr, ...g.sr].sort().join();

// medidas: por rival, a fatia de partidas de cada runa (k) e a fatia do primeiro item que é AP (ap), com n partidas.
// Mínimos quadrados puxados para a média: runa que não muda a build fica sem marca, em vez de ganhar um palpite.
function estilosPorRuna(medidas) {
  const l = medidas.filter((x) => x.n >= 30), tot = l.reduce((s, x) => s + x.n, 0); if (l.length < 6) return {};
  const geral = l.reduce((s, x) => s + x.ap * x.n, 0) / tot, ks = [...new Set(l.flatMap((x) => Object.keys(x.k)))], a = Object.fromEntries(ks.map((k) => [k, geral])), puxa = .004;
  for (let v = 0; v < 400; v++) for (const k of ks) { let c = puxa * geral, d = puxa; for (const x of l) { const w = x.n / tot, s = x.k[k] || 0, resto = x.ap - ks.reduce((t, q) => (q === k ? t : t + (x.k[q] || 0) * a[q]), 0); c += w * s * resto; d += w * s * s; } a[k] = Math.min(1, Math.max(0, c / d)); }
  return Object.fromEntries(ks.map((k) => [k, a[k] >= .7 ? 'AP' : a[k] <= .3 ? 'AD' : null]).filter(([, t]) => t));
}

// confronto e geral: [{pag, jogos, ganhas}]; estilos: {runa principal: 'AP'|'AD'}
function tres(confronto, geral, estilos = {}) {
  const jc = confronto.reduce((s, x) => s + x.jogos, 0), mc = media(confronto), mg = media(geral), jg = geral.reduce((s, x) => s + x.jogos, 0), feito = (x, fonte, m) => ({ pag: x.pag, jogos: x.jogos, vit: x.ganhas / x.jogos, nota: nota(x, m), fonte, estilo: estilos[x.pag.pr[0]] || null });
  const boas = jc < 60 ? [] : confronto.filter((x) => x.jogos >= Math.max(40, jc * .06)).map((x) => feito(x, 'confronto', mc)).sort((a, b) => b.nota - a.nota);
  const gerais = geral.filter((x) => x.jogos >= Math.max(60, jg * .015)).map((x) => feito(x, 'geral', mg)).sort((a, b) => b.nota - a.nota);
  const poucas = [...confronto.filter((x) => jc >= 60 && x.jogos >= 30).map((x) => feito(x, 'confronto', mc)), ...geral.filter((x) => x.jogos >= 30).map((x) => feito(x, 'geral', mg))].sort((a, b) => b.nota - a.nota);
  let todas = [...boas, ...gerais], igual = jeito; const saida = [], poe = (f) => { const x = saida.length < 3 && todas.find((y) => !saida.some((z) => igual(z.pag) === igual(y.pag)) && f(y)); if (x) saida.push(x); return !!x; };
  poe(() => true); if (!saida.length) return []; const outro = { AP: 'AD', AD: 'AP' }[saida[0].estilo]; if (outro) poe((x) => x.estilo === outro);
  while (poe((x) => !saida.some((z) => z.pag.pr[0] === x.pag.pr[0]))); while (poe(() => true)); // primeiro runas principais diferentes, depois outra árvore
  igual = seis; while (poe(() => true)); todas = poucas; while (poe(() => true)); // quem quase sempre usa a mesma runa recebe variações dela
  return saida;
}
module.exports = { tres, estilosPorRuna };
