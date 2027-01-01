'use strict'; // Cadeado com o site fora do ar: o que é grátis abre, e a parte da I.A fica trancada
const { _electron } = require('playwright'), path = require('path'), fs = require('fs'), os = require('os'), ok = require('node:assert/strict'), P = process.env.SAIDA || path.join(__dirname, '../prints');
(async () => {
  const dados = fs.mkdtempSync(path.join(os.tmpdir(), 'dn-cd-')); let falhou = false, a;
  try {
    a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--force-device-scale-factor=' + (process.env.ESCALA || 1), '--proxy-server=' + (process.env.HTTPS_PROXY || 'direct://'), path.join(__dirname, '..')], env: { ...process.env, LOLCOACH_SIM_JANELAS: '1', LOLCOACH_PASSO: '14', LOLCOACH_SEM_BAIXAR: '1', LOLCOACH_SEM_VERSAO: '1', LOLCOACH_DADOS: dados } });
    await a.firstWindow(); await new Promise((f) => setTimeout(f, 2500)); const p = a.windows().find((x) => x.url().includes('painel')); p.setDefaultTimeout(9000); p.on('pageerror', (e) => { falhou = true; console.log('PAGE', e.message); });
    const foto = async (n) => { await p.waitForTimeout(700); await p.screenshot({ path: `${P}/c-${n}.png` }); };
    await p.click('nav .mn>[data-aba=historico]'); await p.waitForSelector('.trava .frenteT'); ok.equal(await p.locator('.plT').count(), 3); ok.match(await p.locator('.plsT').innerText(), /19,90[\s\S]*36,90[\s\S]*49,90/); ok.match(await p.locator('.frenteT').innerText(), /ainda não abriram/); ok.equal(await p.locator('.plT button:not([disabled])').count(), 0); await foto('analises'); console.log('ok análises trancadas');
    for (const c of ['analises', 'demo', 'audio', 'chaveOnze']) ok.match(await p.evaluate((c) => app.chamar(c).then(() => 'passou', (e) => e.message), c), /Escolha um plano/); ok.equal(await p.locator('#mic').isDisabled(), true); console.log('ok trancado também por dentro');
    await p.click('#barra [data-janela=app]'); for (const k of ['voz', 'overlays', 'conta']) { await p.click(`#janela aside [data-janela=${k}]`); await p.waitForSelector('#janela .plT'); await foto(k); } await p.keyboard.press('Escape'); console.log('ok voz, painéis e conta com os planos');
    await p.click('nav .mn>[data-aba=campeoes]'); await p.waitForTimeout(600); ok.equal(await p.locator('#tela .trava').count(), 0); await foto('campeoes'); console.log('ok campeões continua grátis');
  } catch (e) { falhou = true; console.log('FALHOU', e.message.split('\n').slice(0, 4).join(' | ')); }
  console.log((fs.readFileSync(dados + '/diario.txt', 'utf8').match(/ ERRO .*/g) || ['sem erros no diário']).slice(0, 4).join('\n')); if (a) await a.close(); process.exit(falhou ? 1 : 0);
})();
