'use strict';
/* Gera a logo do app: um C de lâminas douradas (Coach) em volta de um cristal azul que gira. Desenho próprio, sem arte da Riot.
 * Saídas: ui/logo.js (animada, usada no painel), build/logo-parada.svg e build/icone.svg. */
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'); const n1 = (x) => Math.round(x * 100) / 100, rad = (g) => g * Math.PI / 180;
const mistura = (a, b, t) => '#' + [0, 2, 4].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const cor = (paleta, t) => { t = Math.max(0, Math.min(.9999, t)) * (paleta.length - 1); const i = Math.floor(t); return mistura(paleta[i], paleta[i + 1], t - i); };
const OURO = ['3d2606', '7d5418', 'b98632', 'e3bb62', 'fff0bd'], AZUL = ['06304f', '0b6a94', '14a9c9', '6fe6f0', 'e6ffff'];
const pol = (r, g) => [100 + r * Math.cos(rad(g)), 100 - r * Math.sin(rad(g))], pts = (l) => l.map((p) => p.map(n1).join(',')).join(' ');
// C: ângulo, raio de fora, crista, raio de dentro. Pontas afiadas, corpo grosso à esquerda, espinhos nas diagonais e no meio.
const meia = [[33, 90, 90, 90], [52, 88, 80, 72], [74, 83, 73, 62], [90, 97, 72, 58], [108, 82, 70, 56], [134, 86, 70, 55], [158, 82, 69, 54], [180, 99, 70, 51]];
const C = [...meia, ...meia.slice(0, -1).reverse().map(([g, ...r]) => [360 - g, ...r])];
const luz = rad(118); let faces = '', fora = [], dentro = [];
for (let i = 0; i < C.length; i++) { fora.push(pol(C[i][1], C[i][0])); dentro.unshift(pol(C[i][3], C[i][0])); }
for (let i = 0; i < C.length - 1; i++) for (const lado of [0, 1]) {
  const [a, b] = [C[i], C[i + 1]], q = lado ? [pol(a[2], a[0]), pol(b[2], b[0]), pol(b[3], b[0]), pol(a[3], a[0])] : [pol(a[1], a[0]), pol(b[1], b[0]), pol(b[2], b[0]), pol(a[2], a[0])];
  // a normal de cada face vem da aresta; a face de dentro olha para o outro lado
  const e = lado ? [q[3], q[2]] : [q[0], q[1]], ang = Math.atan2(-(e[1][1] - e[0][1]), e[1][0] - e[0][0]) + (lado ? Math.PI / 2 : -Math.PI / 2);
  const c = cor(OURO, .5 + .42 * Math.cos(ang - luz)); faces += `<polygon points="${pts(q)}" fill="${c}" stroke="${c}" stroke-width=".7"/>`;
}
const contorno = pts([...fora, ...dentro]);
// Cristal de 6 lados girando em pé: 60 graus já fecham o ciclo, então a volta não tem emenda.
const LARG = 27, ALT = 46, CINTO = 13, Q = 24; const quadro = (k, t) => { const a = -120 + 60 * k + 60 * t, b = a + 60, lim = (x) => Math.max(-90, Math.min(90, x)), xa = 100 + LARG * Math.sin(rad(lim(a))), xb = 100 + LARG * Math.sin(rad(lim(b))), brilho = .5 + .46 * Math.cos(rad((a + b) / 2 + 38)); return { xa, xb, brilho }; };
const cristal = (anima) => [0, 1, 2, 3].map((k) => [['topo', .1], ['meio', 0], ['base', -.24]].map(([parte, d]) => {
  const de = (t) => { const { xa, xb, brilho } = quadro(k, t); const p = parte === 'topo' ? [[100, 100 - ALT], [xb, 100 - CINTO], [xa, 100 - CINTO]] : parte === 'meio' ? [[xa, 100 - CINTO], [xb, 100 - CINTO], [xb, 100 + CINTO], [xa, 100 + CINTO]] : [[xa, 100 + CINTO], [xb, 100 + CINTO], [100, 100 + ALT]]; return [pts(p), cor(AZUL, brilho + d)]; };
  const [p, c] = de(.35); if (!anima) return `<polygon points="${p}" fill="${c}" stroke="${c}" stroke-width=".5"/>`; const v = Array.from({ length: Q + 1 }, (_, i) => de(i / Q)); const an = (nome, j) => `<animate attributeName="${nome}" dur="2.4s" repeatCount="indefinite" values="${v.map((x) => x[j]).join(';')}"/>`;
  return `<polygon points="${p}" fill="${c}" stroke="${c}" stroke-width=".5">${an('points', 0)}${an('fill', 1)}${an('stroke', 1)}</polygon>`;
}).join('')).join('');
const gira = (s, volta = 1) => `<animateTransform attributeName="transform" type="rotate" from="0 100 100" to="${360 * volta} 100 100" dur="${s}s" repeatCount="indefinite"/>`;
const suave = (nome, vals, s) => `<animate attributeName="${nome}" values="${vals.join(';')}" dur="${s}s" repeatCount="indefinite" calcMode="spline" keySplines="${vals.slice(1).map(() => '.45 0 .55 1').join(';')}" keyTimes="${vals.map((_, i) => n1(i / (vals.length - 1))).join(';')}"/>`;
const losango = (g, r, t) => { const [x, y] = pol(r, g); return `<path d="M${n1(x)} ${n1(y - t)}l${t * .62} ${t}l${-t * .62} ${t}l${-t * .62} ${-t}z" fill="#8ff3f7"/>`; };
function logo(anima) {
  const a = (x) => anima ? x : '';
  return `<svg class="marca" xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 208 208" role="img" aria-label="katarina.gg"><defs><radialGradient id="lg-b"><stop offset="0" stop-color="#37dbe8" stop-opacity=".85"/><stop offset=".45" stop-color="#0f8fb5" stop-opacity=".35"/><stop offset="1" stop-color="#0f8fb5" stop-opacity="0"/></radialGradient><linearGradient id="lg-r"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fffbe6" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><clipPath id="lg-c"><polygon points="${contorno}"/></clipPath></defs>
<circle cx="100" cy="100" r="78" fill="url(#lg-b)" opacity=".8">${a(suave('opacity', [.55, 1, .55], 2.4))}</circle>
<g>${a(gira(18))}<circle cx="100" cy="100" r="92" fill="none" stroke="#23b7cf" stroke-width="2.200" stroke-dasharray="52 8 6 8 6 16.330" opacity=".75"/>${losango(20, 92, 8)}${losango(200, 92, 8)}</g>
<polygon points="${contorno}" fill="none" stroke="#120b02" stroke-width="7" stroke-linejoin="round"/>${faces}<polygon points="${contorno}" fill="none" stroke="#ffe9a8" stroke-width="1" stroke-opacity=".55" stroke-linejoin="round"/>
${a(`<g clip-path="url(#lg-c)"><rect x="-90" y="-30" width="58" height="260" fill="url(#lg-r)" transform="skewX(-20)"><animate attributeName="x" values="-60;290;290" keyTimes="0;.32;1" dur="4.800s" repeatCount="indefinite"/></rect></g>`)}
<g>${a(`<animateTransform attributeName="transform" type="translate" values="0 -2.500;0 2.500;0 -2.500" dur="4.800s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.5;1" keySplines=".45 0 .55 1;.45 0 .55 1"/>`)}${cristal(anima)}<path d="M100 ${100 - ALT}L${100 - LARG} ${100 - CINTO}V${100 + CINTO}L100 ${100 + ALT}L${100 + LARG} ${100 + CINTO}V${100 - CINTO}z" fill="none" stroke="#c9feff" stroke-opacity=".0"/></g></svg>`;
}
const parada = logo(false); fs.writeFileSync(R + '/build/logo-parada.svg', parada);
fs.writeFileSync(R + '/ui/logo.js', `'use strict';\n// Gerado por ferramentas/gerar-logo.js. A logo para de se mexer durante uma partida real, para não gastar o computador à toa.\nconst Logo = { parada: ${JSON.stringify(parada)}, viva: ${JSON.stringify(logo(true))}, modo: null,\n  mostrar(mexe) { const m = mexe && !matchMedia('(prefers-reduced-motion: reduce)').matches; if (m === this.modo) return; this.modo = m; document.querySelector('#logo').innerHTML = m ? this.viva : this.parada; } };\nLogo.mostrar(true);\n`);
fs.writeFileSync(R + '/build/icone.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs><radialGradient id="f" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#153246"/><stop offset=".6" stop-color="#0b1722"/><stop offset="1" stop-color="#070d14"/></radialGradient></defs><rect x="100" y="100" width="824" height="824" rx="186" fill="url(#f)"/><rect x="103" y="103" width="818" height="818" rx="183" fill="none" stroke="#c89b3c" stroke-opacity=".5" stroke-width="6"/><svg x="180" y="180" width="664" height="664" viewBox="-4 -4 208 208">${parada.replace(/^<svg[^>]*>/, '')}</svg>`);
