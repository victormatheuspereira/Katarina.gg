'use strict'; // Voz da ElevenLabs com respostas de mentira: crédito que acaba, guardadas, dois pedidos por vez e som com defeito. Nenhum crédito é gasto.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const { Onze } = require('../src/onze'), VOZ = 'vozdeteste0001';
function novo(t, responde) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'onze-')), antes = global.fetch, c = { pedidos: [], avisos: 0, juntos: 0, pico: 0 };
  global.fetch = async (u, o) => { const texto = o.body ? JSON.parse(o.body).text : null; c.pedidos.push(texto || u); c.pico = Math.max(c.pico, ++c.juntos); await new Promise((r) => setTimeout(r, 15)); c.juntos--; return responde(texto, u); };
  t.after(() => { global.fetch = antes; fs.rmSync(pasta, { recursive: true, force: true }); }); c.o = new Onze({ pasta, chave: () => 'chave-de-teste-0123456789', anotar() {}, mudou: () => c.avisos++ }); return c;
}
const som = () => new Response(Buffer.alloc(400, 1)), recusa = (n, d) => new Response(JSON.stringify({ detail: d }), { status: n });
test('a mesma frase não gasta crédito duas vezes, nem com outra velocidade', async (t) => {
  const c = novo(t, som); await c.o.falar('Compre a adaga.', VOZ, 'item', 1); await c.o.falar('Compre a adaga.', VOZ, 'item', 1.1); ok.equal(c.pedidos.length, 1);
});
test('no máximo dois pedidos ao mesmo tempo, e todas as falas saem', async (t) => {
  const c = novo(t, som), l = await Promise.all([1, 2, 3, 4, 5].map((n) => c.o.falar('Fala número ' + n, VOZ, ''))); ok.equal(l.length, 5); ok.equal(c.pico, 2);
});
test('pouco crédito: a fala longa fica com a voz local, e a curta continua na ElevenLabs', async (t) => {
  const c = novo(t, (x) => (x.length > 100 ? recusa(401, { status: 'quota_exceeded', message: 'You have 90 credits remaining, while 200 credits are required.' }) : som()));
  await ok.rejects(c.o.falar('a'.repeat(200), VOZ, ''), /créditos/); ok.match(c.o.erro, /créditos/); ok.ok(c.avisos > 0); const n = c.pedidos.length;
  await ok.rejects(c.o.falar('b'.repeat(150), VOZ, '')); ok.equal(c.pedidos.length, n, 'não pede o que não cabe'); ok.ok(await c.o.falar('Boa!', VOZ, ''));
  c.o.zerar(); ok.equal(c.o.erro, null);
});
test('ElevenLabs ocupada é uma pausa curta, e não cinco minutos', async (t) => {
  const c = novo(t, () => recusa(429, { status: 'too_many_concurrent_requests' })); await ok.rejects(c.o.falar('Oi', VOZ, ''), /ocupada/); ok.ok(c.o.parado - Date.now() <= 5000);
});
test('som guardado com defeito é apagado e feito de novo', async (t) => {
  const c = novo(t, som); await c.o.falar('Olhe o mapa.', VOZ, 'mapa'); c.o.esquecer('Olhe o mapa.', VOZ, 'mapa'); await c.o.falar('Olhe o mapa.', VOZ, 'mapa'); ok.equal(c.pedidos.length, 2);
});
