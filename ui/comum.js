'use strict';
const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PC = () => (E.mac === false ? 'computador' : 'Mac'); // o nome da máquina nos textos
const ATALHO = () => (E.win ? 'Alt+Shift+' : '⌥⇧');
const DD = 'https://ddragon.leagueoflegends.com/cdn/'; let PATCH = '16.24.1';
const icItem = (id, n = '') => `<img class="ic" alt="${esc(n)}" title="${esc(n)}" src="${DD}${PATCH}/img/item/${id}.png">`;
const icCamp = (id, n = '') => `<img class="ic" alt="${esc(n)}" title="${esc(n)}" src="${DD}${PATCH}/img/champion/${id}.png">`;
const splash = (id) => `${DD}img/champion/splash/${id}_0.jpg`;
const relogio = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const ouro = (n) => Math.round(n).toLocaleString('pt-BR');
const cadeado = (solto) => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 7.5V5a3.5 3.5 0 0 1 ${solto ? '6.6-1.6' : '7 0v2.5'}" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3 7.5h10V14H3z" fill="currentColor"/></svg>`;
// No Windows, a janela que não pega o foco pode receber só o soltar do clique, sem o apertar: aí não existe 'click'. Por isso vale o soltar.
const aoSoltar = (el, f) => { el.addEventListener('pointerup', (e) => { if (!e.button) f(e); }); el.addEventListener('click', (e) => { if (!e.detail) f(e); }); };
function porCadeado(qual) { const b = document.createElement('button'); b.id = 'cad'; b.className = qual; const pinta = (s) => { b.innerHTML = cadeado(s); b.classList.toggle('solto', s); b.setAttribute('aria-label', s ? 'Travar aqui' : 'Destravar para mover'); }; pinta(false); aoSoltar(b, () => { if (!window.arrastando) app.chamar('cadeado', qual); }); document.body.append(b); app.ouvir('mover', pinta); }
const maiusc = (t) => (t ? t[0].toUpperCase() + t.slice(1) : '');
const ROTA = { TANQUE: 'Tanque', SUPORTE: 'Suporte', ASSASSINO: 'Assassino', LUTADOR: 'Lutador', LETAL: 'Letalidade' }; const nomeRota = (r) => ROTA[r] || r;
/* Troca só o que mudou na tela, em vez de apagar e refazer tudo: imagens e animações que continuam iguais não piscam. */
const semPrefixo = (t) => String(t).replace(/^Error invoking.*?Error: /, ''); // o Electron põe um prefixo em inglês nos erros
function remendar(el, html) {
  const t = document.createElement('template'); t.innerHTML = html; const casa = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && (a.nodeType !== 1 || (a.id === b.id && (a.nodeName !== 'IMG' || a.getAttribute('src') === b.getAttribute('src'))));
  (function filhos(de, para) {
    const novos = [...para.childNodes]; let a = de.firstChild;
    for (const n of novos) {
      if (a && !casa(a, n)) { let k = a.nextSibling, p = 0; while (k && p < 6 && !casa(k, n)) { k = k.nextSibling; p++; } if (k && p < 6) while (a !== k) { const x = a.nextSibling; a.remove(); a = x; } }
      if (!a || !casa(a, n)) { de.insertBefore(n, a); continue; }
      if (a.nodeType !== 1) { if (a.nodeValue !== n.nodeValue) a.nodeValue = n.nodeValue; } else {
        for (const { name } of [...a.attributes]) if (!n.hasAttribute(name) && !(name === 'open' && a.nodeName === 'DETAILS') && !(name === 'style' && a.matches('.abas > i'))) a.removeAttribute(name);
        for (const { name, value } of n.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
        filhos(a, n);
        if (a.nodeName === 'INPUT') { a.checked = n.hasAttribute('checked'); const v = n.getAttribute('value') || ''; if (a.type !== 'file' && a.value !== v) a.value = v; } else if (a.nodeName === 'SELECT') a.value = n.value;
      }
      a = a.nextSibling;
    }
    while (a) { const x = a.nextSibling; a.remove(); a = x; }
  })(el, t.content);
}
// Carregando: o contorno da nossa adaga se desenha.
const ADAGA = 'M12 1.500l2.600 5v8.500h3.900v2.300h-4.900v3.200a1.600 1.600 0 1 1-3.200 0v-3.200H5.500V15h3.900V6.500z', adaga = () => `<svg class="adaga" viewBox="0 0 24 24" aria-hidden="true"><path class="base" d="${ADAGA}"/><path class="luz" pathLength="100" d="${ADAGA}"/></svg>`;
