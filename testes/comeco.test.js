'use strict'; // Itens e relógios só entram quando o jogo está na tela
const { test } = require('node:test'), ok = require('node:assert'), { Comeco } = require('../src/comeco'); const G = [{ EventName: 'GameStart', EventTime: .03 }];
test('carregamento com o relógio parado perto do zero não é partida, mesmo por minutos', () => { const c = new Comeco(); for (let i = 0; i < 240; i++) ok.equal(c.passo(.034, i > 100 ? G : []), false); });
test('começa em poucos segundos depois que o relógio anda, e uma pausa não volta', () => { const c = new Comeco(); for (let i = 0; i < 50; i++) c.passo(.03); const l = [1, 2, 3, 4].map((t) => c.passo(t, G)); ok.ok(l[1]); for (let i = 0; i < 100; i++) ok.ok(c.passo(4, G)); });
test('app aberto no meio da partida entra direto; partida nova volta a esperar', () => { const c = new Comeco(); ok.ok(c.passo(900, G)); ok.equal(c.passo(.03), false); ok.equal(c.passo(.03), false); });
test('sem o aviso de início, espera 15 segundos de jogo', () => { const c = new Comeco(); let t = 0; while (!c.passo(++t)); ok.ok(t >= 15 && t < 18, String(t)); });
