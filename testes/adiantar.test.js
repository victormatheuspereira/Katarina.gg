'use strict';
const test = require('node:test'), ok = require('node:assert/strict'); const { Opgg } = require('../src/opgg');
const novo = (rpc) => new Opgg({ builds: { ligar: async () => {}, rpc }, regiao: () => 'BR', campeoes: {} }), J = { region: 'BR', conta: { nome: 'Jogador Um', tag: 'BR1' } }, vazio = { content: [{ type: 'text', text: JSON.stringify({ data: { game_history: [] } }) }] };
test('partidas adiantadas: um pedido só, e a próxima leitura busca de novo', async () => { let n = 0; const o = novo(async () => { n++; return vazio; }); o.adiantar('jogador um', 'br1'); await o.partidas(J); ok.equal(n, 1); await o.partidas(J); ok.equal(n, 2); });
test('o pedido adiantado falhou: pede de novo, sem erro solto', async () => { let n = 0; const o = novo(async () => { if (!n++) throw new Error('rede'); return vazio; }); o.adiantar('jogador um', 'br1'); ok.deepEqual(await o.partidas(J), { games: { games: [] } }); ok.equal(n, 2); });
