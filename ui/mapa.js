'use strict';
let E = {};
function desenha() {
  const s = E.selva; const pt = (x, y, c, t) => `<span class="p ${c}" style="left:${x * 100}%;top:${y * 100}%">${t}</span>`;
  // O campo vivo já tem o ícone do jogo: aqui só entra um aro no próximo da rota, sem cobrir o ícone.
  let h = s ? s.pontos.filter((p) => p.vivo && p.prox && p.prox < 3).map((p) => pt(p.ix, p.iy, p.prox === 1 ? 'aro' : 'aro dois', '')).join('') : ''; if (E.mapa) h += E.mapa.campos.map((c) => pt(c.x, c.y, 'cp' + (c.em <= 20 ? ' logo' : ''), c.em < 60 ? c.em : relogio(c.em))).join('') + E.mapa.objetivos.filter((o) => !o.vivo).map((o) => pt(o.x, o.y, o.em <= 10 ? 'obj ja' : 'obj', relogio(o.em))).join('') + E.mapa.inib.map((o) => pt(o.x, o.y, o.meu ? 'inib meu' : 'inib', relogio(o.em))).join(''); remendar($('#m'), h);
}
app.ouvir('estado', (d) => { E = d; desenha(); }); app.chamar('estado');
