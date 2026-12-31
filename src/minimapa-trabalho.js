'use strict'; // roda à parte para não travar o app enquanto procura o minimapa
const { parentPort } = require('worker_threads'); const { achar } = require('./minimapa');
parentPort.on('message', ({ n, px, W, H }) => { let r = null; try { r = achar(px, W, H, .42); } catch { /* sem resultado */ } parentPort.postMessage({ n, r }); });
