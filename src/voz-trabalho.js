'use strict';
// Processo separado: gera a fala e entende a pergunta sem travar o app.
const path = require('path'), os = require('os'); let s, tts, asr, pasta; const nt = Math.max(2, Math.min(4, Math.floor(os.cpus().length / 2)));
const abrir = () => (s = s || require(process.env.LOLCOACH_MODULOS ? path.join(process.env.LOLCOACH_MODULOS, 'sherpa-onnx-node') : 'sherpa-onnx-node'));
const A = {
  carregar(d) { pasta = d.pasta; const K = path.join(pasta, 'kokoro-int8-multi-lang-v1_0'); tts = tts || new (abrir().OfflineTts)({ model: { kokoro: { model: K + '/model.int8.onnx', voices: K + '/voices.bin', tokens: K + '/tokens.txt', dataDir: K + '/espeak-ng-data', lang: 'pt-br' }, numThreads: nt, provider: 'cpu' }, maxNumSentences: 1 }); return true; },
  falar(d) { const a = tts.generate({ text: d.texto, sid: d.sid, speed: d.velocidade, enableExternalBuffer: false }); return { samples: a.samples, taxa: a.sampleRate }; },
  ouvir(d) { const W = path.join(d.pasta, 'sherpa-onnx-whisper-base'); asr = asr || new (abrir().OfflineRecognizer)({ featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig: { whisper: { encoder: W + '/base-encoder.int8.onnx', decoder: W + '/base-decoder.int8.onnx', language: 'pt', task: 'transcribe', tailPaddings: -1 }, tokens: W + '/base-tokens.txt', numThreads: nt } }); const st = asr.createStream(); st.acceptWaveform({ sampleRate: 16000, samples: Float32Array.from(d.samples) }); asr.decode(st); return asr.getResult(st).text.trim(); },
};
process.parentPort.on('message', ({ data: { id, acao, dado } }) => { try { process.parentPort.postMessage({ id, ok: A[acao](dado) }); } catch (e) { process.parentPort.postMessage({ id, erro: String(e.message || e) }); } });
