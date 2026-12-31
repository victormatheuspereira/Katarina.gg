'use strict';
let antes = ''; app.ouvir('estado', (d) => { PATCH = d.patch; if (!d.rivais || !d.rivais.length) return; const h = cartoesRivais(d.rivais); if (h !== antes) { antes = h; remendar($('#ls'), h); } });
app.ouvir('mover', (v) => document.body.classList.toggle('aberta', v)); document.addEventListener('click', () => app.chamar('espaco'));

// Tela pequena: a fileira inteira diminui junto, em vez de cortar elo e nome.
const caberTudo = () => { const z = Math.min(1, innerWidth / 1200, innerHeight / 820); document.getElementById('cg').style.zoom = document.body.classList.contains('aberta') ? z : 1; };
addEventListener('resize', caberTudo); new MutationObserver(caberTudo).observe(document.body, { attributes: true, attributeFilter: ['class'] });
