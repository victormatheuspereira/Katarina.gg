'use strict';
let antes = ''; app.ouvir('estado', (d) => { PATCH = d.patch; if (!d.rivais || !d.rivais.length) return; const h = cartoesRivais(d.rivais); if (h !== antes) { antes = h; $('#ls').innerHTML = h; } });
app.ouvir('mover', (v) => document.body.classList.toggle('aberta', v)); document.addEventListener('click', () => app.chamar('espaco'));
