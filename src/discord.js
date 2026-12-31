'use strict';
/* Entrar com o Discord: abre o navegador na página oficial do Discord e recebe só nome e foto.
 * Usa PKCE, então não existe senha nem segredo no app. O acesso é usado uma vez e jogado fora. */
const http = require('http'), crypto = require('crypto');
const PORTA = 53135, VOLTA = `http://127.0.0.1:${PORTA}/discord`, API = process.env.LOLCOACH_DISCORD || 'https://discord.com', valido = (id) => /^\d{17,20}$/.test(id || '');
const b64 = (b) => b.toString('base64url'); let aberto = null;
const pagina = (t) => `<!doctype html><meta charset="utf-8"><title>katarina.gg</title><body style="background:#0E1118;color:#fff;font:600 20px system-ui;display:grid;place-items:center;height:95vh">${t}</body>`;
function entrar(id, abrir) {
  if (!valido(id)) return Promise.reject(new Error('O ID do aplicativo no Discord tem de 17 a 20 números.')); if (aberto) aberto();
  const estado = b64(crypto.randomBytes(24)), prova = b64(crypto.randomBytes(48)), desafio = b64(crypto.createHash('sha256').update(prova).digest());
  return new Promise((ok, erro) => {
    let s = null; const fim = (e, v) => { clearTimeout(tm); aberto = null; s.close(); s.closeAllConnections(); if (e) erro(e); else ok(v); }, tm = setTimeout(() => fim(new Error('O login demorou demais. Tente de novo.')), 180000); aberto = () => fim(new Error('Login cancelado.'));
    s = http.createServer(async (q, r) => {
      const u = new URL(q.url, VOLTA); if (u.pathname !== '/discord') { r.statusCode = 404; return r.end(); } const diz = (t) => new Promise((f) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.setHeader('connection', 'close'); r.end(pagina(t), f); });
      if (u.searchParams.get('state') !== estado) { r.statusCode = 400; return void diz('Este login não foi pedido pelo app.'); }
      if (!u.searchParams.get('code')) { await diz('Login cancelado. Pode fechar esta página.'); return fim(new Error('Login cancelado no Discord.')); }
      try {
        const t = await fetch(API + '/api/oauth2/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: id, grant_type: 'authorization_code', code: u.searchParams.get('code'), redirect_uri: VOLTA, code_verifier: prova }), signal: AbortSignal.timeout(15000) }); if (!t.ok) throw new Error('O Discord recusou o login. Confira se o aplicativo está como cliente público.');
        const h = { authorization: 'Bearer ' + (await t.json()).access_token }, e = await fetch(API + '/api/users/@me', { headers: h, signal: AbortSignal.timeout(15000) }); if (!e.ok) throw new Error('Não consegui ler o seu nome no Discord.'); const d = await e.json(); let foto = null;
        if (/^\d+$/.test(d.id) && /^\w+$/.test(d.avatar || '')) { const f = await fetch(`${process.env.LOLCOACH_DISCORD || 'https://cdn.discordapp.com'}/avatars/${d.id}/${d.avatar}.png?size=64`, { signal: AbortSignal.timeout(15000) }).catch(() => null); if (f && f.ok) { const b = Buffer.from(await f.arrayBuffer()); if (b.length < 300000) foto = 'data:image/png;base64,' + b.toString('base64'); } }
        await diz('Pronto! Pode voltar para o katarina.gg.'); fim(null, { nome: String(d.global_name || d.username || '').slice(0, 40), foto });
      } catch (e) { await diz('Não deu certo. Volte ao app e tente de novo.'); fim(e); }
    });
    s.on('error', () => { clearTimeout(tm); aberto = null; erro(new Error('Não consegui abrir o login agora. Reinicie o app e tente de novo.')); });
    s.listen(PORTA, '127.0.0.1', () => abrir(`${API}/oauth2/authorize?${new URLSearchParams({ client_id: id, response_type: 'code', redirect_uri: VOLTA, scope: 'identify', state: estado, code_challenge: desafio, code_challenge_method: 'S256' })}`));
  });
}
module.exports = { entrar, valido, VOLTA };
