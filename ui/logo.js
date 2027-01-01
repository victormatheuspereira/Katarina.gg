'use strict';
/* A palavra DIANA, com o IA vermelho e vazado. Uma volta: só o IA por 1 s, D e NA deslizam, uma luz branca passa, 10 s montada, e o caminho de volta.
 * Entre um movimento e outro nada é redesenhado. Durante uma partida real a palavra fica montada e parada. */
const Logo = (() => {
  const D = 'M0 0H44A50 50 0 0 1 44 100H0ZM22 21V79H43A29 29 0 0 0 43 21Z', I = 'M0 0H24V100H0Z', A = 'M50 0H65L102 100H76L70.1 84H31.9L26 100H0L37 0ZM51 62H40.1L51 32.4L61.9 62Z', N = 'M0 0H25L62 60V0H84V100H59L22 40V100H0Z';
  const c = (x) => Math.max(0, Math.min(1, x)), sai = (x) => 1 - (1 - c(x)) ** 4, meio = (x) => (c(x) < .5 ? 4 * c(x) ** 3 : 1 - (-2 * c(x) + 2) ** 3 / 2), pos = (x) => `translate(${x.toFixed(2)} 0)`;
  // Posições finais: D em 0, IA em 104, NA em 247; a palavra toda mede 441.
  const ABRE = 1, MONTADA = ABRE + .8, FECHA = MONTADA + 10, VOLTA = FECHA + .8, letra = (d, x = 0) => `<path fill-rule="evenodd" d="${d}"${x ? ` transform="translate(${x} 0)"` : ''}/>`, ia = `${letra(I)}${letra(A, 32)}`;
  const DESENHO = `<svg class="marca" viewBox="-14 -16 469 132" role="img" aria-label="DIANA"><defs><clipPath id="lg-i"><path d="${I}"/></clipPath><clipPath id="lg-a"><path clip-rule="evenodd" d="${A}"/></clipPath><clipPath id="lg-e"><path/></clipPath><clipPath id="lg-d"><path/></clipPath>
<linearGradient id="lg-l"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".38" stop-color="#fff" stop-opacity=".55"/><stop offset=".5" stop-color="#fff"/><stop offset=".62" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<filter id="lg-n" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="8"/></filter><filter id="lg-b" filterUnits="userSpaceOnUse" x="-14" y="-16" width="469" height="132"><feGaussianBlur stdDeviation="7"/><feComponentTransfer><feFuncA type="linear" slope="2"/></feComponentTransfer></filter>
<g id="lg-v"><g clip-path="url(#lg-i)">${letra(I)}</g><g transform="translate(32 0)"><g clip-path="url(#lg-a)">${letra(A)}</g></g></g>
<mask id="lg-m" maskUnits="userSpaceOnUse" x="-14" y="-16" width="469" height="132"><g fill="#fff"><path fill-rule="evenodd" d="${D}"/><g transform="translate(247 0)">${letra(N)}${letra(A, 92)}</g></g><use href="#lg-v" x="104" fill="none" stroke="#fff" stroke-width="13" stroke-miterlimit="12"/></mask></defs>
<g class="ia" filter="url(#lg-n)" opacity=".5" fill="none" stroke="#ff2148" stroke-width="7">${ia}</g><g clip-path="url(#lg-e)"><path class="d" fill="#eceef2" fill-rule="evenodd" d="${D}"/></g><g clip-path="url(#lg-d)"><g class="na" fill="#eceef2">${letra(N)}${letra(A, 92)}</g></g><use class="ia" href="#lg-v" fill="none" stroke="#ff2148" stroke-width="13" stroke-miterlimit="12"/>
<g class="lz" visibility="hidden"><g filter="url(#lg-b)"><g mask="url(#lg-m)"><path fill="url(#lg-l)" d="M0 -16H120V116H0Z"/></g></g><g mask="url(#lg-m)"><path fill="url(#lg-l)" d="M0 -16H120V116H0Z"/></g></g></svg>`;
  const casa = document.querySelector('#logo'); casa.innerHTML = DESENHO; const q = (s) => casa.querySelector(s), todos = (s) => [...casa.querySelectorAll(s)], el = { ia: todos('.ia'), d: q('.d'), na: q('.na'), e: q('#lg-e path'), dir: q('#lg-d path'), lz: q('.lz'), faixa: todos('.lz path[fill]') };
  // p: quanto a palavra está aberta (0 a 1); s: onde está a luz (0 a 1)
  function pintar(p, s) {
    const x = 153.5 + (104 - 153.5) * p; el.ia.forEach((g) => g.setAttribute('transform', pos(x))); el.d.setAttribute('transform', pos(x - 104 + 104 * (1 - p))); el.na.setAttribute('transform', pos(x + 143 - 207 * (1 - p)));
    el.e.setAttribute('d', `M-14 -16H${x - 4}V116H-14Z`); el.dir.setAttribute('d', `M${x + 98} -16V0L${x + 136} 100V116H460V-16Z`); const luz = s > 0 && s < 1; el.lz.setAttribute('visibility', luz ? 'visible' : 'hidden'); if (luz) el.faixa.forEach((f) => f.setAttribute('transform', `translate(${(-170 + (meio(s) * .5 + s * .5) * 700).toFixed(1)} 0) skewX(-18)`));
  }
  function quadro(t) { if (t < MONTADA) pintar(sai((t - ABRE) / .8), 0); else if (t < FECHA) pintar(1, t < MONTADA + 5 ? c((t - MONTADA - .05) / .9) : 1 - c((t - FECHA + .95) / .9)); else pintar(1 - meio((t - FECHA) / .8), 0); }
  const PAUSAS = [[0, ABRE], [MONTADA + 1, FECHA - 1]]; let modo = null, t0 = 0, rel = 0, qa = 0;
  function andar() {
    if (!modo) return; if (document.hidden) { rel = setTimeout(andar, 1000); return; } const t = ((performance.now() - t0) / 1000) % VOLTA, pausa = PAUSAS.find(([a, b]) => t >= a && t < b); quadro(t);
    if (pausa) rel = setTimeout(andar, (pausa[1] - t) * 1000 + 5); else qa = requestAnimationFrame(andar);
  }
  return { VOLTA, quadro, mostrar(mexe) { const m = mexe && !matchMedia('(prefers-reduced-motion: reduce)').matches; if (m === modo) return; modo = m; clearTimeout(rel); cancelAnimationFrame(qa); if (m) { t0 = performance.now(); andar(); } else pintar(1, 0); } };
})();
Logo.mostrar(true);
