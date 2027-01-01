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
const TOM = 5, LARANJA = 9, VOLTA_MAX = 36, BORDA = 7, COBRE = .74; // o quanto a bolinha cobre: igual a .bo em ui/mapa.css
class Leitor {
  constructor() { this.chao = {}; this.bola = {}; }
  /* bolas: { id: desenho } dos campos que têm uma bolinha do próprio app em cima. Ela deixa passar um pouco do que está embaixo: o app guarda como o ponto
   * fica com o campo vivo e percebe quando o laranja do ícone some dali. Se o resto em volta também mudou, tem um campeão em cima, e não vale.
   * relogios: os campos com o relógio do app em cima. Os números são brancos e pretos, e um pouco transparentes, então o laranja que aparece ali é o ícone: o campo ainda está vivo. */
  ler(px, W, H, l, bolas = {}, relogios = []) {
    const o = {}, k = l.lado / 258, r0 = 5.5 * k, r1 = 7.6 * k;
    for (const id of IDS) {
      if (id in bolas) { o[id] = this.sob(px, W, H, l, id, bolas[id]); continue; } delete this.bola[id]; const cx = l.x + ONDE[id][0] * l.lado, cy = l.y + ONDE[id][1] * l.lado; let lar = 0, cinza = 0, outra = 0, dentro = 0, terra = 0, n = 0; const tom = [], anel = new Float32Array(16), qt = new Uint16Array(16);
      for (let y = Math.max(0, Math.floor(cy - r1)); y <= Math.min(H - 1, cy + r1); y++) for (let x = Math.max(0, Math.floor(cx - r1)); x <= Math.min(W - 1, cx + r1); x++) {
        const dx = x + .5 - cx, dy = y + .5 - cy, d = Math.hypot(dx, dy); if (d > r1) continue; const p = (y * W + x) * 4; const b = px[p], g = px[p + 1], r = px[p + 2]; n++; if (d < 3.6 * k) tom.push(r - g); const solo = chao(r, g, b); if (solo) terra++; else if (Math.max(r, g, b) - Math.min(r, g, b) > 40 && !(r > g && g > b)) outra++;
        if (d <= r0) { dentro++; if (r > 120 && r > g * 1.2 && g > b * 1.35 && r - b > 70) lar++; else if (r > 105 && r < 215 && Math.abs(r - g) < 14 && Math.abs(g - b) < 14) cinza++; } else if (d > r0 * 1.15) { const s = Math.floor((Math.atan2(dy, dx) / Math.PI + 1) * 8) % 16; anel[s] += r + g + b; qt[s]++; }
      }
      for (let i = 0; i < 16; i++) anel[i] = qt[i] ? anel[i] / qt[i] : 0; const f = lar / dentro, t = terra / n; if (relogios.includes(id)) { tom.sort((x, y) => y - x); const q = Math.ceil(tom.length / 5), m = tom.slice(0, q).reduce((s, x) => s + x, 0) / q; o[id] = m > TOM && outra / n < .02 ? 'vivo' : 'tampado'; continue; }
      if (f >= .06 && f <= .4 && t > .45) { o[id] = 'vivo'; this.chao[id] = anel; } else if (cinza / dentro > .12 && t > .5) o[id] = 'cinza'; else o[id] = lar === 0 && t > .9 && (!this.chao[id] || parecido(anel, this.chao[id])) ? 'vazio' : 'tampado';
    }
    return o;
  }
  // desenho: o nome do que está desenhado e, na laranja, a direção da linha que sai dela ('um1@30').
  sob(px, W, H, l, id, desenho) {
    if (!desenho) { delete this.bola[id]; return null; } const k = l.lado / 258, cx = l.x + ONDE[id][0] * l.lado, cy = l.y + ONDE[id][1] * l.lado, r = 7.4 * k, v = [], rg = [], gb = [], linha = Number(desenho.split('@')[1] ?? NaN);
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, cx + r); x++) {
      const dx = x + .5 - cx, dy = y + .5 - cy, d = Math.hypot(dx, dy) / k; if (d > 7.4) continue; const p = (y * W + x) * 4, g = Math.atan2(dy, dx) * 180 / Math.PI, fora = d > 5, s = fora ? 10 + Math.floor((g + 180) / 45) % 8 : d;
      v.push(s, px[p], px[p + 1], px[p + 2]); if (fora && !(Math.abs((g - linha + 540) % 360 - 180) < 35)) { rg.push(s, px[p + 2] - px[p + 1]); gb.push(px[p + 1] - px[p]); }
    }
    // Sem campeão em cima, a borda da bolinha tem uma cor só, fora as linhas.
    const meio = (t) => t.sort((x, y) => x - y)[t.length >> 1], A = meio(rg.filter((_, q) => q % 2)), B = meio([...gb]), cor = new Float32Array(8), qc = new Uint16Array(8); gb.forEach((b, q) => { const s = rg[q * 2] - 10; cor[s] += Math.abs(rg[q * 2 + 1] - A) + Math.abs(b - B); qc[s]++; });
    const fora = [...cor].map((x, q) => (qc[q] > 2 ? x / qc[q] : 0)).sort((x, y) => y - x);
    const chave = [desenho, W, H, l.x, l.y, l.lado].join(), a = this.bola[id]; if (!a || a.chave !== chave) { if (fora[Number.isNaN(linha) ? 1 : 2] > BORDA) return 'tampado'; this.bola[id] = { chave, v }; return 'novo'; }
    const dif = [], lado = new Float32Array(8), qt = new Uint16Array(8); for (let i = 0; i < v.length; i += 4) { if (v[i] < 3.6) dif.push(a.v[i + 3] - a.v[i + 1] - v[i + 3] + v[i + 1]); else if (v[i] >= 10) { lado[v[i] - 10] += Math.abs(a.v[i + 1] + a.v[i + 2] + a.v[i + 3] - v[i + 1] - v[i + 2] - v[i + 3]) / 3; qt[v[i] - 10]++; } }
    // O número tampa quase tudo: valem os pontos que mais mudaram. Em volta, cada lado conta separado: um campeão passando perto muda só um deles.
    dif.sort((x, y) => y - x); const n = Math.ceil(dif.length / 5), laranja = dif.slice(0, n).reduce((s, x) => s + x, 0) / n / (1 - COBRE), volta = Math.max(...lado.map((x, q) => x / Math.max(1, qt[q]))) / (1 - COBRE);
    return volta > VOLTA_MAX ? 'tampado' : laranja > LARANJA ? 'vazio' : laranja < LARANJA * .8 ? 'vivo' : 'tampado';
  }
}
// O mesmo desenho, mesmo que a névoa clareie ou escureça uma parte.
function parecido(a, b) { let ma = 0, mb = 0; for (let i = 0; i < 16; i++) { ma += a[i] / 16; mb += b[i] / 16; } let ab = 0, aa = 0, bb = 0; for (let i = 0; i < 16; i++) { const x = a[i] - ma, y = b[i] - mb; ab += x * y; aa += x * x; bb += y * y; } return bb / 16 < 250 || aa / 16 < 250 || ab / Math.sqrt(aa * bb) > .45; }

