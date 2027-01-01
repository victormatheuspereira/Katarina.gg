'use strict'; const { test } = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { NOME, MARCA, nosso } = require('../src/marca'), { Opgg, campeoesDe, limpar } = require('../src/opgg'), { Minhas } = require('../src/minhas'), cat = require('../dados/catalogo.json');
test('as páginas do app são reconhecidas com o nome novo e com os antigos, e as da campeã Diana ficam em paz', () => {
  for (const t of [`${MARCA} Ahri x Zed`, 'katarina.gg Katarina meio', 'LOL Coach Jinx']) ok.equal(nosso(t), true, t); for (const t of ['Diana mid', 'DIANA JG', 'Diana: full ap', '', null]) ok.equal(nosso(t), false, String(t)); ok.equal(NOME, 'DIANA');
});
test('nenhuma tela mostra o nome antigo', () => { const d = path.join(__dirname, '../ui'); for (const f of fs.readdirSync(d).filter((x) => /\.(js|html|css)$/.test(x))) ok.doesNotMatch(fs.readFileSync(path.join(d, f), 'utf8'), /katarina\.gg/i, f); });
test('nomes de campeão do OP.GG viram os do app, e o nick perde as marcas invisíveis', () => { const de = campeoesDe(cat.campeoes); for (const [a, b] of [["Kai'Sa", 'Kaisa'], ['Wukong', 'MonkeyKing'], ['Nunu & Willump', 'Nunu'], ['Lee Sin', 'LeeSin'], ['LeBlanc', 'Leblanc'], ['Diana', 'Diana']]) ok.equal(de(a), b); ok.equal(limpar('\u2066Jogador  Um\u2069 '), 'Jogador Um'); });
test('com o LoL fechado, a busca usa o OP.GG e as sugestões vêm da memória', async () => {
  const og = { nomeDe: (x) => x, regiao: () => 'BR', jogador: async (n, t) => (/^jogador$/i.test(n) ? { region: 'BR', quando: 1, conta: { nome: 'Jogador', tag: t.toUpperCase(), icone: 1, nivel: 30 }, filas: { queueMap: {} }, melhor: {} } : null), partidas: async () => ({ games: { games: [] } }) };
  const m = new Minhas({ acesso: () => null, nomeDe: null, mudou() {}, anotar() {}, opgg: og }); ok.deepEqual(await m.sugerir('jog'), []); await m.procurar('\u2066Jogador\u2069', 'br1'); ok.equal(m.dados.conta.nome, 'Jogador'); ok.equal(m.dados.fonte, 'opgg');
  ok.deepEqual((await m.sugerir('jog')).map((x) => [x.nome, x.tag, x.de]), [['Jogador', 'BR1', 'Busca recente']]); ok.deepEqual(await m.sugerir('jogador#kr'), []); ok.equal((await m.conferir('jogador')).tag, 'BR1'); ok.equal(await m.conferir('ninguem'), null); await ok.rejects(m.procurar('ninguem', 'BR1'), /Não encontrei/); await m.passo(); ok.equal(m.dados.conta.nome, 'Jogador');
});
