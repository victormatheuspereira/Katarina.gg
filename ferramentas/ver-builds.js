const { Motor } = require('../src/motor'); const cat = require('../dados/catalogo.json'); const m = new Motor(cat, new (require('../src/builds').Builds)(require('../dados/builds.json')));
const times = { AD: ['Darius', 'LeeSin', 'Zed', 'Jinx', 'Leona'], AP: ['Mordekaiser', 'Lillia', 'Syndra', 'Kaisa', 'Lux'], TANQUE: ['Ornn', 'Sejuani', 'Galio', 'Jhin', 'Braum'], CURA: ['Aatrox', 'Warwick', 'Vladimir', 'Samira', 'Soraka'] };
times.NEUTRO = ['Renekton', 'Vi', 'Orianna', 'Ashe', 'Nami'];
const quem = process.argv.slice(2);
for (const c of quem) for (const [n, t] of Object.entries(times)) {
  const r = m.recomendar({ campeao: c, nivel: 9, itens: [], ouro: 1300, minuto: 9 }, ['Garen', 'Amumu', 'Ashe', 'Nami'].map((campeao) => ({ campeao, nivel: 9 })), t.map((campeao) => ({ campeao, nivel: 9 })));
  console.log(`${c.padEnd(10)} x ${n.padEnd(6)} ${r.rota.padEnd(7)} [${r.bota ? r.bota.nome : '-'}]`, [r.proximo, ...r.depois].map((x) => x.nome + (x.motivos[0] ? '*' : '')).join(' > '));
}