class Campos {
  constructor() { this.c = Object.fromEntries(IDS.map((id) => [id, { em: 0, visto: false, vazios: 0, vivos: 0, desde: 0, viu: 0, volta: 0, em_cima: 0, saiu: 0 }])); this.novos = []; this.marcas = []; }
  // Marcado pela pessoa, com o atalho. 0 desfaz a última marca.
  marcar(nome, seg, time) { const id = ONDE['rio.' + nome] ? 'rio.' + nome : time + '.' + nome, c = this.c[id]; if (!c) return; this.marcas.push([id, { ...c }]); this.feito(id, seg); }
  desfazer() { const m = this.marcas.pop(); if (m) Object.assign(this.c[m[0]], m[1]); }
  /* Uma leitura do minimapa. 'novo' é a primeira vez que dá para ver um ponto com bolinha: se alguém ficou em cima dele 6 s ou mais e saiu, o campo foi feito.
   * (Se não foi, o ícone continua lá, o app vê e tira o relógio.) Duas seguidas sem o ícone que estava lá valem como campo feito. */
  ler(l, seg) {
    let falta = false; for (const id of IDS) {
      const c = this.c[id], morto = c.em > seg; let v = l[id]; if (!v) continue; if (v === 'tampado') { c.em_cima = c.em_cima || seg; continue; } const parado = c.em_cima ? seg - c.em_cima : 0; c.em_cima = 0;
      if (v === 'novo') { c.visto = true; if (parado >= 6 && !morto) { this.feito(id, seg - .5); continue; } v = 'vivo'; }
      if (v === 'vivo') { c.vazios = 0; c.saiu = 0; c.viu = seg; if (morto) { if (!c.vivos++) c.volta = seg; if (c.vivos < 2 || seg - c.volta < (c.em - seg <= 15 ? 1 : 6)) continue; } c.vivos = 0; if (morto) { c.em = 0; this.novos.push({ id, vivo: true }); } c.visto = true; }
      else { c.vivos = 0; if (morto) continue;
        /* O app nunca viu este campo vivo porque alguém ficou em cima do ícone desde que ele nasceu. A pessoa saiu e o ícone não está mais lá: o campo foi feito agora. */
        if (!c.visto) { if (parado >= 5 && seg - parado >= NASCE[tipo(id)] - 5 && seg > NASCE[tipo(id)] + 5) { c.saiu = seg; falta = true; } else if (c.saiu && seg - c.saiu < 3) this.feito(id, c.saiu - .5); continue; } if (!c.vazios++) c.desde = Math.max(c.viu, seg - 2, (c.viu + seg) / 2); if (c.vazios >= 2) this.feito(id, c.desde); else falta = true; }
    }
    return falta; // sumiu um ícone: vale olhar de novo já
  }
  feito(id, seg) { const c = this.c[id]; if (!c) return; Object.assign(c, { em_cima: 0, saiu: 0, em: seg + VOLTA[tipo(id)], visto: false, vazios: 0, vivos: 0 }); this.novos.push({ id, seg }); }
  /* Junta com a selva de quem é caçador: o que o minimapa mostrou acerta o palpite do ouro, e o palpite do ouro (ou o atalho) liga o relógio na hora. */
  passo(seg, time, selva) {
    const n = this.novos.splice(0); if (selva) {
      const meu = (id) => (id.startsWith('rio.') || id.startsWith(time + '.') ? tipo(id) : null);
      for (const x of n) { const k = meu(x.id), s = k && selva.campos[k]; if (!s) continue; if (x.vivo) selva.engano(k, seg); else if (s.em <= seg) selva.marcar(k, x.seg); else if (Math.abs(s.em - x.seg - VOLTA[k]) > 3) s.em = x.seg + VOLTA[k]; }
      for (const id of IDS) { const k = meu(id), s = k && selva.campos[k]; if (s && (s.feito || s.em === NASCE[k]) && s.em > seg) this.c[id].em = s.em; else if (s && this.c[id].em > seg) this.c[id].em = 0; }
    }
    this.vistos = n; return IDS.map((id) => ({ id, tipo: tipo(id), x: ONDE[id][0], y: ONDE[id][1], em: Math.ceil(Math.max(this.c[id].em, NASCE[tipo(id)]) - seg), meu: id.startsWith(time + '.') })).filter((x) => x.em > 0);
  }
}
module.exports = { COBRE, Campos, Leitor, IDS, ONDE };
