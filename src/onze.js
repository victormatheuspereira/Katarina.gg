'use strict';
/* Vozes da ElevenLabs, com a conta e a chave de quem usa o app. Cada fala gerada fica guardada neste Mac: a mesma frase nunca gasta créditos duas vezes.
 * Só vai para a ElevenLabs o texto da dica. Se faltar crédito ou internet, o app volta sozinho para a voz de IA local. */
const fs = require('fs'), path = require('path'), crypto = require('crypto'); const API = process.env.LOLCOACH_ONZE || 'https://api.elevenlabs.io';
// Jeito de falar de cada tipo de dica. O modelo v3 entende estas marcas e muda a entonação.
const TOM = { inimigo_obj: '[urgent]', obj: '[urgent]', morte: '[calm]', abate: '[excited]', multi: '[shouting]', mapa: '[playful]', time: '[excited]', nosso_obj: '[excited]', torre_nossa: '[excited]', inib_nosso: '[shouting]', ace: '[shouting]', ouro: '[cheerful]', item: '[cheerful]', parado: '[playful]', forte: '[serious]', vantagem: '[excited]', rival: '[excited]', ult: '[excited]', farmbom: '[cheerful]', fim: '[excited]' };
const tomDe = (tipo) => TOM[tipo] || (/^obj|^inib/.test(tipo || '') ? TOM.obj : '');
class Onze {
  constructor({ pasta, chave, anotar }) { Object.assign(this, { pasta, chave, anotar }); this.parado = 0; this.indo = new Map(); this.modelo = 'eleven_v3'; this.info = null; }
  async pedir(rota, opc = {}, tempo = 20000) {
    const k = opc.chave || this.chave(); if (!k) throw new Error('Guarde a sua chave da ElevenLabs em Ajustes.'); const r = await fetch(API + rota, { method: opc.corpo ? 'POST' : 'GET', headers: { 'xi-api-key': k, ...(opc.corpo ? { 'content-type': 'application/json' } : {}) }, body: opc.corpo && JSON.stringify(opc.corpo), signal: AbortSignal.timeout(tempo) }); if (r.ok) return r;
    let s = ''; try { const d = (await r.json()).detail; s = typeof d === 'string' ? d : d.status || d.code || d.message || ''; } catch { /* sem detalhe */ } const e = new Error(/quota/.test(s) ? 'Os créditos da sua conta ElevenLabs acabaram. Uso a voz local até renovar.' : /missing_permissions/.test(s) ? 'A chave não tem permissão para isso. Na ElevenLabs, libere Text to Speech e Voices (leitura).' : r.status === 401 ? 'A ElevenLabs não aceitou a chave. Confira e guarde de novo.' : /payment|paid|subscription/.test(s) || r.status === 402 ? 'Essa voz precisa de um plano pago na ElevenLabs. Escolha outra.' : `A ElevenLabs respondeu com erro ${r.status}.`); e.codigo = r.status; e.motivo = s; throw e;
  }
  async vozes(chave) { const d = await (await this.pedir('/v1/voices', { chave })).json(); return (d.voices || []).map((v) => ({ id: v.voice_id, nome: String(v.name || '').slice(0, 60), sexo: (v.labels || {}).gender || '', desc: [(v.labels || {}).accent, (v.labels || {}).descriptive || (v.labels || {}).description].filter(Boolean).join(', ').slice(0, 60) })).filter((v) => /^\w{10,40}$/.test(v.id)); }
  async uso() { try { const d = await (await this.pedir('/v1/user/subscription')).json(); this.info = { usado: d.character_count, total: d.character_limit }; } catch { this.info = null; } return this.info; }
  arquivo(texto, voz, tom, vel) { return path.join(this.pasta, crypto.createHash('sha256').update([this.modelo, voz, tom, vel, texto].join('|')).digest('hex').slice(0, 40) + '.mp3'); }
  falar(texto, voz, tipo, vel = 1) {
    if (!/^\w{10,40}$/.test(voz || '')) return Promise.reject(new Error('Escolha uma voz da ElevenLabs.')); texto = String(texto).slice(0, 500); const tom = tomDe(tipo), f = this.arquivo(texto, voz, tom, vel); try { const b = fs.readFileSync(f); if (b.length > 200) { fs.utimes(f, new Date(), new Date(), () => {}); return Promise.resolve(b); } } catch { /* ainda não foi gerada */ }
    if (Date.now() < this.parado) return Promise.reject(new Error(this.erro || 'Voz em pausa.')); if (this.indo.has(f)) return this.indo.get(f); const p = this.gerar(texto, voz, tom, vel, f).finally(() => this.indo.delete(f)); this.indo.set(f, p); return p;
  }
  async gerar(texto, voz, tom, vel, f) {
    const t0 = Date.now(), v3 = this.modelo === 'eleven_v3', speed = Math.max(.7, Math.min(1.2, vel));
    try {
      const r = await this.pedir(`/v1/text-to-speech/${voz}?output_format=mp3_44100_128`, { corpo: { text: v3 && tom ? `${tom} ${texto}` : texto, model_id: this.modelo, ...(v3 ? { language_code: 'pt' } : {}), voice_settings: v3 ? { stability: .5, similarity_boost: .8, speed } : { stability: .35, similarity_boost: .8, style: .45, use_speaker_boost: true, speed } } }), b = Buffer.from(await r.arrayBuffer()); if (b.length < 200) throw new Error('A ElevenLabs mandou um som vazio.');
      fs.mkdirSync(this.pasta, { recursive: true }); fs.writeFileSync(f + '.tmp', b); fs.renameSync(f + '.tmp', f); this.erro = null; this.limpar(); this.anotar('VOZ', `ElevenLabs ${this.modelo} ${texto.length} letras em ${Date.now() - t0} ms`); return b;
    } catch (e) { if (v3 && [400, 403, 404, 422].includes(e.codigo) && !/voice|quota|payment|paid/.test(e.motivo || '')) { this.anotar('VOZ', 'v3 recusado, uso o multilingual: ' + e.motivo); this.modelo = 'eleven_multilingual_v2'; return this.gerar(texto, voz, tom, vel, this.arquivo(texto, voz, tom, vel)); } this.erro = e.message; this.parado = Date.now() + (e.codigo === 429 ? 5000 : e.codigo ? 300000 : 20000); this.anotar('VOZ', `ElevenLabs falhou: ${e.codigo || ''} ${e.motivo || e.message}`); throw e; }
  }
  // Frases que se repetem ficam prontas antes, para sair na hora.
  async preparar(l, voz, vel) { for (const [texto, tipo] of l) { try { await this.falar(texto, voz, tipo, vel); } catch { return; } } }
  limpar() { try { const l = fs.readdirSync(this.pasta).filter((x) => x.endsWith('.mp3')); if (l.length <= 900) return; l.map((x) => [x, fs.statSync(path.join(this.pasta, x)).mtimeMs]).sort((a, b) => a[1] - b[1]).slice(0, 150).forEach(([x]) => fs.rmSync(path.join(this.pasta, x), { force: true })); } catch { /* limpa na próxima */ } }
}
module.exports = { Onze, tomDe };
