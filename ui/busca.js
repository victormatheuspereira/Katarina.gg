'use strict';
// Busca do topo: sugestões de campeões e jogadores enquanto se digita. Setas escolhem, Enter abre, Esc fecha.
const BU = { l: [], on: -1, pedido: 0, lendo: false, tm: 0, conhecidos: [], achado: null, aberta: false, falhou: false };
const simplesB = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
function campeoesB(t) { const q = simplesB(t); if (!q || t.includes('#')) return []; return CAMP.map((c) => ({ c, n: simplesB(c.nome) })).filter((x) => x.n.includes(q)).sort((a, b) => b.n.startsWith(q) - a.n.startsWith(q) || a.n.length - b.n.length).slice(0, 3).map((x) => x.c); }
function marcaB(nome, t) { const q = t.split('#')[0].trim().toLowerCase(), i = q ? nome.toLowerCase().indexOf(q) : -1; return i < 0 ? esc(nome) : `${esc(nome.slice(0, i))}<mark>${esc(nome.slice(i, i + q.length))}</mark>${esc(nome.slice(i + q.length))}`; }
function montarB() {
  const t = $('#busca').value.trim(), l = campeoesB(t).map((c) => ({ camp: c.id, nome: c.nome })), ids = new Set(), por = (j) => { const k = simplesB(j.nome) + '#' + simplesB(j.tag); if (!ids.has(k)) { ids.add(k); l.push(j); } };
  const exato = BU.achado && BU.conhecidos.find((j) => simplesB(j.nome) + simplesB(j.tag) === simplesB(BU.achado.nome) + simplesB(BU.achado.tag)); if (t.includes('#') && BU.achado) por({ ...BU.achado, ...(exato || {}), nivel: BU.achado.nivel, elo: BU.achado.elo }); BU.conhecidos.forEach(por); if (BU.achado) por(BU.achado);
  const antes = BU.l[BU.on]; BU.l = l; BU.on = antes ? l.findIndex((x) => x.nome === antes.nome && x.tag === antes.tag && x.camp === antes.camp) : -1; desenharB(t);
}
function desenharB(t) {
  const c = $('#sugs'), i = $('#busca'), r = i.getBoundingClientRect(); c.style.left = r.left + 'px'; c.style.top = r.bottom + 6 + 'px'; c.style.width = Math.max(r.width, 360) + 'px'; BU.aberta = !!t && document.activeElement === i; c.hidden = !BU.aberta; i.setAttribute('aria-expanded', BU.aberta); if (!BU.aberta) return;
  const linha = (x, k) => `<button id="sug${k}" role="option" tabindex="-1" data-sug="${k}" aria-selected="${k === BU.on}">${x.camp ? icCamp(x.camp, '') : x.campeao ? icCamp(x.campeao, '') : `<img class="ic" alt="" src="${icPerfil(x.icone ?? 29)}">`}<span><b>${marcaB(x.nome, t)}${x.tag ? `<em>#${esc(x.tag)}</em>` : ''}</b><small>${x.camp ? 'Campeão' : esc([x.elo, x.nivel && `nível ${x.nivel}`, x.de !== 'Perfil encontrado' && x.de].filter(Boolean).join(', ') || x.de)}</small></span></button>`;
  const cs = BU.l.map((x, k) => [x, k]).filter(([x]) => x.camp), js = BU.l.map((x, k) => [x, k]).filter(([x]) => !x.camp), tag = t.includes('#');
  c.innerHTML = `${cs.length ? `<h4>Campeões</h4>${cs.map((a) => linha(...a)).join('')}` : ''}${js.length || BU.lendo ? `<h4>Jogadores</h4>${js.map((a) => linha(...a)).join('')}` : ''}${BU.lendo ? '<p>Procurando jogadores</p>' : BU.falhou ? '<p>Não consegui buscar agora. Confira a internet e tente de novo.</p>' : tag ? (js.length ? '' : '<p>Nenhum jogador com esse nome e tag até agora.</p>') : '<p>Não apareceu? Escreva também a tag, como Nome#BR1.</p>'}`; if (BU.on >= 0) i.setAttribute('aria-activedescendant', 'sug' + BU.on); else i.removeAttribute('aria-activedescendant');
}
function digitarB() {
  const t = $('#busca').value.trim(), n = ++BU.pedido; BU.on = -1; BU.achado = null; BU.falhou = false; clearTimeout(BU.tm); if (!t) { BU.conhecidos = []; BU.lendo = false; return montarB(); } const tag = t.split('#')[1], da = t.split('#')[0].trim().length >= 3 && (tag == null || tag.trim().length >= 3); BU.lendo = da; BU.conhecidos = BU.conhecidos.filter((j) => simplesB(j.nome).includes(simplesB(t.split('#')[0]))); montarB();
  app.chamar('sugerir', t).then((l) => { if (n === BU.pedido) { BU.conhecidos = l; montarB(); } }).catch(() => {});
  if (da) BU.tm = setTimeout(() => app.chamar('conferir', t).then((j) => { if (n !== BU.pedido) return; BU.falhou = !!(j && j.falhou); BU.achado = BU.falhou ? null : j; }).catch(() => {}).finally(() => { if (n === BU.pedido) { BU.lendo = false; montarB(); } }), 250);
}
function fecharB(limpar) { BU.pedido++; clearTimeout(BU.tm); BU.lendo = false; BU.on = -1; const i = $('#busca'); if (limpar) { i.value = ''; BU.conhecidos = []; BU.achado = null; } i.blur(); BU.aberta = false; $('#sugs').hidden = true; i.setAttribute('aria-expanded', 'false'); i.removeAttribute('aria-activedescendant'); }
async function abrirB(x) {
  fecharB(true); try { if (x.camp) { aba = 'campeoes'; await abrirFicha(x.camp); desenhar(true); } else await procurarJogador(`${x.nome}#${x.tag}`); } catch (e) { avisar(e.message); }
}
async function enterB() {
  const t = $('#busca').value.trim(), x = BU.l[BU.on]; if (!t) return; if (x) return abrirB(x); const c = CAMP.find((y) => simplesB(y.nome) === simplesB(t)); if (c && !t.includes('#')) return abrirB({ camp: c.id }); if (t.includes('#')) { const i = t.lastIndexOf('#'); return abrirB({ nome: t.slice(0, i), tag: t.slice(i + 1) }); }
  if (BU.l[0]) return abrirB(BU.l[0]); fecharB(); correr(); const j = await app.chamar('conferir', t).catch(() => null); if (j && j.falhou) return avisar('Não consegui buscar agora. Confira a internet e tente de novo.'); if (j) return abrirB(j); avisar(`Não achei ${t}. Escreva também a tag do jogador, como ${t}#BR1.`);
}
$('#busca').addEventListener('input', digitarB); $('#busca').addEventListener('focus', () => { if ($('#busca').value.trim()) digitarB(); }); $('#busca').addEventListener('blur', () => { BU.aberta = false; $('#sugs').hidden = true; $('#busca').setAttribute('aria-expanded', 'false'); });
$('#busca').addEventListener('keydown', (e) => {
  if (e.isComposing) return; const n = BU.l.length; if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && n) { e.preventDefault(); BU.on = e.key === 'ArrowDown' ? (BU.on + 1) % n : (BU.on <= 0 ? n : BU.on) - 1; desenharB($('#busca').value.trim()); const o = $('#sug' + BU.on); if (o) o.scrollIntoView({ block: 'nearest' }); } else if (e.key === 'Enter') { e.preventDefault(); enterB(); } else if (e.key === 'Escape') { e.stopPropagation(); fecharB(); }
});
// O mousedown não tira o foco do campo, senão a lista fecharia antes do clique.
$('#sugs').addEventListener('mousedown', (e) => e.preventDefault()); $('#sugs').addEventListener('click', (e) => { const b = e.target.closest('[data-sug]'); if (b) { e.stopPropagation(); abrirB(BU.l[+b.dataset.sug]); } });
window.addEventListener('resize', () => { if (BU.aberta) desenharB($('#busca').value.trim()); });
