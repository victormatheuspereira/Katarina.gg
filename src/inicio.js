'use strict';
// Porta de entrada do app instalado. Escolhe a versão mais nova e recebe os arquivos de atualização. Mexer aqui exige o instalador completo.
const { app, dialog, BrowserWindow } = require('electron'); const path = require('path');
// A pasta de dados continua com o nome antigo: assim ajustes, histórico e vozes valem também no app com o nome novo.
app.setPath('userData', process.env.LOLCOACH_DADOS || path.join(app.getPath('appData'), 'LOL Coach'));
const { criar } = require('./atualizar'); const embutida = require('../package.json').version, at = criar(app.getPath('userData'), embutida); let pendente = null, carregado = false;
process.env.LOLCOACH_MODULOS = path.join(__dirname, '../node_modules');
const info = global.lolcoach = { versao: embutida, novidades: null, instalar };
function reabrir() { if (process.env.LOLCOACH_SEM_REABRIR) return; app.relaunch(); app.quit(); }
function instalar(f) { try { const d = at.instalar(f, info.versao); reabrir(); return { ok: true, versao: d.versao }; } catch (e) { return { ok: false, erro: e.message }; } }
app.on('open-file', (e, f) => { e.preventDefault(); if (!carregado) { pendente = f; return; } const r = instalar(f); info.ultima = r; if (!r.ok && !process.env.LOLCOACH_SEM_REABRIR) dialog.showMessageBox({ type: 'info', message: 'katarina.gg', detail: r.erro }); });
app.whenReady().then(() => {
  let aviso = null; if (pendente) { try { at.instalar(pendente, (at.escolher() || info).versao); } catch (e) { aviso = e.message; } } carregado = true;
  const v = at.escolher(); if (v) { try { at.tentar(v.versao); Object.assign(info, { versao: v.versao, novidades: v.novidades }); require(path.join(v.raiz, 'src/main.js')); const abriu = () => BrowserWindow.getAllWindows().some((w) => !w.isDestroyed()), t = setTimeout(() => { if (abriu()) at.deuCerto(); else { at.recusar(v.versao); app.relaunch(); app.exit(0); } }, 12000); app.on('before-quit', () => { clearTimeout(t); if (abriu()) at.deuCerto(); }); } catch (e) { console.error('atualização', e); at.recusar(v.versao); app.relaunch(); app.exit(0); } } else require('./main');
  if (aviso) dialog.showMessageBox({ type: 'info', message: 'katarina.gg', detail: aviso });
});
