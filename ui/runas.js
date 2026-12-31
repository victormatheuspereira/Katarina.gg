'use strict';
let RUNAS = { estilos: [], frag: [] }, vistaRunas = ''; const icRuna = (ic, n = '') => `<img alt="${esc(n)}" src="${DD}img/${ic}">`, pedir = (o) => `data-r='${esc(JSON.stringify(o))}'`;
const estilo = (id) => RUNAS.estilos.find((e) => e.id === id) || { filas: [[]], nome: '' }, runaDe = (id) => { for (const e of RUNAS.estilos) for (const f of e.filas) for (const r of f) if (r.id === id) return r; return { nome: '', ic: '' }; };
const pct = (x) => Math.round(x * 100) + '%';
function situacao(r) {
  if (r.cheio) return `<div class="capsula sit"><b>Você não tem página de runas livre no LoL.</b><span>${r.cheio.nome ? `Posso usar a página "${esc(r.cheio.nome)}". O que está nela será substituído.` : 'Apague uma página no cliente e tente de novo.'}</span>${r.cheio.nome ? `<button class="forte" ${pedir({ aplicar: 1, trocar: 1 })}>Usar essa página</button>` : `<button class="forte" ${pedir({ aplicar: 1 })}>Tentar de novo</button>`}</div>`;
  const tx = r.noCliente ? 'Estas runas estão no seu cliente.' : r.erro ? esc(r.erro) : r.parou ? 'Você mudou as runas no cliente, então parei de trocar.' : r.emSelecao && E.cfg.runasAuto && !r.fechado ? 'Coloco no cliente quando você confirmar o campeão.' : '';
  return `<div class="jun acao">${r.noCliente ? '' : `<button class="forte" ${pedir({ aplicar: 1 })}>Colocar no cliente</button>`}${r.origem === 'mao' ? `<button class="leve" ${pedir({ salvar: 1 })}>Salvar como minha runa</button>` : ''}${r.origem === 'minha' ? `<button class="leve" ${pedir({ apagar: 1 })}>Apagar minha runa</button>` : ''}${tx ? `<span class="${r.noCliente ? 'vit' : ''}">${tx}</span>` : ''}</div>`;
}
function editor(g) {
  const p = estilo(g.p), s = estilo(g.s), bt = (r, on, d, c = '') => `<button class="ru ${on ? 'on' : ''} ${c}" aria-pressed="${on}" aria-label="${esc(r.nome)}" title="${esc(r.nome)}${r.desc ? '. ' + esc(r.desc) : ''}" ${pedir({ mexer: d })}>${icRuna(r.ic)}</button>`, trilha = (tipo, id, fora) => `<div class="tri">${RUNAS.estilos.filter((e) => e.id !== fora).map((e) => bt(e, e.id === id, { tipo, id: e.id }, 'est')).join('')}</div>`;
  return `<div class="palco"><div><div class="nmr">${trilha('p', g.p)}</div>${p.filas.map((f, k) => `<div class="fr ${k ? '' : 'chave'}">${f.map((r) => bt(r, g.pr.includes(r.id), { tipo: 'pr', id: r.id })).join('')}</div>`).join('')}</div>
  <div><div class="nmr">${trilha('s', g.s, g.p)}</div>${s.filas.slice(1).map((f) => `<div class="fr">${f.map((r) => bt(r, g.sr.includes(r.id), { tipo: 'sr', id: r.id })).join('')}</div>`).join('')}<div class="frag">${RUNAS.frag.map((f, k) => `<div class="fr mini">${f.map((r) => bt(r, g.mod[k] === r.id, { tipo: 'mod', id: r.id, fila: k })).join('')}</div>`).join('')}</div></div></div>`;
}
