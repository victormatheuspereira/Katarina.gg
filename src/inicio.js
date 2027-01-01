'use strict';
// Porta de entrada do app instalado. Escolhe a versão mais nova e recebe os arquivos de atualização. Mexer aqui exige o instalador completo.
const { app, dialog, BrowserWindow, Menu } = require('electron'); const path = require('path');
// A pasta de dados continua com o nome antigo: assim ajustes, histórico e vozes valem também no app com o nome novo.
app.setPath('userData', process.env.LOLCOACH_DADOS || path.join(app.getPath('appData'), 'LOL Coach'));
// As chaves guardadas no Mac ficam ligadas a este nome. Ele vale só até o app abrir, para a troca de nome não pedir as chaves de novo.
if (process.platform === 'darwin') app.setName('katarina.gg');
const { criar } = require('./atualizar'); const embutida = require('../package.json').version, at = criar(app.getPath('userData'), embutida); let pendente = null, carregado = false;
process.env.LOLCOACH_MODULOS = path.join(__dirname, '../node_modules');
const info = global.lolcoach = { versao: embutida, novidades: null, instalar };
// Reabre sem o arquivo que veio no comando: senão ele seria instalado de novo a cada volta.
function relancar() { app.relaunch({ args: process.argv.slice(1).filter((x) => !/\.lolcoach$/i.test(x)) }); }
function reabrir() { if (process.env.LOLCOACH_SEM_REABRIR) return; relancar(); app.quit(); }
function instalar(f) { try { const d = at.instalar(f, info.versao); reabrir(); return { ok: true, versao: d.versao }; } catch (e) { return { ok: false, erro: e.message }; } }
function receber(f) { if (!carregado) { pendente = f; return; } const r = instalar(f); info.ultima = r; if (!r.ok && !process.env.LOLCOACH_SEM_REABRIR) dialog.showMessageBox({ type: 'info', message: 'DIANA', detail: r.erro }); }
app.on('open-file', (e, f) => { e.preventDefault(); receber(f); });
// No Windows, o arquivo aberto com dois cliques chega como argumento: neste processo ou, com o app já aberto, no aviso de segunda abertura.
const arquivoDe = (l) => (l || []).slice(1).find((x) => /\.lolcoach$/i.test(x) && path.isAbsolute(x));
if (process.platform === 'win32') { app.setAppUserModelId('app.lolcoach.desktop'); if (app.requestSingleInstanceLock()) { const f = arquivoDe(process.argv); if (f) receber(f); app.on('second-instance', (_e, l) => { const g = arquivoDe(l); if (g) receber(g); }); } else app.exit(0); }
app.whenReady().then(() => {
  if (process.platform === 'darwin') { app.setName('DIANA'); Menu.setApplicationMenu(Menu.buildFromTemplate(['appMenu', 'editMenu', 'viewMenu', 'windowMenu'].map((role) => ({ role })))); }
  let aviso = null; if (pendente) { try { at.instalar(pendente, (at.escolher() || info).versao); } catch (e) { aviso = e.message; } } carregado = true;
  const v = at.escolher(); if (v) { try { at.tentar(v.versao); Object.assign(info, { versao: v.versao, novidades: v.novidades }); require(path.join(v.raiz, 'src/main.js')); const abriu = () => BrowserWindow.getAllWindows().some((w) => !w.isDestroyed()), t = setTimeout(() => { if (abriu()) at.deuCerto(); else { at.recusar(v.versao); relancar(); app.exit(0); } }, 12000); app.on('before-quit', () => { clearTimeout(t); if (abriu()) at.deuCerto(); }); } catch (e) { console.error('atualização', e); at.recusar(v.versao); relancar(); app.exit(0); } } else require('./main');
  if (aviso) dialog.showMessageBox({ type: 'info', message: 'DIANA', detail: aviso });
});
