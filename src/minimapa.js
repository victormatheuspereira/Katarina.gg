'use strict';
/* Acha o minimapa na tela comparando os cantos de baixo com o desenho do mapa. Serve só para saber ONDE desenhar:
 * a única coisa lida dentro dele são os ícones dos campos (campos.js), e a imagem não é guardada nem enviada. */
const M = require('../dados/minimapa.json'), RGB = Buffer.from(M.rgb, 'base64'), N = 32;
// Duas pistas por ponto: claridade e o quanto puxa para o azul (rio). Aguentam névoa, brilho e filtro de cor.
const MODELO = (() => { const l = new Float32Array(N * N), a = new Float32Array(N * N), k = M.n / N; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let r = 0, g = 0, b = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const p = ((y * k + j) * M.n + x * k + i) * 3; r += RGB[p]; g += RGB[p + 1]; b += RGB[p + 2]; } l[y * N + x] = r + g + b; a[y * N + x] = b - r; } return [norma(l), norma(a)]; })();
function norma(v) { let m = 0, s = 0; for (const x of v) m += x; m /= v.length; for (let i = 0; i < v.length; i++) { v[i] -= m; s += v[i] * v[i]; } s = Math.sqrt(s) || 1; for (let i = 0; i < v.length; i++) v[i] /= s; return v; }
// Tabelas de soma: média de qualquer retângulo com quatro leituras.
function tabelas(px, W, H, y0) { const w = W + 1, h = H - y0 + 1, L = new Float64Array(w * h), A = new Float64Array(w * h); for (let y = 1; y < h; y++) { let sl = 0, sa = 0, p = (y0 + y - 1) * W * 4; for (let x = 1; x < w; x++, p += 4) { const b = px[p], g = px[p + 1], r = px[p + 2]; sl += r + g + b; sa += b - r; const q = y * w + x; L[q] = L[q - w] + sl; A[q] = A[q - w] + sa; } } return { L, A, w, y0 }; }
const vl = new Float32Array(N * N), va = new Float32Array(N * N);
function nota(t, x0, y0, s) {
  const { L, A, w } = t, c = s / N; y0 -= t.y0; if (y0 < 0) return -1;
  for (let j = 0; j < N; j++) { const a = Math.round(y0 + j * c) * w, b = Math.max(a + w, Math.round(y0 + (j + 1) * c) * w); for (let i = 0; i < N; i++) { const e = Math.round(x0 + i * c), d = Math.max(e + 1, Math.round(x0 + (i + 1) * c)), ar = (d - e) * (b - a) / w; vl[j * N + i] = (L[b + d] - L[a + d] - L[b + e] + L[a + e]) / ar; va[j * N + i] = (A[b + d] - A[a + d] - A[b + e] + A[a + e]) / ar; } }
  norma(vl); norma(va); let p = 0, q = 0; for (let i = 0; i < vl.length; i++) { p += vl[i] * MODELO[0][i]; q += va[i] * MODELO[1][i]; } return .5 * p + .5 * q;
}
/* px: BGRA, W x H. Devolve { x, y, lado, nota } em pixels da imagem, ou null se não houver certeza. */
function achar(px, W, H, minimo = .42) {
  const t = tabelas(px, W, H, Math.floor(H * .4)); const melhores = []; const passo = Math.max(2, Math.round(H * .005));
  for (const esq of [false, true]) { let m = { nota: -1 }; for (let s = Math.round(H * .13); s <= H * .46; s = Math.ceil(s * 1.03)) for (let my = 0; my <= H * .1 && my + s < H * .6; my += passo) for (let mx = 0; mx <= H * .04; mx += passo) { const x = esq ? mx : W - mx - s, y = H - my - s, n = nota(t, x, y, s); if (n > m.nota) m = { x, y, s, nota: n, esq }; } melhores.push(m); }
  let m = melhores.sort((a, b) => b.nota - a.nota)[0];
  for (let d = passo; d >= 1; d = d > 1 ? Math.floor(d / 2) : 0) for (let mudou = true; mudou;) { mudou = false; for (const [a, b, c] of [[d, 0, 0], [-d, 0, 0], [0, d, 0], [0, -d, 0], [0, 0, d], [0, 0, -d], [-d, 0, d], [0, -d, d], [-d, -d, d], [d, d, -d], [d, 0, -d], [0, d, -d]]) { const x = m.x + a, y = m.y + b, s = m.s + c; if (s < H * .1 || x < 0 || x + s > W || y + s > H) continue; const n = nota(t, x, y, s); if (n > m.nota + 1e-6) { m = { ...m, x, y, s, nota: n }; mudou = true; } } }
  return m.nota >= minimo ? { x: m.x, y: m.y, lado: m.s, nota: +m.nota.toFixed(3), esquerda: m.esq } : (minimo > 0 ? null : m);
}
module.exports = { achar };
