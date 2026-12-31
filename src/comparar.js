'use strict';
/* Durante a partida: próxima habilidade, valor dos itens, farm contra o rival e contra o seu normal, e volta dos inibidores.
 * Usa só o que a API oficial da partida entrega e que já aparece no placar do jogo. */
const { P } = require('./selva');
const TECLAS = ['Q', 'W', 'E', 'R'];
// Ordem do patch + níveis que você já tem = o que subir agora. Se você saiu da ordem, segue do ponto em que está.
const JA_TEM_R = new Set(['Elise', 'Nidalee', 'Karma', 'Jayce']); // começam com um nível de R de graça
function habilidade(ordem, hab, nivel, campeao) {
  if (!ordem || !hab) return null; if (JA_TEM_R.has(campeao)) hab = { ...hab, R: Math.max(0, hab.R - 1) }; const outro = [0, 1].includes(ordem.split('R').length - 1) || ordem.split('R').length > 3; // Jayce e Udyr sobem as habilidades de outro jeito
  const conta = { Q: 0, W: 0, E: 0, R: 0 }, tem = TECLAS.reduce((s, k) => s + hab[k], 0), livres = Math.max(0, nivel - tem);
  const prioridade = ['Q', 'W', 'E'].map((k) => ({ k, fim: ordem.split('').reduce((u, x, i, l) => (x === k && l.slice(0, i + 1).filter((z) => z === k).length <= 5 ? i : u), 99) })).sort((a, b) => a.fim - b.fim).map((x) => x.k);
  if (tem >= 18) return { proxima: null, livres: 0, prioridade }; const cabe = (k) => (outro ? hab[k] < (k === 'R' && !ordem.includes('R') ? 0 : 6) : k === 'R' ? hab.R < Math.min(3, nivel >= 16 ? 3 : nivel >= 11 ? 2 : nivel >= 6 ? 1 : 0) : hab[k] < Math.min(5, Math.ceil(nivel / 2)));
  let proxima = null; for (const k of ordem) { conta[k]++; if (conta[k] > hab[k] && cabe(k)) { proxima = k; break; } }
  if (!proxima) proxima = ['R', ...prioridade].find(cabe) || null; return { proxima, livres: proxima ? livres : 0, prioridade };
}
const valor = (motor, itens) => itens.reduce((s, i) => { const x = motor.item(i); return s + (x && !x.consumivel ? x.preco || 0 : 0); }, 0);
function comparar(p, motor, normal) {
  const v = (j) => valor(motor, j.itens), r = p.eu.posicao ? p.inimigos.find((j) => j.posicao === p.eu.posicao) : null, min = Math.max(1, p.seg / 60), soma = (l) => l.reduce((s, j) => s + v(j), 0), eu = v(p.eu), abates = p.eu.kills + p.aliados.reduce((s, j) => s + j.kills, 0);
  return { eu, time: p.inimigos.length ? eu + soma(p.aliados) - soma(p.inimigos) : null, farm: +(p.eu.cs / min).toFixed(1), cs: p.eu.cs, participacao: abates ? Math.min(1, (p.eu.kills + p.eu.assist) / abates) : null,
    rival: r ? { id: r.campeao, nome: (motor.campeao(r.campeao) || {}).nome || r.campeao, valor: v(r), itens: eu - v(r), cs: r.cs, farm: +(r.cs / min).toFixed(1), nivel: r.nivel, visao: r.visao, kda: [r.kills, r.mortes, r.assist] } : null, normal: normal || null };
}
// Inibidores: T1 é o lado azul, T2 o vermelho; L em cima, C no meio, R embaixo. Voltam em 5 minutos.
const INIB = { ORDER: { L: P(1171, 3571), C: P(3203, 3208), R: P(3452, 1236) }, CHAOS: { L: P(11261, 13676), C: P(11598, 11667), R: P(13604, 11316) } };
function qualInibidor(n) { const m = /T(1|2|Order|Chaos)_([LCR])/i.exec(String(n || '')); if (!m) return null; return { time: /1|order/i.test(m[1]) ? 'ORDER' : 'CHAOS', rota: m[2].toUpperCase() }; }
function inibidores(p) {
  const o = {}; for (const e of p.eventos) { const n = e.InhibKilled || e.InhibRespawned, q = n && qualInibidor(n); if (!q) continue; const k = q.time + q.rota; if (e.EventName === 'InhibKilled') o[k] = { id: k, ...INIB[q.time][q.rota], meu: q.time === p.eu.time, rota: q.rota, volta: e.EventTime + 300 }; else if (e.EventName === 'InhibRespawned') delete o[k]; }
  return Object.values(o).map((x) => ({ ...x, em: Math.ceil(x.volta - p.seg) })).filter((x) => x.em > 0);
}
module.exports = { habilidade, valor, comparar, inibidores, qualInibidor };
