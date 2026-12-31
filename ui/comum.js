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
function porCadeado(qual) { const b = document.createElement('button'); b.id = 'cad'; b.className = qual; const pinta = (s) => { b.innerHTML = cadeado(s); b.classList.toggle('solto', s); b.setAttribute('aria-label', s ? 'Travar aqui' : 'Destravar para mover'); }; pinta(false); b.onclick = () => app.chamar('cadeado', qual); document.body.append(b); app.ouvir('mover', pinta); }
const maiusc = (t) => (t ? t[0].toUpperCase() + t.slice(1) : '');
const ROTA = { TANQUE: 'Tanque', SUPORTE: 'Suporte', ASSASSINO: 'Assassino', LUTADOR: 'Lutador', LETAL: 'Letalidade' }; const nomeRota = (r) => ROTA[r] || r;
