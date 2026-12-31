'use strict';
let E = {}, fala = null, relo, mv = false;
function desenha() {
  const r = E.rec, x = r && r.proximo; PATCH = E.patch || PATCH; let h = '';
  if (x) { const c = x.compra, pct = Math.min(100, Math.round((E.eu.ouro / Math.max(1, c.falta)) * 100)), o = (E.objetivos || []).filter((k) => !k.vivo)[0];
    h = `<div class="cx"><div class="topo">${icItem(x.id, x.nome)}<div><h1>${esc(x.nome)}</h1><p>${esc(maiusc(x.motivos[0] || (x.central ? `build do patch para ${r.campeao}` : 'maior ganho agora')))}</p></div></div>
    <div class="pecas">${c.vender ? `<span class="pc da">Venda ${esc(c.vender.nome)}</span>` : ''}${c.pecas.map((p) => `<span class="pc ${p.tem ? 'tem' : p.cabe ? 'da' : ''}">${icItem(p.id, p.nome)}${p.tem ? 'ok' : ouro(p.falta)}</span>`).join('')}${r.anticura ? `<span class="pc ${r.anticura.preco <= E.eu.ouro ? 'da' : ''}">${icItem(r.anticura.id, r.anticura.nome)}anticura</span>` : ''}</div>
    <div class="barra"><i style="width:${pct}%"></i></div><div class="pe"><span>${c.fecha ? '<b>Já dá para fechar</b>' : `Faltam <b>${ouro(Math.max(0, c.falta - E.eu.ouro))}</b>`}</span>${o ? `<span>${esc(o.nome)} <b>${relogio(o.em)}</b></span>` : ''}</div></div>`; }
  else if (E.rec) h = '<div class="cx"><h1 style="font-size:19px">Build completa</h1></div>'; else if (mv) h = '<div class="cx"><h1 style="font-size:19px">Seu próximo item aparece aqui</h1></div>';
  if (r && r.depois.length && x) h = h.replace(/<\/div>$/, `<div class="dps">${r.depois.slice(0, 4).map((d) => icItem(d.id, d.nome)).join('')}<span>depois</span></div></div>`);
  if (fala) h += `<div class="fala" role="status">${esc(fala)}</div>`; $('#ov').innerHTML = h; $('#ov').className = mv ? 'mover' : '';
}
porCadeado('overlay'); app.ouvir('estado', (d) => { E = d; desenha(); }); app.ouvir('mover', (v) => { mv = v; desenha(); });
app.ouvir('fala', (f) => { fala = f.texto; clearTimeout(relo); relo = setTimeout(() => { fala = null; desenha(); }, 8000); desenha(); }); app.chamar('estado');
