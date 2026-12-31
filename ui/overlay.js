'use strict';
let E = {}, mv = false;
const sinal = (n) => `<b class="${n >= 0 ? 'mais' : 'menos'}">${n >= 0 ? '+' : '−'}${ouro(Math.abs(n))}</b>`, dec = (n) => String(n).replace('.', ',');
// Linha de baixo: habilidade a subir, valor dos itens e farm. Só aparece para quem ligar nos Ajustes.
function extras() {
  const c = E.comp, a = E.hab, cfg = E.cfg || {}; let h = '';
  if (a && cfg.verHabilidade === true && a.proxima) h += `<div class="hb ${a.livres ? 'ja' : ''}"><i>${a.proxima}</i><span>${a.livres ? `Suba o ${a.proxima} agora` : `Depois, suba o ${a.proxima}`}</span><small>${a.prioridade.join(' › ')}</small></div>`;
  if (c && cfg.verComparar === true && E.seg > 90) { const r = c.rival; const q = (n, v, x = '') => `<div><small>${n}</small>${v}${x ? `<small>${x}</small>` : ''}</div>`; h += `<div class="cmp">${r ? q(`Itens x ${esc(r.nome)}`, sinal(r.itens)) : ''}${c.time != null ? q('Itens do time', sinal(c.time)) : ''}${q('Farm por min', `<b>${dec(c.farm)}</b>`, [r && `ele ${dec(r.farm)}`, c.normal && `normal ${dec(c.normal.farm)}`].filter(Boolean).join(', '))}</div>`; }
  return h ? `<div class="cx ex">${h}</div>` : '';
}
function desenha() {
  const r = E.rec, x = r && r.proximo, o = (E.objetivos || []).filter((k) => !k.vivo), tempo = (k) => `<span>${esc(k.nome)} <b>${relogio(k.em)}</b></span>`; PATCH = E.patch || PATCH; let h = '';
  if (x) { const c = x.compra, pct = Math.min(100, Math.round((E.eu.ouro / Math.max(1, c.falta)) * 100));
    h = `<div class="cx"><div class="topo">${icItem(x.id, x.nome)}<div><h1>${esc(x.nome)}</h1></div></div>
    <div class="pecas">${c.vender ? `<span class="pc da">Venda ${esc(c.vender.nome)}</span>` : ''}${c.pecas.map((p) => `<span class="pc ${p.tem ? 'tem' : p.cabe ? 'da' : ''}">${icItem(p.id, p.nome)}${p.tem ? 'ok' : ouro(p.falta)}</span>`).join('')}${r.anticura ? `<span class="pc ${r.anticura.preco <= E.eu.ouro ? 'da' : ''}">${icItem(r.anticura.id, r.anticura.nome)}anticura</span>` : ''}</div>
    <div class="barra"><i style="width:${pct}%"></i></div><div class="pe"><span>${c.fecha ? '<b>Já dá para fechar</b>' : `Faltam <b>${ouro(Math.max(0, c.falta - E.eu.ouro))}</b>`}</span>${o[0] ? tempo(o[0]) : ''}</div></div>`; }
  else if (r && o.length) h = `<div class="cx pe so">${o.slice(0, 2).map(tempo).join('')}</div>`; // build completa: só o tempo dos objetivos
  else if (mv) h = '<div class="cx"><h1 style="font-size:19px">Seu próximo item aparece aqui</h1></div>';
  if (r && r.depois.length && x) h = h.replace(/<\/div>$/, `<div class="dps">${r.depois.slice(0, 4).map((d) => icItem(d.id, d.nome)).join('')}<span>depois</span></div></div>`);
  h += extras(); $('#ov').innerHTML = h; $('#ov').className = mv ? 'mover' : '';
}
porCadeado('overlay'); app.ouvir('estado', (d) => { E = d; desenha(); }); app.ouvir('mover', (v) => { mv = v; desenha(); });
app.chamar('estado');
