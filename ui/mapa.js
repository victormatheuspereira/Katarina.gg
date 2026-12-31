'use strict';
let E = {};
function desenha() {
  const s = E.selva; const pt = (x, y, c, t) => `<span class="p ${c}" style="left:${x * 100}%;top:${y * 100}%">${t}</span>`;
  let h = s ? s.pontos.map((p) => (p.vivo ? pt(p.x, p.y, p.prox === 1 ? 'n1' : 'vivo' + (p.prox === 2 ? ' n2' : ''), p.prox === 1 ? '1' : '') : pt(p.x, p.y, p.em <= 20 ? 'logo' : '', p.em < 60 ? p.em : relogio(p.em)))).join('') : ''; if (E.mapa) h += E.mapa.objetivos.filter((o) => !o.vivo).map((o) => pt(o.x, o.y, o.em <= 10 ? 'obj ja' : 'obj', relogio(o.em))).join('') + E.mapa.inib.map((o) => pt(o.x, o.y, o.meu ? 'inib meu' : 'inib', relogio(o.em))).join(''); remendar($('#m'), h);
}
app.ouvir('estado', (d) => { E = d; desenha(); }); app.chamar('estado');
