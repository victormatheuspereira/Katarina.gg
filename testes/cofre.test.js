'use strict';
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'); const { nomeDoCofre, anotar, mudar } = require('../src/cofre');
const pasta = (t, c) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cofre-')); if (c) fs.writeFileSync(d + '/ajustes.json', JSON.stringify(c)); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; }, ver = (d) => JSON.parse(fs.readFileSync(d + '/ajustes.json', 'utf8'));
test('cofre do Mac: app novo já nasce com o nome DIANA', (t) => { ok.equal(nomeDoCofre(pasta(t)), 'DIANA'); const d = pasta(t, { volume: .4 }); ok.equal(nomeDoCofre(d), 'DIANA'); anotar(d); ok.deepEqual(ver(d), { volume: .4, cofre: 'DIANA' }); });
test('quem já tinha chave guardada: ela muda de cofre, e o resto dos ajustes fica igual', async (t) => {
  const d = pasta(t, { chaveOnze: 'velho:abc', passeSite: 'velho:xyz', volume: .4 }); ok.equal(nomeDoCofre(d), 'katarina.gg'); anotar(d); ok.equal(ver(d).cofre, undefined);
  ok.equal(await mudar(d, (x) => x.replace('velho:', ''), async (a) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, 'novo:' + v]))), true); ok.deepEqual(ver(d), { chaveOnze: 'novo:abc', passeSite: 'novo:xyz', volume: .4, cofre: 'DIANA' }); ok.equal(nomeDoCofre(d), 'DIANA'); ok.equal(await mudar(d, () => ok.fail(), () => ok.fail()), false);
});
test('a pessoa negou, ou o cofre novo falhou: nada se perde', async (t) => { const c = { chaveOnze: 'velho:abc' }, d = pasta(t, c); await ok.rejects(mudar(d, () => { throw new Error('negado'); }, async (a) => a)); await ok.rejects(mudar(d, (x) => x, async () => ({}))); ok.deepEqual(ver(d), c); ok.equal(nomeDoCofre(d), 'katarina.gg'); });
