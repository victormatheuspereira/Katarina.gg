'use strict';
// node ferramentas/gerar-catalogo.js <pasta com en_US_item.json, pt_BR_item.json, pt_BR_champion.json, cd.json, itembin.json>
const fs = require('fs'), path = require('path');
const { lerItens } = require('../src/ler-itens'); const S = require('../src/siglas');
const dir = process.argv[2]; const j = (f) => JSON.parse(fs.readFileSync(path.join(dir, f)));
const en = j('en_US_item.json'), pt = j('pt_BR_item.json').data, ch = j('pt_BR_champion.json').data, cd = j('cd.json'), bin = j('itembin.json');
const grupos = {};
for (const v of Object.values(bin)) if (v && v.__type === 'ItemData' && v.itemID < 10000) {
  const g = (v.mItemGroups || []).filter((x) => bin[x] && bin[x].mMaxGroupOwnable === 1 && !/MythicItems/.test(x));
  if (g.length) grupos[v.itemID] = g.map((x) => x.replace('Items/ItemGroups/', ''));
}
const itens = lerItens(en.data, pt, grupos);
const usados = {}; for (const i of Object.values(itens)) for (const g of i.grupos) usados[g] = (usados[g] || 0) + 1;
for (const i of Object.values(itens)) i.grupos = i.grupos.filter((g) => usados[g] > 1);
const campeoes = {}, linhas = fs.readFileSync(path.join(__dirname, 'campeoes.txt'), 'utf8').split('\n').filter((l) => l && l[0] !== '#');
for (const l of linhas) {
  const [id, rotas] = l.split('|'); const c = ch[id]; if (!c) throw Error('campeão ' + id);
  const st = c.stats, k = cd[id], rec = new Set();
  for (const r of k.rec || []) for (const g of r.r) for (const x of g) { const n = Number(String(x).split('/')[1]); if (itens[n] && itens[n].final) rec.add(n); }
  campeoes[id] = {
    id, nome: c.name, papeis: k.roles, dano: k.tac.damageType.slice(1), alcance: k.tac.attackType === 'ranged' ? 'longe' : 'perto', cc: k.play.crowdControl, resist: k.play.durability,
    base: { vida: st.hp, vidaN: st.hpperlevel, arm: st.armor, armN: st.armorperlevel, rm: st.spellblock, rmN: st.spellblockperlevel, ad: st.attackdamage, as: st.attackspeed },
    mana: c.partype === 'Mana', riot: [...rec],
    rotas: rotas.split(';').map((r) => { const [nome, arq, core] = r.split(':'); return { nome, arq, core: core.split(',').map((s) => { if (!S[s] || !itens[S[s]]) throw Error(id + ' ' + s); return S[s]; }) }; }),
  };
}
const falta = Object.keys(ch).filter((k) => !campeoes[k]); if (falta.length) throw Error('faltam ' + falta);
fs.writeFileSync(path.join(__dirname, '../dados/catalogo.json'), JSON.stringify({ versao: en.version, itens, campeoes }));
const f = Object.values(itens).filter((i) => i.final);
console.log('patch', en.version, Object.keys(campeoes).length, 'campeões', Object.keys(itens).length, 'itens', f.length, 'finais');
for (const [k, v] of Object.entries(S)) if (!itens[v]) console.log('sigla sem item', k, v);
console.log('finais sem sigla:', f.filter((i) => !Object.values(S).includes(i.id)).map((i) => i.id + ' ' + i.nome).join(', '));
console.log('siglas não finais:', Object.entries(S).filter(([k, v]) => itens[v] && !itens[v].final && !itens[v].bota).map((x) => x[0]).join());
