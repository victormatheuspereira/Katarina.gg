'use strict'; // Imita as respostas do Firebase Authentication para os testes. Nada sai do computador.
const http = require('http');
function servidor() {
  const chave = 'AIza' + 't'.repeat(35), contas = new Map(), s = { chave, pedidos: [], emails: [], caiu: false, confirmar: (e) => { contas.get(e).ok = true; } }; let n = 0;
  const h = http.createServer((q, r) => { let t = ''; q.on('data', (d) => { t += d; }); q.on('end', () => {
    const u = new URL(q.url, 'http://x'), a = u.pathname.replace('/v1/', ''), d = JSON.parse(t || '{}'), j = (c, x) => { r.statusCode = c; r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(x)); }, erro = (m) => j(400, { error: { code: 400, message: m } }); s.pedidos.push(a);
    if (s.caiu) return j(503, {}); if (u.searchParams.get('key') !== chave) return erro('API key not valid. Please pass a valid API key.');
    const de = (tk) => [...contas.values()].find((c) => c.id === String(tk).slice(1)), passe = (c) => ({ idToken: 'i' + c.id, refreshToken: 'r' + c.id, email: c.email });
    if (a === 'accounts:signUp') { if (contas.has(d.email)) return erro('EMAIL_EXISTS'); const c = { id: 'conta' + ++n, email: d.email, senha: d.password, ok: false }; contas.set(d.email, c); return j(200, passe(c)); }
    if (a === 'accounts:signInWithPassword') { const c = contas.get(d.email); return c && c.senha === d.password ? j(200, passe(c)) : erro('INVALID_LOGIN_CREDENTIALS'); }
    if (a === 'token') { const c = de(d.refresh_token); return c ? j(200, { id_token: 'i' + c.id, refresh_token: 'r' + c.id }) : erro('USER_NOT_FOUND'); }
    if (a === 'accounts:sendOobCode') { const e = d.email || (de(d.idToken) || {}).email; s.emails.push(`${d.requestType} ${e}`); return j(200, { email: e }); }
    const c = de(d.idToken); if (!c) return erro('INVALID_ID_TOKEN'); if (a === 'accounts:lookup') return j(200, { users: [{ email: c.email, emailVerified: c.ok }] }); if (a === 'accounts:delete') { contas.delete(c.email); return j(200, {}); } erro('UNKNOWN');
  }); });
  return new Promise((f) => h.listen(0, '127.0.0.1', () => f(Object.assign(s, { url: 'http://127.0.0.1:' + h.address().port, fechar: () => { h.close(); h.closeAllConnections(); } }))));
}
module.exports = { servidor };
