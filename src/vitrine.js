'use strict'; // O que a tela da seleção mostra ao lado das runas: itens em ordem de compra, situacionais e a ordem das habilidades
const HAB = require('../dados/habilidades.json');
const avesso = (motor, estilo) => (id) => { const s = (motor.item(id) || {}).stats || {}; return estilo === 'AD' ? s.ap > 0 && !(s.ad > 0) : estilo === 'AP' ? s.ad > 0 && !(s.ap > 0) : false; };
// O OP.GG dá 15 níveis. Os três últimos são o que falta para 5/5/5/3.
function ate18(o) { const l = String(o || '').split('').filter((x) => 'QWER'.includes(x)); if (l.length < 15) return []; const n = (k) => l.filter((x) => x === k).length; while (l.length < 18) l.push((l.length === 15 || l.length > 15) && n('R') < 3 ? 'R' : ['Q', 'W', 'E'].find((k) => n(k) < 5) || 'R'); return l.slice(0, 18); }
// Qual habilidade fecha primeiro.
const prioridade = (l) => ['Q', 'W', 'E'].map((k) => [k, l.reduce((a, x, i) => (x === k ? [...a, i] : a), [])[4] ?? 99]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
function vitrine(motor, id, build, estilo, coreDele, usados = []) {
  if (!build) return null; const fora = avesso(motor, estilo), ok = (i) => motor.item(i) && !fora(i), core = ((coreDele || build.core || {}).ids || []).filter((i) => motor.item(i)), ini = (build.inicio || {}).ids || [], inicio = (ini.some(fora) ? (estilo === 'AD' ? [1055, 2003] : [1056, 2003, 2003]) : ini).filter((i) => motor.item(i)), bota = ((build.bota || {}).ids || []).filter((i) => motor.item(i)).slice(0, 1);
  const op = [build.quarto, build.quinto, build.sexto].map((l) => (l || []).filter(Boolean).flatMap((x) => x.ids).filter((i) => ok(i) && motor.item(i).final && !motor.item(i).bota)), completos = [...core, ...bota]; if (completos.length > 1 && bota.length) completos.splice(1, 0, completos.pop());
  for (const l of op) { const x = l.find((i) => !completos.includes(i)); if (x && completos.length < 6) completos.push(x); } const ordem = []; for (const i of completos.slice(0, 4)) { for (const p of motor.item(i).de || []) if (motor.item(p)) ordem.push(p); ordem.push(i); }
  const l = ate18(build.ordem); return { inicio, ordem: ordem.slice(0, 16), completos, situacionais: [...new Set([...op.flat(), ...usados.filter((i) => ok(i) && motor.item(i).final && !motor.item(i).bota)])].filter((i) => !completos.includes(i)).slice(0, 7), hab: l.length ? { ordem: l, prioridade: prioridade(l), icones: HAB[id] || null, taxa: build.ordemTaxa || null } : null, feiticos: build.feiticos, feitTaxa: build.feitTaxa || null };
}
module.exports = { vitrine, ate18, prioridade };
