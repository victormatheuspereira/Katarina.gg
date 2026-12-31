'use strict';
// Toca a voz de IA (gerada no próprio computador). Enquanto ela não está pronta, usa a voz do sistema.
const Voz = { cfg: {}, vozes: [], estado: {}, lista: {}, vez: 0, espera: 0, fila: Promise.resolve(), cache: new Map(),
  carregar() { this.vozes = speechSynthesis.getVoices().filter((v) => /^pt/i.test(v.lang)).sort((a, b) => this.nota(b) - this.nota(a)); },
  nota: (v) => (/pt[-_]BR/i.test(v.lang) ? 4 : 0) + (/premium/i.test(v.name + v.voiceURI) ? 3 : 0) + (/enhanced|aprimorad/i.test(v.name + v.voiceURI) ? 2 : 0) + (/luciana|fernanda/i.test(v.name) ? 1 : 0),
  dizer: (t) => String(t).replace(/\bAP\b/g, 'a pê').replace(/\bAD\b/g, 'a dê').replace(/\bCS\b/g, 'cê ésse').replace(/\bLoL\b/g, 'lól').replace(/(\d),(\d)/g, '$1 vírgula $2'),
  parar() { this.vez++; this.espera = 0; speechSynthesis.cancel(); if (this.src) try { this.src.stop(); } catch { /* já parou */ } this.fila = Promise.resolve(); },
  falar(texto, urgente, voz) {
    if (this.cfg.mudo && !voz) return; if (urgente) this.parar(); const v = voz || this.cfg.voz, t = this.dizer(texto); if (!this.lista[v] || this.estado.fala !== 'pronta') return this.sistema(t, v);
    // Dica atrasada não serve: com uma fala tocando e outra na fila, a nova é descartada.
    if (!urgente && this.espera >= 2) return; this.espera++;
    // Uma frase de cada vez: a primeira toca enquanto a próxima é gerada.
    const vez = this.vez, partes = t.match(/[^.!?]+[.!?]*/g).map((x) => x.trim()).filter(Boolean); this.fila = this.fila.then(async () => { let prox = this.gerar(partes[0], v); for (let k = 0; k < partes.length; k++) { const s = prox; prox = partes[k + 1] ? s.then(() => this.gerar(partes[k + 1], v)) : null; if (prox) prox.catch(() => {}); if (vez !== this.vez) return; let a; try { a = await s; } catch (e) { a = null; } if (vez !== this.vez) return; if (!a) { this.sistema(t, v); return; } await this.tocar(a, this.lista[v]); } }).finally(() => { if (vez === this.vez) this.espera--; });
  },
  gerar(p, v) { const k = `${v}|${this.cfg.velocidade}|${p}`; if (!this.cache.has(k)) { const g = app.chamar('sintetizar', { texto: p, voz: v }); g.catch(() => this.cache.delete(k)); this.cache.set(k, g); if (this.cache.size > 60) this.cache.delete(this.cache.keys().next().value); } return this.cache.get(k); },
  tocar(a, v) {
    const c = (this.ctx = this.ctx || new AudioContext()); if (c.state === 'suspended') c.resume(); const b = c.createBuffer(1, a.samples.length, a.taxa); b.copyToChannel(Float32Array.from(a.samples), 0); const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = v.tom || 1; g.gain.value = this.cfg.volume ?? 1; let n = s;
    if (v.rouco) { const w = c.createWaveShaper(), k = v.rouco * 14; w.curve = Float32Array.from({ length: 513 }, (_, i) => { const x = i / 256 - 1; return Math.tanh(x * (1 + k)) / Math.tanh(1 + k); }); w.oversample = '2x'; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 3600; const m = c.createGain(); m.gain.value = .55; n.connect(w); w.connect(f); f.connect(m); n = m; }
    if (v.metal) { const m = c.createGain(), o = c.createOscillator(), og = c.createGain(), seco = c.createGain(), soma = c.createGain(); o.frequency.value = 62; og.gain.value = v.metal; m.gain.value = 0; o.connect(og); og.connect(m.gain); seco.gain.value = 1 - v.metal * .5; n.connect(m); n.connect(seco); m.connect(soma); seco.connect(soma); o.start(); o.stop(c.currentTime + b.duration / s.playbackRate.value + .1); n = soma; }
    if (v.eco) { const r = c.createConvolver(), t = Math.round(c.sampleRate * v.sala), ir = c.createBuffer(1, t, c.sampleRate), d = ir.getChannelData(0); for (let i = 0; i < t; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / t) ** 3; r.buffer = ir; const e = c.createGain(); e.gain.value = v.eco; n.connect(r); r.connect(e); e.connect(g); }
    n.connect(g); g.connect(c.destination); this.src = s; return new Promise((ok) => { s.onended = ok; s.start(); });
  },
  sistema(t, v) { const fem = !this.lista[v] || this.lista[v].grupo === 'Feminina'; const l = this.vozes, m = l.find((x) => /felipe|male|reed|eddy/i.test(x.name)); const u = new SpeechSynthesisUtterance(t), w = (!fem && m) || l[0]; if (w) u.voice = w; u.lang = 'pt-BR'; u.rate = this.cfg.velocidade || 1; u.volume = this.cfg.volume ?? 1; this.atual = u; speechSynthesis.speak(u); },
};
Voz.carregar(); speechSynthesis.onvoiceschanged = () => Voz.carregar();
// Pergunta por voz: para sozinha no silêncio ou aos 10 segundos. O som não sai do computador.
const Mic = { gravando: false, async alternar() {
  if (this.gravando) return this.parar(); if (!(await app.chamar('microfone'))) throw new Error('O Mac bloqueou o microfone. Libere em Ajustes do Sistema, Privacidade e Segurança, Microfone.');
  this.gravando = true; aoGravar(true); let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch { this.gravando = false; aoGravar(false); throw new Error('Não encontrei um microfone liberado.'); } const rec = new MediaRecorder(st, { mimeType: 'audio/webm' }), p = []; const ctx = new AudioContext(), an = ctx.createAnalyser(); an.fftSize = 1024; ctx.createMediaStreamSource(st).connect(an); const b = new Float32Array(1024); let falou = 0, quieto = 0; Voz.parar();
  const t = setInterval(() => { an.getFloatTimeDomainData(b); const n = Math.sqrt(b.reduce((s, x) => s + x * x, 0) / b.length); if (n > .015) { falou++; quieto = 0; } else quieto++; if ((falou > 2 && quieto > 11) || (!falou && quieto > 50)) this.parar(); }, 100), lim = setTimeout(() => this.parar(), 10000);
  rec.ondataavailable = (e) => p.push(e.data); rec.onstop = async () => { clearInterval(t); clearTimeout(lim); st.getTracks().forEach((x) => x.stop()); this.gravando = false; aoGravar(false); try { if (falou > 2) { const a = await ctx.decodeAudioData(await new Blob(p).arrayBuffer()), o = new OfflineAudioContext(1, Math.ceil(a.duration * 16000), 16000), s = o.createBufferSource(); s.buffer = a; s.connect(o.destination); s.start(); const r = await o.startRendering(); await app.chamar('audio', r.getChannelData(0)); } } catch (e) { avisar(e.message); } ctx.close(); }; this.rec = rec; rec.start();
}, parar() { if (this.rec && this.rec.state === 'recording') this.rec.stop(); } };
