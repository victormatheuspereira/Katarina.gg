'use strict';
/* Vozes da ElevenLabs, com a conta e a chave de quem usa o app. Cada fala gerada fica guardada neste Mac: a mesma frase nunca gasta créditos duas vezes.
 * Só vai para a ElevenLabs o texto da dica. Se faltar crédito ou internet, o app volta sozinho para a voz de IA local. */
const fs = require('fs'), path = require('path'), crypto = require('crypto'); const API = process.env.LOLCOACH_ONZE || 'https://api.elevenlabs.io';
// Jeito de falar de cada tipo de dica. O modelo v3 entende estas marcas e muda a entonação.
const TOM = { inimigo_obj: '[urgent]', obj: '[urgent]', morte: '[calm]', abate: '[excited]', multi: '[shouting]', mapa: '[playful]', time: '[excited]', nosso_obj: '[excited]', torre_nossa: '[excited]', inib_nosso: '[shouting]', ace: '[shouting]', ouro: '[cheerful]', item: '[cheerful]', parado: '[playful]', forte: '[serious]', vantagem: '[excited]', rival: '[excited]', ult: '[excited]', farmbom: '[cheerful]', fim: '[excited]' };
const tomDe = (tipo) => TOM[tipo] || (/^obj|^inib/.test(tipo || '') ? TOM.obj : '');
// Tira espaço, aspas e quebra de linha que vêm junto ao colar.
const limpa = (k) => String(k || '').replace(/[\s"'`\u200b-\u200f\ufeff]/g, '');
// O motivo que a ElevenLabs manda, em qualquer dos formatos: { detail: 'texto' | { status, code, message } | [{ loc, msg }] }.
function motivoDe(j) { const d = (j || {}).detail || j || {}; if (typeof d === 'string') return { cod: d, msg: d }; if (Array.isArray(d)) return { cod: 'validation', msg: d.map((x) => `${(x.loc || []).slice(-1)[0] || ''}: ${x.msg || ''}`).join('; ') }; return { cod: [d.status, d.code, d.type].filter(Boolean).join(' '), msg: d.message || '' }; }
class Onze {
  constructor({ pasta, chave, anotar, mudou = () => {} }) { Object.assign(this, { pasta, chave, anotar, mudou }); this.parado = 0; this.erro = null; this.zerar(); this.indo = new Map(); this.juntos = 0; this.espera = []; this.modelo = 'eleven_v3'; this.info = null; }
  // Trocou a voz ou a chave, ou pediu para ouvir de novo: o que falhou antes não vale mais.
  zerar() { this.parado = 0; this.resta = Infinity; this.restaAte = 0; this.avisa(null); }
  avisa(t) { if (this.erro === t) return; this.erro = t; this.mudou(); }
  async pedir(rota, opc = {}, tempo = 20000) {
    const k = limpa(opc.chave || this.chave()); if (!k) throw new Error('Guarde a sua chave da ElevenLabs em Ajustes.'); const r = await fetch(API + rota, { method: opc.corpo ? 'POST' : 'GET', headers: { 'xi-api-key': k, ...(opc.corpo ? { 'content-type': 'application/json' } : {}) }, body: opc.corpo && JSON.stringify(opc.corpo), signal: AbortSignal.timeout(tempo) }).catch((e) => { throw Object.assign(new Error('Não consegui falar com a ElevenLabs. Confira a internet.'), { motivo: e.message }); }); if (r.ok) return r;
    const { cod, msg } = motivoDe(await r.json().catch(() => null)), t = `${cod} ${msg}`, e = new Error(r.status === 429 ? 'A ElevenLabs está ocupada agora. Uso a voz local nesta fala.' : /quota|credits/i.test(cod) ? 'Os créditos que restam na sua conta da ElevenLabs não bastam para esta fala. Uso a voz local nela.' : /missing_permission/i.test(t) ? 'A chave não tem permissão para isso. Na ElevenLabs, libere Text to Speech e a leitura de Voices.' : r.status === 401 || /invalid_api_key|api.?key/i.test(t) ? 'A ElevenLabs não aceitou a chave. Copie a chave inteira, na hora em que ela é criada, e cole de novo.' : /payment|paid|subscription|free_user/i.test(t) || r.status === 402 ? 'Essa voz precisa de um plano pago na ElevenLabs. Escolha outra.' : /voice_not_found|voice_does_not_exist/i.test(cod) ? 'Essa voz não está mais na sua conta da ElevenLabs. Escolha outra.' : `A ElevenLabs respondeu com erro ${r.status}${msg ? ': ' + msg.slice(0, 140) : ''}.`);
    e.codigo = r.status; e.motivo = t.trim(); e.cota = r.status !== 429 && /quota|credits/i.test(cod); if (e.cota) e.resta = Number((/(\d+) credits? remaining/i.exec(msg) || [])[1] ?? NaN); e.fim = r.status !== 429 && /quota|credits|missing_permission|api.?key|payment|paid|subscription|free_user|voice_not_found|voice_does_not_exist/i.test(t); throw e;
  }
  async vozes(chave) {
    if (chave !== undefined) { chave = limpa(chave); if (!/^[\x21-\x7e]{20,}$/.test(chave) || /[*•…]|\.\.\./.test(chave)) throw new Error('Essa chave está incompleta. A ElevenLabs só mostra a chave inteira na hora em que ela é criada: crie outra e copie.'); }
    const d = await (await this.pedir('/v1/voices', { chave }).catch((e) => { if (e.fim || ![400, 404, 410, 422].includes(e.codigo)) throw e; return this.pedir('/v2/voices?page_size=100', { chave }); })).json(); return (d.voices || []).map((v) => ({ id: v.voice_id, nome: String(v.name || '').slice(0, 60), sexo: (v.labels || {}).gender || '', desc: [(v.labels || {}).accent, (v.labels || {}).descriptive || (v.labels || {}).description].filter(Boolean).join(', ').slice(0, 60) })).filter((v) => /^\w{10,40}$/.test(v.id)); }
  async uso() { try { const d = await (await this.pedir('/v1/user/subscription')).json(); this.info = { usado: d.character_count, total: d.character_limit }; } catch { this.info = null; } return this.info; }
  arquivo(texto, voz, tom, vel, modelo = this.modelo) { return path.join(this.pasta, crypto.createHash('sha256').update([modelo, voz, tom, vel, texto].join('|')).digest('hex').slice(0, 40) + '.mp3'); }
  // O v3 não usa a velocidade, então a fala dele serve para todas. As guardadas por versões antigas, e as do v2, continuam valendo.
  guardada(texto, voz, tom, vel) { for (const f of [this.arquivo(texto, voz, tom, 1, 'eleven_v3'), this.arquivo(texto, voz, tom, vel, 'eleven_v3'), this.arquivo(texto, voz, tom, vel, 'eleven_multilingual_v2')]) try { const b = fs.readFileSync(f); if (b.length > 200) return { f, b }; } catch { /* não está guardada */ } return null; }
  lugar(texto, voz, tom, vel) { return this.arquivo(texto, voz, tom, this.modelo === 'eleven_v3' ? 1 : vel); }
  // O som guardado não abriu: apaga, para ser feito de novo da próxima vez.
  esquecer(texto, voz, tipo, vel = 1) { const g = this.guardada(String(texto).slice(0, 500), voz, tomDe(tipo), vel); if (g) { fs.rmSync(g.f, { force: true }); this.anotar('VOZ', 'som guardado com defeito, apaguei'); } }
  custo(texto, tom) { return texto.length + (tom && this.modelo === 'eleven_v3' ? tom.length + 1 : 0); }
  falar(texto, voz, tipo, vel = 1) {
    if (!/^\w{10,40}$/.test(voz || '')) return Promise.reject(new Error('Escolha uma voz da ElevenLabs.')); texto = String(texto).slice(0, 500); const tom = tomDe(tipo), g = this.guardada(texto, voz, tom, vel), f = this.lugar(texto, voz, tom, vel); if (g) { fs.utimes(g.f, new Date(), new Date(), () => {}); return Promise.resolve(g.b); }
    // Pouco crédito: só fica de fora a fala que não cabe. As curtas e as guardadas continuam com a voz dele.
    if (Date.now() < this.restaAte && this.custo(texto, tom) > this.resta) return Promise.reject(new Error(this.erro || 'Crédito insuficiente para esta fala.'));
    if (Date.now() < this.parado) return Promise.reject(new Error(this.erro || 'Voz em pausa.')); if (this.indo.has(f)) return this.indo.get(f); const p = this.gerar(texto, voz, tom, vel, f).finally(() => this.indo.delete(f)); this.indo.set(f, p); return p;
  }
  // O v3 só aceita a estabilidade: velocidade, semelhança ou estilo fazem a ElevenLabs recusar com erro 400.
  corpos(texto, tom, vel) {
    const v2 = { text: texto, model_id: 'eleven_multilingual_v2' }, l = [{ ...v2, voice_settings: { stability: .35, similarity_boost: .8, style: .45, use_speaker_boost: true, speed: Math.max(.7, Math.min(1.2, vel)) } }, v2];
    return this.modelo === 'eleven_v3' ? [{ text: tom ? `${tom} ${texto}` : texto, model_id: 'eleven_v3', voice_settings: { stability: .5 } }, ...l] : l;
  }
  async gerar(texto, voz, tom, vel, f) {
    const t0 = Date.now(), l = this.corpos(texto, tom, vel);
    // Os planos menores aceitam dois pedidos ao mesmo tempo. Os outros esperam a vez, em vez de falhar.
    while (this.juntos >= 2) await new Promise((ok) => this.espera.push(ok)); this.juntos++;
    try {
      let r; for (let k = 0; ; k++) try { r = await this.pedir(`/v1/text-to-speech/${voz}?output_format=mp3_44100_128`, { corpo: l[k] }); if (l[k].model_id !== this.modelo) { this.modelo = l[k].model_id; f = this.lugar(texto, voz, tom, vel); } break; } catch (e) { if (e.fim || ![400, 403, 404, 422].includes(e.codigo) || k + 1 >= l.length) throw e; this.anotar('VOZ', `${l[k].model_id} recusado (${e.codigo} ${e.motivo.slice(0, 160)}), tento mais simples`); }
      const b = Buffer.from(await r.arrayBuffer()); if (b.length < 200) throw new Error('A ElevenLabs mandou um som vazio.');
      fs.mkdirSync(this.pasta, { recursive: true }); fs.writeFileSync(f + '.tmp', b); fs.renameSync(f + '.tmp', f); if (Date.now() >= this.restaAte) this.avisa(null); else this.resta -= this.custo(texto, tom); this.limpar(); this.anotar('VOZ', `ElevenLabs ${this.modelo} ${texto.length} letras em ${Date.now() - t0} ms`); return b;
    } catch (e) { if (e.cota) { const c = this.custo(texto, tom) - 1; this.resta = Number.isFinite(e.resta) ? Math.min(e.resta, c) : c; this.restaAte = Date.now() + 1800000; } else this.parado = Date.now() + (e.codigo === 429 || e.codigo >= 500 || !e.codigo ? 5000 : 300000); this.avisa(e.message); this.anotar('VOZ', `ElevenLabs falhou: ${e.codigo || ''} ${e.motivo || e.message}`); throw e; } finally { this.juntos--; const p = this.espera.shift(); if (p) p(); }
  }
  // Frases que se repetem ficam prontas antes, para sair na hora.
  async preparar(l, voz, vel) {
    // Só com folga de crédito: preparar não pode gastar o que faria falta para as dicas da partida.
    const faltam = l.filter(([t, tipo]) => !this.guardada(String(t).slice(0, 500), voz, tomDe(tipo), vel)); if (!faltam.length) return; const u = await this.uso(), custo = faltam.reduce((s, [t, tipo]) => s + this.custo(String(t), tomDe(tipo)), 0); if (!u || !(u.total - u.usado > custo + 2000)) return; for (const [texto, tipo] of l) { try { await this.falar(texto, voz, tipo, vel); } catch { return; } } }
  limpar() { try { const l = fs.readdirSync(this.pasta).filter((x) => x.endsWith('.mp3')); if (l.length <= 900) return; l.map((x) => [x, fs.statSync(path.join(this.pasta, x)).mtimeMs]).sort((a, b) => a[1] - b[1]).slice(0, 150).forEach(([x]) => fs.rmSync(path.join(this.pasta, x), { force: true })); } catch { /* limpa na próxima */ } }
}
module.exports = { Onze, tomDe };
