'use strict';
let E = {};
// Linhas retas de uma bolinha até a próxima, na ordem da rota.
function linhas(t) {
  const n = (z) => (z * 100).toFixed(2), l = t.filter((p) => p.de);
  return l.length ? `<svg class="rota" data-n="${l.length}" viewBox="0 0 100 100" aria-hidden="true"><path d="${l.map(({ de: f }) => `M${n(f[0])} ${n(f[1])}L${n(f[2])} ${n(f[3])}`).join('')}"/></svg>` : '';
}
const falta = (s) => (s < 60 ? s : relogio(s));
function desenha() {
  const s = E.selva, t = (s && s.trilha) || [], um = t[0], pt = (x, y, c, v) => `<span class="p ${c}" style="left:${x * 100}%;top:${y * 100}%">${v}</span>`;
  // Quem é caçador vê a rota: bolinhas cinza com o número e a próxima maior e laranja, com o relógio dentro enquanto o campo não nasce.
  let h = um ? pt(um.x, um.y, 'bo um', '') + linhas(t) + t.slice(1).map((p) => pt(p.x, p.y, 'bo', '') + pt(p.x, p.y, 'nu', p.n)).join('') + pt(um.x, um.y, 'nu', um.em > 0 ? falta(um.em) : um.n) : '';
  if (E.mapa) h += E.mapa.campos.filter((c) => !t.some((p) => p.x === c.x && p.y === c.y)).map((c) => pt(c.x, c.y, 'cp', falta(c.em))).join('') + E.mapa.objetivos.filter((o) => !o.vivo).map((o) => pt(o.x, o.y, o.em <= 10 ? 'obj ja' : 'obj', falta(o.em))).join('') + E.mapa.inib.map((o) => pt(o.x, o.y, o.meu ? 'inib meu' : 'inib', falta(o.em))).join('');
  remendar($('#m'), h);
}
app.ouvir('estado', (d) => { E = d; desenha(); }); app.chamar('estado');
