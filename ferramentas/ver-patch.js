'use strict'; // confere no app aberto: LoL em patch novo para tudo; no patch certo, volta sozinho
const { _electron } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), ok = require('assert/strict'); const { patchDe } = require('../src/patch'), meu = patchDe(require('../dados/catalogo.json').versao); let v = '99.1.1', escolhas = 0;
const s = http.createServer((q, r) => { const j = (x) => r.end(JSON.stringify(x)); if (q.url.includes('game-version')) return j(v); if (q.url.includes('champion-summary')) return j([{ id: 1, alias: 'Ahri' }]); if (q.url.includes('champ-select')) escolhas++; r.statusCode = 404; j({}); });
s.listen(0, '127.0.0.1', async () => {
  const d = fs.mkdtempSync(os.tmpdir() + '/lp-'), porta = s.address().port, lock = d + '/lockfile'; fs.writeFileSync(lock, `LeagueClient:1:${porta}:x:http`); let a, cod = 0;
  try {
    a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', ...(process.env.HTTPS_PROXY ? ['--proxy-server=' + (process.env.HTTPS_PROXY || 'direct://')] : []), path.join(__dirname, '..')], env: { ...process.env, LOLCOACH_SEM_BAIXAR: '1', LOLCOACH_SEM_VERSAO: '1', LOLCOACH_DADOS: d, LOLCOACH_LOCKFILE: lock, LOLCOACH_API: `http://127.0.0.1:${porta}/liveclientdata/allgamedata` } });
    await a.firstWindow(); await new Promise((r) => setTimeout(r, 2500)); const p = a.windows().find((x) => x.url().includes('painel')); p.on('pageerror', (e) => { console.log('PAGE', e.message); cod = 1; }); const h1 = (t) => p.waitForFunction((x) => (document.querySelector('#tela h1') || {}).textContent?.includes(x), t, { timeout: 12000 });
    await h1('99.1'); await p.click('nav .mn>[data-aba=runas]'); await h1('99.1'); ok.equal(await p.locator('#simula').isDisabled(), true); await p.waitForTimeout(2500); ok.equal(escolhas, 0); await p.screenshot({ path: path.join(__dirname, '../prints/42-patch-novo.png') }); console.log('ok travou no patch novo, sem ler a seleção');
    fs.writeFileSync(lock, `LeagueClient:1:${porta}:x:http`); v = meu + '.5'; await p.waitForFunction(() => document.querySelector('#tela h1').textContent === 'Runas', null, { timeout: 40000 }); ok.ok(escolhas > 0); console.log('ok voltou sozinho no patch certo');
  } catch (e) { cod = 1; console.log('FALHOU', e.message); } finally { if (a) await a.close(); s.close(); process.exit(cod); }
});
