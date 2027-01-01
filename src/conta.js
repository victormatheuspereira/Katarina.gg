'use strict';
/* Conta com e-mail e senha, pelo Firebase Authentication do dono do app. A senha vai direto para o Google por HTTPS e nunca é guardada aqui:
 * fica só um passe de renovação, criptografado pelo sistema. A chave web do Firebase é pública por definição; quem protege as contas são as regras do projeto. */
const API = process.env.LOLCOACH_CONTA || 'https://identitytoolkit.googleapis.com', PASSE = process.env.LOLCOACH_CONTA || 'https://securetoken.googleapis.com';
const FALA = {
  EMAIL_EXISTS: 'Já existe uma conta com esse e-mail. Clique em Já tenho conta.', INVALID_LOGIN_CREDENTIALS: 'E-mail ou senha não conferem.', EMAIL_NOT_FOUND: 'E-mail ou senha não conferem.', INVALID_PASSWORD: 'E-mail ou senha não conferem.', USER_DISABLED: 'Essa conta está desativada.',
  INVALID_EMAIL: 'Esse e-mail não parece certo.', WEAK_PASSWORD: 'Escolha uma senha mais forte.', PASSWORD_DOES_NOT_MEET_REQUIREMENTS: 'Escolha uma senha mais forte.', TOO_MANY_ATTEMPTS_TRY_LATER: 'Muitas tentativas. Espere alguns minutos e tente de novo.', OPERATION_NOT_ALLOWED: 'Falta ligar E-mail/senha no Firebase, em Authentication.', CONFIGURATION_NOT_FOUND: 'Falta ligar o Authentication no projeto do Firebase.', CREDENTIAL_TOO_OLD_LOGIN_AGAIN: 'Por segurança, saia, entre de novo e depois apague a conta.',
};
const VENCEU = /^(TOKEN_EXPIRED|INVALID_REFRESH_TOKEN|USER_NOT_FOUND|USER_DISABLED|INVALID_ID_TOKEN|MISSING_REFRESH_TOKEN)/;
const chaveBoa = (k) => /^AIza[\w-]{35}$/.test(k || ''), emailBom = (e) => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
class Conta {
  // chave(): chave web do projeto. passe(): passe guardado. guardar(passe, dados): grava os dois; null apaga.
  constructor({ chave, passe, dados, guardar }) { Object.assign(this, { chave, passe, dados, guardar }); }
  async pedir(base, rota, corpo) {
    const k = this.chave(); if (!chaveBoa(k)) throw new Error('Cole primeiro a chave do Firebase. Ela começa com AIza.'); let r;
    try { r = await fetch(`${base}/v1/${rota}?key=${k}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-firebase-locale': 'pt-BR' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(15000) }); } catch { throw Object.assign(new Error('Sem resposta do login. Confira a internet e tente de novo.'), { rede: true }); }
    const d = await r.json().catch(() => ({})); if (r.ok) return d; const m = String((d.error || {}).message || ''), cod = m.split(/[ :]/)[0];
    throw Object.assign(new Error(FALA[cod] || (/API key not valid/i.test(m) ? 'O Firebase não aceitou a chave. Copie de novo a Chave de API da Web.' : 'O login não respondeu como esperado. Tente de novo.')), { cod, rede: r.status >= 500 });
  }
  conferir(email, senha) { email = String(email || '').trim(); senha = String(senha || ''); if (!emailBom(email)) throw new Error('Escreva o seu e-mail completo.'); if (!senha) throw new Error('Escreva a sua senha.'); return [email, senha]; }
  async criar(e, s, s2) {
    const [email, password] = this.conferir(e, s); if (password.length < 8) throw new Error('A senha precisa ter pelo menos 8 letras ou números.'); if (password !== String(s2 || '')) throw new Error('As duas senhas não são iguais.');
    const d = await this.pedir(API, 'accounts:signUp', { email, password, returnSecureToken: true }); this.guardar(d.refreshToken, { email, confirmado: false });
    await this.pedir(API, 'accounts:sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: d.idToken }).catch((x) => { throw new Error('A conta foi criada, mas o e-mail de confirmação não saiu. Clique em Enviar de novo. ' + (x.cod ? x.message : '')); });
  }
  async entrar(e, s) {
    const [email, password] = this.conferir(e, s), d = await this.pedir(API, 'accounts:signInWithPassword', { email, password, returnSecureToken: true }), u = await this.ver(d.idToken); this.guardar(d.refreshToken, u); return u;
  }
  async ver(idToken) { const u = ((await this.pedir(API, 'accounts:lookup', { idToken })).users || [])[0]; if (!u) throw Object.assign(new Error('Essa conta não existe mais.'), { cod: 'USER_NOT_FOUND' }); return { email: String(u.email).slice(0, 254), confirmado: !!u.emailVerified }; }
  async idToken() { const p = this.passe(); if (!p) throw new Error('Entre na sua conta de novo.'); const d = await this.pedir(PASSE, 'token', { grant_type: 'refresh_token', refresh_token: p }); if (d.refresh_token && d.refresh_token !== p) this.guardar(d.refresh_token, this.dados()); return d.id_token; }
  // Confere no servidor se o e-mail já foi confirmado. Conta apagada ou passe vencido sai sozinho; sem internet, fica como está.
  async conferirEmail() { if (!this.dados()) return null; try { const u = await this.ver(await this.idToken()); this.guardar(this.passe(), u); return u; } catch (e) { if (VENCEU.test(e.cod || '')) { this.sair(); return null; } throw e; } }
  async reenviar() { await this.pedir(API, 'accounts:sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: await this.idToken() }); }
  async esqueci(e) { const email = String(e || '').trim(); if (!emailBom(email)) throw new Error('Escreva o seu e-mail acima e clique de novo.'); await this.pedir(API, 'accounts:sendOobCode', { requestType: 'PASSWORD_RESET', email }).catch((x) => { if (x.cod !== 'EMAIL_NOT_FOUND') throw x; }); }
  async apagar() { await this.pedir(API, 'accounts:delete', { idToken: await this.idToken() }); this.sair(); }
  sair() { this.guardar(null, null); }
}
module.exports = { Conta, chaveBoa };
