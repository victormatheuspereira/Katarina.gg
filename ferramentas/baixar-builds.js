'use strict';
const fs = require('fs'), path = require('path'); const { Builds } = require('../src/builds'); const cat = require('../dados/catalogo.json');
(async () => {
  const b = new Builds(); const out = {}, erros = []; const arq = path.join(__dirname, '../dados/builds.json');
  const chute = (c) => ({ marksman: 'adc', support: 'support', mage: 'mid', assassin: 'mid', tank: 'top', fighter: 'top' })[c.papeis[0]];
  await b.buscar('Ahri', 'mid'); const fila = Object.values(cat.campeoes);
  const trabalho = async () => { for (let c; (c = fila.shift());) { try {
    const a = chute(c), r = await b.buscar(c.id, a), ps = r.posicoes.filter((p) => p.taxa >= .1).sort((x, y) => y.taxa - x.taxa); const rotas = {};
    for (const p of ps.slice(0, 3)) { const x = p.pos === a ? r : await b.buscar(c.id, p.pos); if (x.build.core) rotas[p.pos] = { ...x.build, vit: p.vit, jogos: p.jogos }; }
    out[c.id] = { principal: Object.keys(rotas)[0], rotas };
  } catch (e) { erros.push(c.id + ': ' + e.message); } } };
  await Promise.all(Array.from({ length: 5 }, trabalho));
  fs.writeFileSync(arq, JSON.stringify({ v: 2, versao: cat.versao, fonte: 'OP.GG', data: new Date().toISOString().slice(0, 10), builds: out }));
  fs.writeFileSync(path.join(__dirname, '../dados/forca.json'), JSON.stringify({ data: new Date().toISOString().slice(0, 10), lista: await b.forca(cat.campeoes) }));
  console.log(Object.keys(out).length, 'campeões', Object.values(out).reduce((s, x) => s + Object.keys(x.rotas).length, 0), 'builds; erros:', erros.join(' | ') || 'nenhum');
})();
