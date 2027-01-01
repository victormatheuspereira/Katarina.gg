'use strict'; // Arquivo de atualização assinado com uma chave descartável, só para testar. Nunca usa a chave de verdade.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib'), R = path.join(__dirname, '..');
function criar(par, versao, pasta) {
  const arquivos = {}; for (const d of ['src', 'ui', 'dados']) (function anda(d) { for (const e of fs.readdirSync(path.join(R, d), { withFileTypes: true })) { const f = d + '/' + e.name; if (e.isDirectory()) anda(f); else arquivos[f] = fs.readFileSync(path.join(R, f)).toString('base64'); } })(d);
  const b = (t) => Buffer.from(t).toString('base64'); arquivos['dados/chave-publica.pem'] = b(par.publicKey.export({ type: 'spki', format: 'pem' })); arquivos['package.json'] = b(JSON.stringify({ name: 'diana', version: versao }));
  const corpo = zlib.gzipSync(JSON.stringify({ versao, base: require('../src/atualizar').BASE, novidades: ['Arquivo de teste'], arquivos })), f = path.join(pasta, `DIANA-${versao}.lolcoach`); fs.writeFileSync(f, Buffer.concat([crypto.sign(null, corpo, par.privateKey), corpo])); return f;
}
module.exports = { criar };
