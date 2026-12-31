'use strict'; // Só no Mac: troca o programa da frente e confere se o app percebe (Alt Tab)
process.env.LOLCOACH_JOGO = process.env.LOLCOACH_JOGO || 'TextEdit';
const { Frente } = require('../src/frente'), { execFileSync } = require('child_process'), dorme = (n) => new Promise((r) => setTimeout(r, n)); const f = new Frente(() => {}, (a, b) => console.log(a, b));
(async () => { const abre = async (n, quer) => { execFileSync('/usr/bin/open', ['-a', n]); for (let i = 0; i < 40 && !(f.nome && f.nome.includes(n) && f.visivel() === quer); i++) await dorme(250); console.log(n, '|', f.nome, '|', f.visivel()); if (!f.nome || !f.nome.includes(n) || f.visivel() !== quer) { console.log('NÃO reconheceu', n); process.exitCode = 1; } };
  f.ligar(); await abre('TextEdit', true); await abre('Finder', false); await abre('TextEdit', true); const p = f.p; f.desligar(); await dorme(800); if (p.exitCode === null && p.signalCode === null) { console.log('NÃO parou'); process.exitCode = 1; } })();
