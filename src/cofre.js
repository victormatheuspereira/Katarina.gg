'use strict';
/* Nome do cofre de senhas do Mac. Até a 0.4.4 ele se chamava "katarina.gg Safe Storage", e o aviso do sistema mostrava o nome antigo do app.
 * O Electron só abre um cofre por vez, e o nome é escolhido antes de o app ficar pronto. Por isso a mudança usa um segundo processo, rápido e sem janela:
 * este abre com o cofre antigo, o outro fecha com o novo, e o texto passa direto de um para o outro, sem ir para o disco. */
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const NOVO = 'DIANA', ANTIGO = 'katarina.gg', CAMPOS = ['chave', 'chaveOnze', 'passeSite', 'chaveLogin', 'passeConta'];
const ler = (pasta) => { try { return JSON.parse(fs.readFileSync(path.join(pasta, 'ajustes.json'), 'utf8')) || {}; } catch { return {}; } };
const guardados = (cfg) => CAMPOS.filter((k) => typeof cfg[k] === 'string' && cfg[k]);
const falta = (cfg) => cfg.cofre !== NOVO && guardados(cfg).length > 0;
const nomeDoCofre = (pasta) => (falta(ler(pasta)) ? ANTIGO : NOVO);
function gravar(pasta, cfg) { const f = path.join(pasta, 'ajustes.json'); fs.writeFileSync(f + '.cofre', JSON.stringify(cfg)); fs.renameSync(f + '.cofre', f); }
// Sem nada guardado, só anota. Assim, o que for guardado daqui em diante já nasce no cofre novo.
function anotar(pasta) { const c = ler(pasta); if (c.cofre !== NOVO && !falta(c) && Object.keys(c).length) gravar(pasta, { ...c, cofre: NOVO }); }
// abrir(texto cifrado): com o cofre antigo. fechar({ campo: texto }): com o novo. Se algo falhar, nada muda e o app segue com o cofre antigo.
async function mudar(pasta, abrir, fechar) {
  const c = ler(pasta); if (!falta(c)) return false; const abertos = {}; for (const k of guardados(c)) abertos[k] = abrir(c[k]);
  const novos = await fechar(abertos); if (!guardados(c).every((k) => typeof novos[k] === 'string' && novos[k] && novos[k] !== c[k])) throw new Error('o cofre novo não respondeu'); gravar(pasta, { ...c, ...novos, cofre: NOVO }); return true;
}
// O segundo processo: o mesmo app, aberto com LOLCOACH_COFRE=1.
function fecharEmOutro(programa, args) {
  return (abertos) => new Promise((ok, erro) => {
    const p = spawn(programa, args, { stdio: ['pipe', 'pipe', 'ignore'], env: { ...process.env, LOLCOACH_COFRE: '1' } }), tm = setTimeout(() => { p.kill('SIGKILL'); erro(new Error('o cofre novo demorou demais')); }, 60000); let t = '';
    p.stdout.on('data', (x) => (t += x)); p.on('error', (e) => { clearTimeout(tm); erro(e); }); p.on('close', () => { clearTimeout(tm); try { ok(JSON.parse(/<cofre>([\s\S]*)<\/cofre>/.exec(t)[1])); } catch { erro(new Error('o cofre novo não respondeu')); } }); p.stdin.on('error', () => {}); p.stdin.end(JSON.stringify(abertos));
  });
}
function atender(app, safeStorage) {
  app.setName(NOVO); app.setPath('userData', fs.mkdtempSync(path.join(require('os').tmpdir(), 'diana-cofre-'))); app.setActivationPolicy('prohibited'); let t = ''; process.stdin.on('data', (x) => (t += x)); const veio = new Promise((r) => process.stdin.on('end', r));
  Promise.all([app.whenReady(), veio]).then(() => { const d = JSON.parse(t), o = {}; for (const k of Object.keys(d)) o[k] = safeStorage.encryptString(d[k]).toString('base64'); process.stdout.write(`<cofre>${JSON.stringify(o)}</cofre>`, () => app.exit(0)); }).catch(() => app.exit(1));
}
module.exports = { NOVO, ANTIGO, nomeDoCofre, anotar, mudar, fecharEmOutro, atender };
