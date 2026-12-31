'use strict';
let E = {}, mv = false;
const dec = (n) => String(n).replace('.', ',');
// Linha de baixo: habilidade a subir, valor dos itens e farm. Só aparece para quem ligar nos Ajustes.
function extras() {
  const c = E.comp, a = E.hab, cfg = E.cfg || {}; let h = '';
  if (a && cfg.verHabilidade === true && a.proxima) h += `<div class="hb ${a.livres ? 'ja' : ''}"><i>${a.proxima}</i><span>${a.livres ? `Suba o ${a.proxima} agora` : `Depois, suba o ${a.proxima}`}</span><small>${a.prioridade.join(' › ')}</small></div>`;
  if (c && cfg.verComparar === true && E.seg > 90) { const r = c.rival, lado = (n, v, m, bom) => `<div class="ln"><span>${n}</span><b><i class="${bom ? 'mais' : 'menos'}">${v}</i>${m == null ? '' : ` / ${m}`}</b></div>`;
    h += `<div class="cmp"><div class="cab"><strong>KATARINA.GG</strong><small>Você / ${r ? esc(r.nome) : 'Normal'}</small></div>${lado('Farm/min', dec(c.farm), r ? dec(r.farm) : c.normal ? dec(c.normal.farm) : null, c.farm >= (r ? r.farm : c.normal ? c.normal.farm : 0))}${r ? lado('Itens', `${r.itens >= 0 ? '+' : '−'}${ouro(Math.abs(r.itens))}`, null, r.itens >= 0) : ''}${c.time != null ? lado('Itens do time', `${c.time >= 0 ? '+' : '−'}${ouro(Math.abs(c.time))}`, null, c.time >= 0) : ''}</div>`; }
  return h ? `<div class="cx ex">${h}</div>` : '';
}
function desenha() {
  const r = E.rec, x = r && r.proximo, o = (E.objetivos || []).filter((k) => !k.vivo); PATCH = E.patch || PATCH; let h = '';
  if (x) { const c = x.compra, pct = Math.min(100, Math.round((E.eu.ouro / Math.max(1, c.falta)) * 100));
    const dado = (n, v, cl = '') => `<span class="${cl}">${n} <b>${v}</b></span>`;
    h = `<div class="cx"><div class="topo">${icItem(x.id, x.nome)}<h1>${esc(x.nome)}</h1></div>
    <div class="pecas">${c.pecas.map((p) => `<span class="pc ${p.tem ? 'tem' : p.cabe ? 'da' : ''}">${icItem(p.id, p.nome)}<b>${p.tem ? 'ok' : ouro(p.falta)}</b></span>`).join('')}${r.anticura ? `<span class="pc cura ${r.anticura.preco <= E.eu.ouro ? 'da' : ''}">${icItem(r.anticura.id, r.anticura.nome)}<b>anticura</b></span>` : ''}</div>
    <div class="barra ${c.fecha ? 'cheia' : ''}"><i style="width:${c.fecha ? 100 : pct}%"></i></div>
    <div class="dados">${c.fecha ? '<span class="bom"><b>Já dá para fechar</b></span>' : dado('Falta', ouro(Math.max(0, c.falta - E.eu.ouro)))}${o.slice(0, c.fecha ? 1 : 2).map((k) => dado(esc(k.nome.split(' ')[0]), relogio(k.em), k.em <= 30 ? 'bom' : '')).join('')}</div>${c.vender ? `<div class="dados"><span>Venda <b>${esc(c.vender.nome)}</b></span></div>` : ''}${r.depois.length ? `<div class="dps"><span>Depois</span>${r.depois.slice(0, 5).map((d) => icItem(d.id, d.nome)).join('')}</div>` : ''}</div>`; }
  else if (r && o.length) h = `<div class="cx"><div class="cab"><strong>KATARINA.GG</strong><small>Objetivos</small></div>${o.slice(0, 3).map((k) => `<div class="ln ${k.em <= 30 ? 'bom' : ''}"><span>${esc(k.nome)}</span><b>${relogio(k.em)}</b></div>`).join('')}</div>`; // build completa: só o tempo dos objetivos
  else if (mv) h = '<div class="cx"><h1 style="font-size:19px">Seu próximo item aparece aqui</h1></div>';
  h += extras(); if (mv) h += ['no', 'ne', 'so', 'se'].map((q) => `<i class="canto ${q}" data-canto="${q}"></i>`).join(''); remendar($('#ov'), h); $('#ov').className = mv ? 'mover' : '';
}
const escala = (v) => { document.documentElement.style.zoom = v || 1; };
// Solto: arraste o painel para mover, ou um canto para mudar o tamanho.
// Se o Windows não entregar o apertar do botão, o arrasto começa no primeiro movimento com o botão apertado, contado de onde o mouse estava.
let antesDe = null; window.arrastando = false;
function pega(e, alvo, falta) { if (!mv || window.arrastando || !alvo || !alvo.closest || alvo.closest('#cad') || !alvo.closest('#ov')) return; window.arrastando = true; try { document.body.setPointerCapture(e.pointerId); } catch { /* segue pela posição do mouse */ } app.chamar('arrasto', { tipo: alvo.dataset.canto || 'mover', alto: $('#ov').offsetHeight, falta }); }
function larga() { if (!window.arrastando) return; app.chamar('arrasto', { tipo: 'fim' }); setTimeout(() => { window.arrastando = false; }); }
document.addEventListener('pointerdown', (e) => { if (!e.button) { if (mv) e.preventDefault(); pega(e, e.target); } });
document.addEventListener('pointermove', (e) => { if (e.buttons & 1) { if (antesDe) pega(e, antesDe.alvo, [e.screenX - antesDe.x, e.screenY - antesDe.y]); } else { larga(); antesDe = { alvo: e.target, x: e.screenX, y: e.screenY }; } });
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, larga);
app.ouvir('escala', escala); porCadeado('overlay'); app.ouvir('estado', (d) => { if (!E.cfg) escala(d.cfg && d.cfg.escalaOverlay); E = d; desenha(); }); app.ouvir('mover', (v) => { mv = v; desenha(); });
app.chamar('estado');
