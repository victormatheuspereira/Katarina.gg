'use strict';
/* Relógio de todos os campos do mapa. O LoL desenha um losango laranja em cada campo vivo do minimapa e o apaga quando o time da pessoa
 * vê o campo ser feito. O app só olha esses 14 pontos: se o ícone sumiu, começa o relógio. Campo feito onde o time não tem visão continua
 * com o ícone no jogo, e aqui também continua sem relógio: nada além do que já está na tela da pessoa. */
const { VOLTA, NASCE } = require('./selva');
// Centro de cada ícone, medido em telas reais (0 a 1 dentro do minimapa).
const ONDE = {
  'ORDER.azul': [.258, .463], 'ORDER.gromp': [.152, .435], 'ORDER.lobos': [.258, .562], 'ORDER.raptores': [.481, .643], 'ORDER.vermelho': [.524, .723], 'ORDER.krugs': [.568, .825],
  'CHAOS.azul': [.753, .533], 'CHAOS.gromp': [.854, .569], 'CHAOS.lobos': [.75, .439], 'CHAOS.raptores': [.527, .357], 'CHAOS.vermelho': [.479, .263], 'CHAOS.krugs': [.439, .177],
  'rio.cima': [.299, .358], 'rio.baixo': [.709, .655],
};
const IDS = Object.keys(ONDE), tipo = (id) => id.split('.')[1];
const chao = (r, g, b) => r + g + b < 135 || (Math.abs(r - g) < 22 && b <= g + 4 && b > g * .5) || (r < 75 && g > 35 && b > g && b < 225);
/* Lê os pontos em uma imagem BGRA. l = { x, y, lado } do minimapa. Guarda como é o chão em volta de cada campo enquanto o ícone está lá:
 * assim, um campeão parado em cima do ícone não passa por campo feito. */
class Leitor {
  constructor() { this.chao = {}; }
  ler(px, W, H, l) {
    const o = {}, k = l.lado / 258, r0 = 5.5 * k, r1 = 9 * k;
    for (const id of IDS) {
      const cx = l.x + ONDE[id][0] * l.lado, cy = l.y + ONDE[id][1] * l.lado; let lar = 0, cinza = 0, dentro = 0, terra = 0, n = 0; const anel = new Float32Array(16), qt = new Uint16Array(16);
      for (let y = Math.max(0, Math.floor(cy - r1)); y <= Math.min(H - 1, cy + r1); y++) for (let x = Math.max(0, Math.floor(cx - r1)); x <= Math.min(W - 1, cx + r1); x++) {
        const dx = x + .5 - cx, dy = y + .5 - cy, d = Math.hypot(dx, dy); if (d > r1) continue; const p = (y * W + x) * 4, b = px[p], g = px[p + 1], r = px[p + 2]; n++; if (chao(r, g, b)) terra++;
        if (d <= r0) { dentro++; if (r > 120 && r > g * 1.2 && g > b * 1.35 && r - b > 70) lar++; else if (r > 105 && r < 215 && Math.abs(r - g) < 14 && Math.abs(g - b) < 14) cinza++; } else if (d > r0 * 1.15) { const s = Math.floor((Math.atan2(dy, dx) / Math.PI + 1) * 8) % 16; anel[s] += r + g + b; qt[s]++; }
      }
      for (let i = 0; i < 16; i++) anel[i] = qt[i] ? anel[i] / qt[i] : 0; const f = lar / dentro, t = terra / n;
      if (f >= .06 && f <= .4 && t > .45) { o[id] = 'vivo'; this.chao[id] = anel; } else if (cinza / dentro > .12 && t > .5) o[id] = 'cinza'; else o[id] = lar === 0 && t > .9 && (!this.chao[id] || parecido(anel, this.chao[id])) ? 'vazio' : 'tampado';
    }
    return o;
  }
}
// O mesmo desenho, mesmo que a névoa clareie ou escureça uma parte.
function parecido(a, b) { let ma = 0, mb = 0; for (let i = 0; i < 16; i++) { ma += a[i] / 16; mb += b[i] / 16; } let ab = 0, aa = 0, bb = 0; for (let i = 0; i < 16; i++) { const x = a[i] - ma, y = b[i] - mb; ab += x * y; aa += x * x; bb += y * y; } return bb / 16 < 250 || aa / 16 < 250 || ab / Math.sqrt(aa * bb) > .45; }

class Campos {
  constructor() { this.c = Object.fromEntries(IDS.map((id) => [id, { em: 0, visto: false, vazios: 0, vivos: 0, desde: 0 }])); this.novos = []; }
  // Uma leitura do minimapa. Duas seguidas sem o ícone que estava lá valem como campo feito.
  ler(l, seg) {
    for (const id of IDS) {
      const c = this.c[id], v = l[id], morto = c.em > seg; if (!v) continue;
      if (v === 'vivo') { c.vazios = 0; if (morto && ++c.vivos < (c.em - seg <= 15 ? 2 : 4)) continue; c.vivos = 0; if (morto) { c.em = 0; this.novos.push({ id, vivo: true }); } c.visto = true; }
      else if (v !== 'tampado') { c.vivos = 0; if (morto || !c.visto) continue; if (!c.vazios++) c.desde = seg; if (c.vazios >= 2) this.feito(id, c.desde - 1); }
    }
  }
  feito(id, seg) { const c = this.c[id]; if (!c) return; Object.assign(c, { em: seg + VOLTA[tipo(id)], visto: false, vazios: 0, vivos: 0 }); this.novos.push({ id, seg }); }
  /* Junta com a selva de quem é caçador: o que o minimapa mostrou acerta o palpite do ouro, e o palpite do ouro (ou o atalho) liga o relógio na hora. */
  passo(seg, time, selva) {
    const n = this.novos.splice(0); if (selva) {
      const meu = (id) => (id.startsWith('rio.') || id.startsWith(time + '.') ? tipo(id) : null);
      for (const x of n) { const k = meu(x.id), s = k && selva.campos[k]; if (!s) continue; if (x.vivo) s.em = Math.min(s.em, seg); else if (s.em <= seg) selva.marcar(k, x.seg); else if (Math.abs(s.em - x.seg - VOLTA[k]) > 3) s.em = x.seg + VOLTA[k]; }
      for (const id of IDS) { const k = meu(id), s = k && selva.campos[k]; if (s && (s.feito || s.em === NASCE[k]) && s.em > seg) this.c[id].em = s.em; else if (s && this.c[id].em > seg) this.c[id].em = 0; }
    }
    this.vistos = n; return IDS.map((id) => ({ id, tipo: tipo(id), x: ONDE[id][0], y: ONDE[id][1], em: Math.ceil(this.c[id].em - seg), meu: id.startsWith(time + '.') })).filter((x) => x.em > 0 && (x.em < 151 || VOLTA[x.tipo] === 300 || seg > 120));
  }
}
module.exports = { Campos, Leitor, IDS, ONDE };
