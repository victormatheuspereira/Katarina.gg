'use strict';
/* Abre os pacotes .tar.bz2 das vozes sem depender do sistema: o Windows nem sempre sabe ler bzip2.
 * Roda à parte (worker_threads), porque são mais de 100 MB. */
const fs = require('fs'), path = require('path'), { Worker, isMainThread, workerData } = require('worker_threads');
const PI = 0x314159265359, FIM = 0x177245385090;
// Lê um arquivo bzip2 inteiro da memória e entrega os pedaços descompactados, na ordem.
function* bunzip2(b) {
  let p = 0, acc = 0, n = 0; const curto = () => { throw new Error('pacote bzip2 incompleto'); };
  const bits = (q) => { let r = 0; while (q > 16) { r = r * 65536 + bits(16); q -= 16; } while (n < q) { if (p >= b.length) curto(); acc = ((acc << 8) | b[p++]) & 0xffffff | 0; n += 8; } n -= q; return r * 2 ** q + ((acc >>> n) & ((1 << q) - 1)); };
  while (p < b.length) {
    if (bits(24) !== 0x425a68) throw new Error('não é um pacote bzip2'); const maximo = (bits(8) - 48) * 100000; if (maximo < 100000 || maximo > 900000) throw new Error('bzip2 inválido'); const tt = new Uint32Array(maximo);
    for (;;) {
      const marca = bits(48); if (marca === FIM) { bits(32); n -= n % 8; break; } if (marca !== PI) throw new Error('bloco bzip2 inválido');
      bits(32); if (bits(1)) throw new Error('bzip2 antigo'); const origem = bits(24), usa = bits(16), simb = []; for (let i = 0; i < 16; i++) if (usa & (0x8000 >> i)) { const m = bits(16); for (let j = 0; j < 16; j++) if (m & (0x8000 >> j)) simb.push(i * 16 + j); }
      const grupos = bits(3), qSel = bits(15), alfa = simb.length + 2; if (grupos < 2 || grupos > 6 || !qSel || !simb.length) throw new Error('bzip2 inválido'); const mtfG = [...Array(grupos).keys()], sel = new Uint8Array(qSel);
      for (let i = 0; i < qSel; i++) { let j = 0; while (bits(1)) if (++j >= grupos) throw new Error('bzip2 inválido'); const g = mtfG.splice(j, 1)[0]; mtfG.unshift(g); sel[i] = g; }
      const tab = []; for (let g = 0; g < grupos; g++) {
        let t = bits(5); const comp = new Uint8Array(alfa); for (let i = 0; i < alfa; i++) { for (;;) { if (t < 1 || t > 20) throw new Error('bzip2 inválido'); if (!bits(1)) break; t += bits(1) ? -1 : 1; } comp[i] = t; }
        const conta = new Int32Array(22), lim = new Float64Array(22).fill(-1), base = new Int32Array(22), perm = []; for (const c of comp) conta[c]++; for (let l = 1; l <= 20; l++) for (let i = 0; i < alfa; i++) if (comp[i] === l) perm.push(i); let cod = 0, soma = 0; for (let l = 1; l <= 20; l++) { base[l] = soma - cod; cod += conta[l]; soma += conta[l]; lim[l] = cod - 1; cod *= 2; } tab.push({ lim, base, perm, min: comp.reduce((a, x) => Math.min(a, x), 20) });
      }
      const mtf = Uint8Array.from(simb), freq = new Uint32Array(256); let cont = 0, k = 0, resto = 0, t = null, corrida = 0, peso = 1;
      for (;;) {
        if (!resto) { if (k >= qSel) throw new Error('bzip2 inválido'); t = tab[sel[k++]]; resto = 50; } resto--; let l = t.min, c = bits(l); while (c > t.lim[l]) { if (++l > 20) throw new Error('bzip2 inválido'); c = c * 2 + bits(1); } const s = t.perm[c + t.base[l]];
        if (s < 2) { corrida += peso << s; peso *= 2; if (corrida > maximo) throw new Error('bzip2 inválido'); continue; }
        if (corrida) { const v = mtf[0]; if (cont + corrida > maximo) throw new Error('bzip2 inválido'); tt.fill(v, cont, cont + corrida); cont += corrida; freq[v] += corrida; corrida = 0; peso = 1; }
        if (s === alfa - 1) break; const v = mtf[s - 1]; mtf.copyWithin(1, 0, s - 1); mtf[0] = v; if (cont >= maximo) throw new Error('bzip2 inválido'); tt[cont++] = v; freq[v]++;
      }
      if (origem >= cont) throw new Error('bzip2 inválido'); let soma = 0; for (let i = 0; i < 256; i++) { const f = freq[i]; freq[i] = soma; soma += f; } for (let i = 0; i < cont; i++) tt[freq[tt[i] & 255]++] |= i << 8;
      let q = tt[origem] >>> 8, saida = Buffer.allocUnsafe(1 << 20), o = 0, ant = -1, iguais = 0;
      for (let i = 0; i < cont; i++) { const e = tt[q], v = e & 255; q = e >>> 8; if (o + 256 > saida.length) { yield saida.subarray(0, o); saida = Buffer.allocUnsafe(1 << 20); o = 0; } if (iguais === 4) { saida.fill(ant, o, o + v); o += v; iguais = 0; ant = -1; } else { iguais = v === ant ? iguais + 1 : 1; ant = v; saida[o++] = v; } }
      if (o) yield saida.subarray(0, o);
    }
  }
}
// Lê o tar aos poucos e grava só arquivos e pastas, sempre dentro do destino. "so" limita a alguns nomes.
function extrair(arquivo, destino, so) {
  const raiz = path.resolve(destino), quer = so && so.length ? new Set(so) : null; let sobra = Buffer.alloc(0), falta = 0, pula = 0, fd = null, junta = null, longo = null, total = 0;
  const texto = (b) => { const f = b.indexOf(0); return b.toString('utf8', 0, f < 0 ? b.length : f); }, fecha = () => { if (fd !== null) fs.closeSync(fd); fd = null; };
  try {
    for (const c of bunzip2(fs.readFileSync(arquivo))) {
      let b = sobra.length ? Buffer.concat([sobra, c]) : c; sobra = Buffer.alloc(0);
      while (b.length) {
        if (falta) { const x = b.subarray(0, falta); if (fd !== null) fs.writeSync(fd, x); if (junta) junta.push(Buffer.from(x)); falta -= x.length; b = b.subarray(x.length); if (!falta) { fecha(); if (junta) { const j = Buffer.concat(junta.partes || junta), m = junta.pax ? /(?:^|\n)\d+ path=([^\n]*)\n/.exec(j.toString('utf8')) : [0, texto(j)]; if (m) longo = m[1]; junta = null; } } continue; }
        if (pula) { const x = Math.min(pula, b.length); pula -= x; b = b.subarray(x); continue; } if (b.length < 512) { sobra = Buffer.from(b); break; }
        const h = b.subarray(0, 512); b = b.subarray(512); if (!h[0]) continue; const tam = parseInt(texto(h.subarray(124, 136)).trim() || '0', 8), tipo = String.fromCharCode(h[156] || 48), pre = h.toString('latin1', 257, 262) === 'ustar' && h[263] === 48 ? texto(h.subarray(345, 500)) : ''; if (!(tam >= 0)) throw new Error('tar inválido'); falta = tam; pula = (512 - tam % 512) % 512;
        if (tipo === 'L' || tipo === 'x') { junta = []; junta.pax = tipo === 'x'; continue; } const nome = longo || (pre ? pre + '/' : '') + texto(h.subarray(0, 100)); longo = null; const alvo = path.resolve(raiz, nome); if (alvo !== raiz && !alvo.startsWith(raiz + path.sep)) throw new Error('caminho inválido no pacote');
        if (quer && !quer.has(nome.replace(/^\.\//, ''))) continue; if (tipo === '5') fs.mkdirSync(alvo, { recursive: true }); else if (tipo === '0' || tipo === '7') { fs.mkdirSync(path.dirname(alvo), { recursive: true }); fd = fs.openSync(alvo, 'w'); total++; if (!tam) fecha(); }
      }
    }
  } finally { fecha(); } if (falta) throw new Error('pacote tar incompleto'); return total;
}
function descompactar(arquivo, destino, so) { return new Promise((ok, no) => { const w = new Worker(__filename, { workerData: { arquivo, destino, so } }); w.on('message', ok); w.on('error', no); w.on('exit', (c) => { if (c) no(new Error('descompactar ' + c)); }); }); }
if (!isMainThread && workerData && workerData.arquivo) require('worker_threads').parentPort.postMessage(extrair(workerData.arquivo, workerData.destino, workerData.so)); else module.exports = { bunzip2, extrair, descompactar };
