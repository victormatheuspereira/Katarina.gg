'use strict';
/* Entrar com o Discord e liberar a I.A. Tudo passa pelo site: ele faz o login, a compra e diz quem assina. O app nunca cobra nada.
 * O site devolve um passe (guardado criptografado) e uma licença assinada. O app confere a assinatura com a chave pública, então um arquivo trocado à mão não vale.
 * A licença também traz as contas do LoL cadastradas no site, já dentro do limite do plano. A I.A só funciona quando a conta aberta no LoL é uma delas.
 * A trava vale mesmo com o site fora do ar. A conta do dono é liberada por uma chave assinada com a mesma chave das atualizações: ela chega em uma atualização pessoal e nunca vai para o repositório. */
const http = require('http'), crypto = require('crypto');
const PORTA = 53135, VOLTA = `http://127.0.0.1:${PORTA}/discord`, b64 = (b) => b.toString('base64url'), DIA = 86400000, PREFIXO = 'DIANA-DONO:';
const pagina = (t) => `<!doctype html><meta charset="utf-8"><title>DIANA</title><body style="background:#0e1015;color:#ebecf0;font:600 20px system-ui;display:grid;place-items:center;height:95vh">${t}</body>`;
const nick = (c) => `${c.nome || ''}#${c.tag || ''}`.replace(/[\p{Cf}\p{Cc}]/gu, '').normalize('NFKC').toLowerCase().replace(/\s/g, '');
// O código fixo da conta (puuid) vale mais que o nome, que a pessoa pode trocar. Sem ele, na lista ou no LoL, vale Nome#Tag.
const mesmaConta = (c, x) => (c.puuid && x.puuid ? c.puuid === x.puuid : nick(c) === nick(x));
class Assinatura {
  // passe() e licenca(): o que está guardado. guardar(passe, licenca): grava os dois; null apaga. abrir(url): navegador.
  constructor({ site, publica, passe, licenca, guardar, abrir, foto, dono = () => null, chaveDono = null, livre = false, conta = () => null }) {
    Object.assign(this, { conta, passe, licenca, guardar, abrir, foto, dono, chaveDono, livre }); this.site = String(site || '').replace(/\/$/, ''); this.chave = null; this.cancelar = null; this.pedindo = null;
    if (this.site && publica) this.chave = crypto.createPublicKey({ key: Buffer.from(publica, 'base64'), format: 'der', type: 'spki' });
  }
  get ligada() { return !!(this.site && this.chave); }
  ler(l = this.licenca()) {
    if (!this.ligada || typeof l !== 'string') return null; if (this.lida && this.lida.l === l) return this.lida.d; let d = null;
    try { const [c, a] = l.split('.'), corpo = Buffer.from(c, 'base64url'); if (crypto.verify(null, corpo, this.chave, Buffer.from(a, 'base64url'))) d = JSON.parse(corpo); } catch { d = null; } this.lida = { l, d }; return d;
  }
  // Chave do dono: corpo.assinatura. O prefixo impede que a assinatura de uma atualização sirva aqui, e o contrário.
  lerDono(t = this.dono()) {
    if (typeof t !== 'string' || !this.chaveDono) return null; if (this.lidoD && this.lidoD.t === t) return this.lidoD.d; let d = null;
    try { const [c, a] = t.split('.'); if (crypto.verify(null, Buffer.from(PREFIXO + c), this.chaveDono, Buffer.from(a, 'base64url'))) { const x = JSON.parse(Buffer.from(c, 'base64url')); if (x.tipo === 'dono') d = x; } } catch { d = null; } this.lidoD = { t, d }; return d;
  }
  // A licença vale até 3 dias sem internet e nunca passa do fim do plano.
  vale(agora = Date.now()) { if (this.livre || this.lerDono()) return true; if (!this.ligada) return false; const d = this.ler(); return !!(d && d.ativa === true && d.vale > agora && d.ate > agora && d.emitida < agora + DIA); }
  /* Por que a assinatura, mesmo valendo, não libera a I.A agora: 'cadastro' (nenhuma conta do LoL no site) ou 'outra' (a conta aberta não está na lista).
   * conta(): a conta aberta no LoL ou, com ele fechado, a última que o app viu. Antes da primeira, vale ter pelo menos uma cadastrada. */
  falta() { if (this.livre || this.lerDono()) return null; const d = this.ler(); if (!d || d.plano === 'dono') return null; const l = Array.isArray(d.contas) ? d.contas : []; if (!l.length) return 'cadastro'; const x = this.conta(); return !x || l.some((c) => mesmaConta(c, x)) ? null : 'outra'; }
  libera(agora = Date.now()) { return this.vale(agora) && !this.falta(); }
  publico(planos) { const w = this.lerDono(); if (w) return { ligada: this.ligada, libera: true, planos, conta: { nome: String(w.nome).slice(0, 40), email: String(w.email || '').slice(0, 254), foto: null }, plano: 'dono', ate: null, conferir: false, falta: null, contas: [] }; const d = this.ler(), vale = this.vale(), x = this.conta(); return { ligada: this.ligada, libera: this.libera(), planos, conta: d && { nome: String(d.nome || 'Jogador').slice(0, 40), foto: this.foto() }, plano: d && d.ativa ? d.plano : null, ate: d && d.ativa ? d.ate : null, conferir: !!(d && d.ativa && d.ate > Date.now() && !vale), falta: vale ? this.falta() : null, aberta: x && { nome: x.nome, tag: x.tag }, limite: d && d.ativa ? d.limite ?? null : null, contas: (d && d.ativa && Array.isArray(d.contas) ? d.contas : []).map((c) => ({ nome: c.nome, tag: c.tag })) }; }
  async pedir(rota, corpo) {
    let r; try { r = await fetch(this.site + rota, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(15000) }); } catch { throw Object.assign(new Error('Não consegui falar com o site agora. Confira a internet e tente de novo.'), { rede: true }); }
    if (r.status === 401) throw Object.assign(new Error('Entre com o Discord de novo.'), { sair: true }); const d = await r.json().catch(() => null); if (!r.ok || !d || !d.passe || !this.ler(d.licenca)) throw Object.assign(new Error('O site não respondeu como esperado. Tente de novo em um minuto.'), { rede: true }); return d;
  }
  // Pergunta ao site se a assinatura mudou. Sem internet, vale o que já estava guardado.
  renovar() {
    if (!this.ligada || !this.passe()) return Promise.resolve(false); if (this.pedindo) return this.pedindo; const p = this.passe(), c = this.conta(), x = c && c.puuid ? { puuid: c.puuid, nome: c.nome, tag: c.tag } : null;
    return (this.pedindo = this.pedir('/api/app/licenca', { passe: p, ...(x ? { conta: x } : {}) }).then((d) => { if (this.passe() === p) this.guardar(d.passe, d.licenca); return true; }).catch((e) => { if (e.sair && this.passe() === p) this.sair(); return false; }).finally(() => { this.pedindo = null; }));
  }
  sair() { this.guardar(null, null); }
  pagina(rota) { if (!this.ligada) throw new Error('O site ainda não está no ar.'); return this.abrir(this.site + rota); }
  entrar() {
    if (!this.ligada) return Promise.reject(new Error('O site ainda não está no ar.')); if (this.cancelar) this.cancelar();
    const estado = b64(crypto.randomBytes(24)), prova = b64(crypto.randomBytes(48)), desafio = b64(crypto.createHash('sha256').update(prova).digest());
    return new Promise((ok, erro) => {
      let s = null, tm = null; const fim = (e, v) => { clearTimeout(tm); if (this.cancelar === cancela) this.cancelar = null; s.close(); s.closeAllConnections(); if (e) erro(e); else ok(v); }, cancela = () => fim(new Error('Login cancelado.')); this.cancelar = cancela;
      tm = setTimeout(() => fim(new Error('O login demorou demais. Tente de novo.')), 300000);
      s = http.createServer(async (q, r) => {
        const u = new URL(q.url, VOLTA), diz = (t) => new Promise((f) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.setHeader('connection', 'close'); r.end(pagina(t), f); }); if (u.pathname !== '/discord') { r.statusCode = 404; return void r.end(); }
        if (u.searchParams.get('state') !== estado) { r.statusCode = 400; return void diz('Este login não foi pedido pelo app.'); } const codigo = u.searchParams.get('code'); if (!codigo) { await diz('Login cancelado. Pode fechar esta página.'); return fim(new Error('Login cancelado no Discord.')); }
        try { const d = await this.pedir('/api/app/trocar', { codigo, prova }); this.guardar(d.passe, d.licenca); await diz('Pronto! Pode voltar para a DIANA.'); fim(null, this.ler()); } catch (e) { await diz('Não deu certo. Volte ao app e tente de novo.'); fim(e); }
      });
      s.on('error', () => { clearTimeout(tm); this.cancelar = null; erro(new Error('Não consegui abrir o login agora. Reinicie o app e tente de novo.')); });
      s.listen(PORTA, '127.0.0.1', () => this.abrir(`${this.site}/app/entrar?${new URLSearchParams({ estado, desafio })}`));
    });
  }
}
const chaveDeDono = (d, privada) => { const c = b64(Buffer.from(JSON.stringify({ tipo: 'dono', ...d }))); return `${c}.${b64(crypto.sign(null, Buffer.from(PREFIXO + c), privada))}`; };
module.exports = { mesmaConta, Assinatura, VOLTA, chaveDeDono };
