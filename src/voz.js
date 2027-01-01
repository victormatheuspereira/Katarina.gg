'use strict';
const { utilityProcess } = require('electron'); const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawn } = require('child_process'); const { descompactar } = require('./descompactar'); const { VOZES, jeito } = require('./vozes');
const G = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/';
const PACOTES = {
  fala: { url: G + 'tts-models/kokoro-int8-multi-lang-v1_0.tar.bz2', dir: 'kokoro-int8-multi-lang-v1_0', prova: 'voices.bin', sha: '986f8279096a8feeba7debbb229c9d878cb52caed46ad53279b2a0557bf121d7', so: null },
  ouvido: { url: G + 'asr-models/sherpa-onnx-whisper-base.tar.bz2', dir: 'sherpa-onnx-whisper-base', prova: 'base-tokens.txt', sha: '911b2083efd7c0dca2ac3b358b75222660dc09fb716d64fbfc417ba6c99ff3de', so: ['base-encoder.int8.onnx', 'base-decoder.int8.onnx', 'base-tokens.txt'] },
};
class Voz {
  constructor(pasta, avisar) { this.pasta = pasta; this.avisar = avisar; this.estado = { fala: this.tem('fala') ? 'pronta' : 'falta', ouvido: this.tem('ouvido') ? 'pronta' : 'falta', pct: 0 }; this.n = 0; this.esp = new Map(); }
  tem(q) { const p = PACOTES[q]; return fs.existsSync(path.join(this.pasta, p.dir, '.completo')); }
  async baixar(q) {
    if (this.estado[q] !== 'falta' && this.estado[q] !== 'erro') return; const p = PACOTES[q]; this.estado[q] = 'baixando'; this.estado.pct = 0; this.avisar(); const arq = path.join(this.pasta, q + '.tar.bz2');
    try {
      fs.mkdirSync(this.pasta, { recursive: true }); const r = await fetch(p.url); if (!r.ok) throw new Error('HTTP ' + r.status); const total = Number(r.headers.get('content-length')) || 1, h = crypto.createHash('sha256'), f = fs.createWriteStream(arq); let n = 0;
      for await (const c of r.body) { h.update(c); n += c.length; if (!f.write(c)) await new Promise((ok) => f.once('drain', ok)); const pct = Math.floor((n / total) * 100); if (pct !== this.estado.pct) { this.estado.pct = pct; if (pct % 2 === 0) this.avisar(); } } await new Promise((ok, no) => f.end((e) => (e ? no(e) : ok())));
      if (h.digest('hex') !== p.sha) throw new Error('arquivo diferente do esperado'); const dst = path.join(this.pasta, p.dir); fs.rmSync(dst, { recursive: true, force: true });
      const so = (p.so || []).map((x) => `${p.dir}/${x}`); if (process.platform === 'win32') await descompactar(arq, this.pasta, so); else await new Promise((ok, no) => { const t = spawn('tar', ['xjf', arq, '-C', this.pasta, ...so]); t.on('error', no); t.on('close', (c) => (c ? no(new Error('tar ' + c)) : ok())); }); if (!fs.existsSync(path.join(dst, p.prova))) throw new Error('pacote incompleto'); fs.writeFileSync(path.join(dst, '.completo'), p.sha); this.estado[q] = 'pronta';
    } catch (e) { console.error('voz:', e.message); if (this.erro) this.erro(e); this.estado[q] = 'erro'; } finally { fs.rmSync(arq, { force: true }); this.avisar(); }
  }
  pedir(acao, dado) {
    if (!this.p) { this.p = utilityProcess.fork(path.join(__dirname, 'voz-trabalho.js'), [], { serviceName: 'Voz' }); this.p.on('message', (m) => { const e = this.esp.get(m.id); this.esp.delete(m.id); if (e) (m.erro ? e.no(new Error(m.erro)) : e.ok(m.ok)); }); this.p.on('exit', () => { this.p = null; this.pronto = null; for (const e of this.esp.values()) e.no(new Error('a voz parou')); this.esp.clear(); }); }
    return new Promise((ok, no) => { const id = ++this.n; this.esp.set(id, { ok, no }); this.p.postMessage({ id, acao, dado }); });
  }
  async falar(texto, voz, vel = 1, tipo) { const v = VOZES[voz]; if (!v || this.estado.fala !== 'pronta') return null; this.pronto = this.pronto || this.pedir('carregar', { pasta: this.pasta }); await this.pronto; const [ritmo, tom] = jeito(tipo); const a = await this.pedir('falar', { texto: String(texto).slice(0, 400), sid: v.sid, velocidade: Math.max(.6, Math.min(1.8, vel * ritmo / tom)) }); return { ...a, tom }; }
  ouvir(samples) { return this.pedir('ouvir', { pasta: this.pasta, samples }); }
  fim() { if (this.p) this.p.kill(); }
}
// No Windows, o motor de voz não abre pastas com acento (C:\Users\João). Nesse caso as vozes ficam na pasta comum do computador.
// A pasta continua com o nome antigo para não baixar as vozes de novo.
function pastaDaVoz(p, sistema, comum) { return sistema === 'win32' && /[^\x20-\x7e]/.test(p) ? path.join(comum || 'C:\\ProgramData', 'katarina.gg', 'vozes') : p; }
module.exports = { Voz, pastaDaVoz };
