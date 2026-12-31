'use strict';
let E = {}, mv = false; const EX = [['azul', .257, .4687], ['gromp', .142, .4317], ['lobos', .254, .5667], ['raptores', .459, .633], ['vermelho', .522, .7296], ['krugs', .57, .818]];
function desenha() {
  document.body.className = mv ? 'mover' : ''; $('#ctl').hidden = !mv; const s = E.selva; const pt = (x, y, c, t) => `<span class="p ${c}" style="left:${x * 100}%;top:${y * 100}%">${t}</span>`;
  if (mv) { $('#m').innerHTML = (s ? s.pontos.slice(0, 6).map((p) => [p.id, p.x, p.y]) : EX).map(([, x, y], k) => pt(x, y, '', k + 1)).join(''); return; }
  $('#m').innerHTML = s ? s.pontos.map((p) => (p.vivo ? pt(p.x, p.y, p.prox === 1 ? 'n1' : 'vivo' + (p.prox === 2 ? ' n2' : ''), p.prox === 1 ? '1' : '') : pt(p.x, p.y, p.em <= 20 ? 'logo' : '', p.em < 60 ? p.em : relogio(p.em)))).join('') + s.objetivos.filter((o) => !o.vivo).map((o) => pt(o.x, o.y, 'obj', relogio(o.em))).join('') : '';
}
document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'trava') app.chamar('mover', false); else app.chamar('tamMapa', b.dataset.n); });
app.ouvir('estado', (d) => { E = d; desenha(); }); app.ouvir('mover', (v) => { mv = v; desenha(); }); app.chamar('estado');
