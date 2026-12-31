'use strict';
/* Atualização por arquivo: "katarina.gg-x.y.z.lolcoach" = 64 bytes de assinatura Ed25519 + gzip de { versao, base, novidades, arquivos }.
 * O app instalado nunca é alterado: o código novo fica na pasta de dados. Assim o Mac mantém as permissões já dadas.
 * Só entra arquivo assinado com a nossa chave, e a assinatura é conferida de novo a cada abertura. */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const BASE = 1; // sobe só quando o Electron ou o motor de voz mudam e é preciso o instalador completo
const PUBLICA = fs.readFileSync(path.join(__dirname, '../dados/chave-publica.pem'), 'utf8');
const num = (v) => { const m = /^(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/.exec(v); if (!m) throw new Error('Versão inválida.'); return +m[1] * 1e8 + +m[2] * 1e4 + +m[3]; };
function abrir(buf) {
  if (buf.length < 80 || buf.length > 60e6) throw new Error('Este arquivo não é uma atualização do katarina.gg.');
  const corpo = buf.subarray(64); if (!crypto.verify(null, corpo, PUBLICA, buf.subarray(0, 64))) throw new Error('O arquivo de atualização está incompleto ou foi alterado. Baixe de novo.');
  const d = JSON.parse(zlib.gunzipSync(corpo, { maxOutputLength: 200e6 })); num(d.versao); return d;
}
function criar(dados, versaoBase) {
  const pasta = path.join(dados, 'atualizacoes'), tent = path.join(pasta, 'tentando.json'), ruins = path.join(pasta, 'ruins.json');
  const lerJ = (f, p) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return p; } };
  const raizDe = (v) => path.join(pasta, v);
  // Confere cada arquivo no disco com o pacote assinado; se algo não bater, extrai de novo.
  function preparar(d) {
    const raiz = raizDe(d.versao); for (const [n, b64] of Object.entries(d.arquivos)) { const alvo = path.join(raiz, n); if (!alvo.startsWith(raiz + path.sep)) throw new Error('Arquivo inválido.'); const b = Buffer.from(b64, 'base64'); let igual = false; try { igual = fs.readFileSync(alvo).equals(b); } catch { /* ainda não existe */ } if (!igual) { fs.mkdirSync(path.dirname(alvo), { recursive: true }); fs.writeFileSync(alvo + '.tmp', b); fs.renameSync(alvo + '.tmp', alvo); } }
    return { versao: d.versao, raiz, novidades: d.novidades };
  }
  return {
    // Melhor versão disponível: a atualização assinada mais nova ou, se nada servir, a que veio no app.
    escolher() {
      const t = lerJ(tent, null); let ruim = lerJ(ruins, []); if (t && t.vezes >= 2 && !ruim.includes(t.versao)) { ruim.push(t.versao); fs.writeFileSync(ruins, JSON.stringify(ruim)); fs.rmSync(tent, { force: true }); }
      let l = []; try { l = fs.readdirSync(pasta).filter((f) => /^\d+\.\d+\.\d+\.lolcoach$/.test(f)).map((f) => f.slice(0, -9)); } catch { /* sem atualizações */ }
      for (const v of l.filter((x) => num(x) > num(versaoBase) && !ruim.includes(x)).sort((a, b) => num(b) - num(a))) { try { const d = abrir(fs.readFileSync(path.join(pasta, v + '.lolcoach'))); if (d.versao === v && d.base <= BASE) return preparar(d); } catch { /* tenta a anterior */ } }
      return null;
    },
    instalar(arquivo, atual) {
      const st = fs.statSync(arquivo); if (!st.isFile() || st.size > 60e6) throw new Error('Este arquivo não é uma atualização do katarina.gg.'); const buf = fs.readFileSync(arquivo), d = abrir(buf);
      if (d.base > BASE) throw new Error(`A versão ${d.versao} precisa do instalador completo.`); if (num(d.versao) === num(atual)) throw new Error(`Você já está na versão ${atual}.`); if (num(d.versao) < num(atual)) throw new Error(`Este arquivo é da versão ${d.versao}, mais antiga que a sua (${atual}).`);
      fs.mkdirSync(pasta, { recursive: true }); const alvo = path.join(pasta, d.versao + '.lolcoach'); fs.writeFileSync(alvo + '.tmp', buf); fs.renameSync(alvo + '.tmp', alvo); fs.writeFileSync(ruins, JSON.stringify(lerJ(ruins, []).filter((v) => v !== d.versao))); fs.rmSync(tent, { force: true }); preparar(d); return d;
    },
    // Se a versão nova cair duas vezes seguidas logo ao abrir, o app volta sozinho para a anterior.
    tentar(v) { const t = lerJ(tent, null); fs.writeFileSync(tent, JSON.stringify({ versao: v, vezes: t && t.versao === v ? t.vezes + 1 : 1 })); },
    deuCerto() { fs.rmSync(tent, { force: true }); },
    recusar(v) { fs.writeFileSync(ruins, JSON.stringify([...new Set([...lerJ(ruins, []), v])])); fs.rmSync(tent, { force: true }); },
  };
}
module.exports = { criar, abrir, BASE };
