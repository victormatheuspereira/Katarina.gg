'use strict'; // roda à parte para não travar o app enquanto procura o minimapa
const { parentPort } = require('worker_threads'); const { achar } = require('./minimapa'); const { Leitor } = require('./campos'); let leitor = new Leitor();
parentPort.on('message', ({ n, px, W, H, l, zerar, bolas, relogios }) => { let r = null; if (zerar) leitor = new Leitor(); try { r = l ? leitor.ler(px, W, H, l, bolas, relogios) : achar(px, W, H, .42); } catch { /* sem resultado */ } parentPort.postMessage({ n, r }); });
