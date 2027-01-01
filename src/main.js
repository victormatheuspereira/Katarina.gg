'use strict';
const { app, BrowserWindow, ipcMain, globalShortcut, screen, safeStorage, systemPreferences, session, desktopCapturer, shell, Notification, Tray, Menu, nativeImage } = require('electron');
const fs = require('fs'), path = require('path'), { Worker } = require('worker_threads');
const { NOME, ANTIGO } = require('./marca'); const { Motor } = require('./motor'); const { Builds } = require('./builds'); const { lerItens } = require('./ler-itens');
const { Coach, MODULOS } = require('./coach'); const { pegar, resumir } = require('./leitura'); const { Selecao, acesso } = require('./selecao'); const { Runas, lerRunas, FRAG, provaveis } = require('./runas'); const { Simulador } = require('./simulador'); const perguntas = require('./perguntas'); const { Comeco } = require('./comeco'); const { arrastar, escalaDe, LARG, ALT } = require('./arrasto'); const { Frente } = require('./frente'); const { Draft } = require('./draft'); const { vitrine } = require('./vitrine'); const { Voz, pastaDaVoz } = require('./voz'); const { VOZES, ANTIGAS } = require('./vozes'); const { ORDEM } = require('./selva');
const { Rivais } = require('./rivais'); const { Meta } = require('./meta'), { analisar } = require('./laboratorio'), { Preparo } = require('./preparo'), { Minhas } = require('./minhas'), { Pdl } = require('./pdl'), discord = require('./discord'), { Onze } = require('./onze'), versoes = require('./versoes'), camada = require('./camada'), { execFile } = require('child_process'), { POS } = require('./builds'), { Patch, patchDe } = require('./patch');
const API_JOGO = process.env.LOLCOACH_API || 'https://127.0.0.1:2999/liveclientdata/allgamedata';
const VERSAO = (global.lolcoach || {}).versao || require('../package.json').version;
if (!app.requestSingleInstanceLock()) app.quit();

const ler = (f, padrao) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return padrao; } };
const gravar = (f, d) => { const t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(d)); fs.renameSync(t, f); };
const dir = () => app.getPath('userData'), CFG = () => path.join(dir(), 'ajustes.json'), HIST = () => path.join(dir(), 'partidas.json'), PDL = () => path.join(dir(), 'pdl.json'), ANALISES = () => path.join(dir(), 'analises.json');
let draft, painel, overlay, mapa, carga, rivais, meta, preparo, minhas, voz, cfg, motor, builds, coach, selecao, runas, lol, sim = null, hist = [], solto = { overlay: false, mapa: false }, escondido = false, saindo = false, falhas = 0, token = null, ocupado = false;
// Diário para acompanhar testes: ~/katarina.gg/diario.txt, sem nomes de jogadores. A pasta com o nome antigo é aproveitada.
const PASTA = process.env.LOLCOACH_DADOS || path.join(app.getPath('home'), NOME); if (!process.env.LOLCOACH_DADOS) try { const v = path.join(app.getPath('home'), ANTIGO); if (fs.existsSync(path.join(v, 'diario.txt')) && !fs.existsSync(PASTA)) fs.renameSync(v, PASTA); } catch { /* segue com uma pasta nova */ }
const DIARIO = path.join(PASTA, 'diario.txt'); let ultimoRetrato = -99;
function anotar(tipo, d) { try { fs.mkdirSync(PASTA, { recursive: true }); if (fs.existsSync(DIARIO) && fs.statSync(DIARIO).size > 8e6) fs.renameSync(DIARIO, DIARIO + '.antigo'); fs.appendFileSync(DIARIO, `${new Date().toISOString()} ${tipo} ${typeof d === 'string' ? d : JSON.stringify(d)}\n`); } catch { /* o diário nunca derruba o app */ } }
process.on('uncaughtException', (e) => anotar('ERRO', e.stack || String(e))); process.on('unhandledRejection', (e) => anotar('ERRO', (e && e.stack) || String(e)));
let rivalEspera = 0; let estado = { fase: 'esperando' }; const eloGuardado = () => { const e = require('../dados/elos.json'), l = ler(path.join(dir(), 'elos.json'), null); return l && l.patch === e.patch && l.data >= e.data ? l : e; };

const LOGIN = require('../dados/login.json'), { Conta, chaveBoa } = require('./conta'), chaveLogin = () => LOGIN.firebase || cfg.chaveLogin || '';
const conta = new Conta({ chave: chaveLogin, passe: () => segredo('passeConta'), dados: () => cfg.conta || null, guardar: (p, d) => { guardar('passeConta', p); if (d) cfg.conta = d; else delete cfg.conta; gravar(CFG(), cfg); } });
function publicoCfg() { const { chave, chaveOnze, passeConta, minhasRunas, ...r } = cfg; return { ...r, temChave: !!chave, temOnze: !!chaveOnze, temLogin: chaveBoa(chaveLogin()), discordPronto: discord.valido(LOGIN.discord) }; }
function segredo(n) { if (!cfg[n]) return null; try { return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(Buffer.from(cfg[n], 'base64')) : null; } catch { return null; } }
const chave = () => segredo('chave');
function guardar(n, v) { if (!v) delete cfg[n]; else { if (!safeStorage.isEncryptionAvailable()) throw new Error('Não consegui guardar a chave com segurança neste computador.'); cfg[n] = safeStorage.encryptString(String(v).trim()).toString('base64'); } gravar(CFG(), cfg); enviar(); }
// O perfil é grande e muda pouco: vai em um canal só dele, quando muda.
let vPerfil = 0, foiPerfil = -1; // Última leitura das contas dele, para o app continuar aberto com o LoL fechado.
function cofre() {
  const arq = (p) => path.join(dir(), 'contas', require('crypto').createHash('sha256').update(String(p)).digest('hex').slice(0, 24) + '.json'), minha = (p) => (cfg.contas || []).some((c) => c.puuid === p);
  return { minha, ultima: () => (minha(cfg.ultimaConta) ? cfg.ultimaConta : null), abriu: (p) => { if (cfg.ultimaConta !== p) { cfg.ultimaConta = p; gravar(CFG(), cfg); } }, ler: (p) => (minha(p) ? ler(arq(p), null) : null), gravar: (p, d) => { fs.mkdirSync(path.join(dir(), 'contas'), { recursive: true }); gravar(arq(p), d); }, apagar: (p) => fs.rmSync(arq(p), { force: true }) };
}
function enviarPerfil(sempre) { if (!painel || painel.isDestroyed() || (!sempre && foiPerfil === vPerfil)) return; foiPerfil = vPerfil; painel.webContents.send('perfil', { v: vPerfil, dados: minhas && minhas.dados, minha: !!minhas && !minhas.alvo, quem: minhas && minhas.quem, dono: minhas && minhas.dono }); }
function enviar() { enviarPerfil(); const d = { ...estado, runas: runas && runas.publico(), preparo: preparo && preparo.publico(), forca: meta && meta.publico(), rivais: ['carregando', 'partida'].includes(estado.fase) && rivais ? timesDaTela() : null, times: undefined, cfg: publicoCfg(), nome: NOME, versao: VERSAO, novidades: cfg.vistaVersao === VERSAO ? null : (global.lolcoach || {}).novidades || [], patch: motor.cat.versao, fonte: builds.base.data, demo: !!sim, hist: hist.slice(0, 40), voz: voz.estado, local: { permissao: permissaoTela(), nota: achado && achado.nota }, mac: process.platform === 'darwin', win: process.platform === 'win32', noInicio: noInicio(), login: estadoLogin, nova, listaV, uso11: onze && onze.info, erro11: onze && onze.erro }; for (const w of [painel, overlay, mapa, carga]) if (w && !w.isDestroyed()) w.webContents.send('estado', d); porCima(); mostrarOverlay(); mostrarCarga(d.rivais && d.rivais.length); }
function falar(f) { if (painel && !painel.isDestroyed()) painel.webContents.send('fala', f); } // só voz: na tela da partida nada aparece por escrito
/* No Mac, um app comum não aparece por cima de outro que ocupa um espaço de tela inteira (o LoL "sem bordas" faz isso).
 * Durante a partida o app vira "acessório", some do Dock e os painéis ficam à frente. Quando ela acaba, tudo volta. */
let emJogo = false, nivel = 1000, medindo = false, mediu = 0, situacao = ''; const painelOver = () => [overlay, mapa, carga].filter((w) => w && !w.isDestroyed());
function porNivel(n) { nivel = Math.max(1000, Math.min(2147483000, n)); for (const w of painelOver()) { w.setAlwaysOnTop(true, 'screen-saver', nivel - 1000); w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); } }
function porCima() {
  if (process.platform !== 'darwin') return; const jogo = !sim && ['partida', 'carregando'].includes(estado.fase); if (jogo !== emJogo) { emJogo = jogo; mediu = 0; situacao = ''; app.setActivationPolicy(jogo ? 'accessory' : 'regular'); if (jogo) porNivel(1000); else { nivel = 1000; if (!painel.isVisible()) painel.showInactive(); } anotar('JANELAS', jogo ? 'modo partida' : 'modo normal'); }
  if (!jogo || medindo || Date.now() - mediu < (situacao === 'frente' ? 30000 : 4000)) return; medindo = true; mediu = Date.now();
  camada.janelas().then((l) => { const s = camada.situar(l, process.pid); if (!s) { if (situacao !== 'sem') anotar('JANELAS', 'não achei a janela do jogo: ' + [...new Set(l.filter((w) => w.b && w.b.Width > 700).map((w) => `${w.d} ${w.c}`))].join(', ')); situacao = 'sem'; return; } const b = s.jogo.b, agora = s.atras ? 'atrás' : s.nossas ? 'frente' : 'escondida'; if (agora !== situacao) anotar('JANELAS', `jogo camada ${s.jogo.c} ${b.Width}x${b.Height} em ${b.X},${b.Y}; painéis ${agora} no nível ${nivel}`); situacao = agora; if (s.jogo.c >= nivel) porNivel(s.jogo.c + 1); if (s.atras) for (const w of painelOver()) if (w.isVisible()) w.moveTop(); }).catch((e) => { if (situacao !== 'erro') anotar('JANELAS', 'não medi: ' + e.message.split('\n')[0]); situacao = 'erro'; mediu = Date.now() + 60000; }).finally(() => { medindo = false; });
}
// Versão nova no GitHub: avisa no app e, com um clique, baixa, instala e abre de novo.
let nova = null, listaV = null, ultimaV = null, procurandoV = false, avisada = null;
async function procurarVersao() {
  if (procurandoV || (nova && nova.estado === 'baixando')) return; procurandoV = true;
  try { const r = await versoes.verificar(VERSAO); listaV = Date.now(); ultimaV = r.lista; if (r.nova && (!nova || versoes.num(r.nova.versao) >= versoes.num(nova.versao))) { const t = r.lista.find((x) => x.versao === r.nova.versao) || {}; if (!nova || nova.versao !== r.nova.versao) { nova = { ...r.nova, titulo: t.titulo, estado: 'nova', pct: 0 }; anotar('VERSAO', 'saiu a ' + nova.versao); } else if (!nova.titulo && t.titulo) nova.titulo = t.titulo; avisarVersao(); } else if (!r.nova && !(nova && Date.now() - olhei < 180000)) nova = null; enviar(); }
  catch (e) { anotar('VERSAO', 'não procurei: ' + e.message); throw new Error('Não consegui falar com o GitHub agora. Tento de novo sozinho.'); } finally { procurandoV = false; }
}
// Avisa uma vez por versão. Se ele estiver em partida, espera ela acabar.
function avisarVersao() {
  if (!nova || nova.estado !== 'nova' || avisada === nova.versao || cfg.viNova === nova.versao || !['esperando', 'travado'].includes(estado.fase)) return; avisada = nova.versao; anotar('VERSAO', 'avisei da ' + nova.versao);
  try { if (process.platform === 'darwin' && app.dock) { app.dock.setBadge('1'); app.dock.bounce('informational'); } else if (painel && !painel.isDestroyed() && !painel.isFocused()) painel.flashFrame(true); } catch { /* só um enfeite */ }
  try { if (Notification.isSupported()) { const n = new Notification({ title: `katarina.gg ${nova.versao}`, body: 'Chegou uma versão nova. Clique para ver e atualizar.' }); n.on('click', () => { painel.show(); painel.webContents.send('aba', 'versoes'); }); n.show(); } } catch { /* o aviso dentro do app já basta */ }
}
// Instala sozinho a versão nova quando o app não está em uso. Se falhar, o aviso com o botão continua na tela.
const ABRIU = Date.now(); async function sozinho() {
  if (process.env.LOLCOACH_MANUAL || !(global.lolcoach || {}).instalar || !versoes.podeSozinho({ ligado: cfg.autoAtualizar, nova, fase: estado.fase, jogando: !!token || !!sim, aberto: Date.now() - ABRIU, foco: painel && !painel.isDestroyed() && painel.isFocused(), tentou: cfg.autoTentou })) return;
  cfg.autoTentou = nova.versao; cfg.abrirQuieto = !painel.isVisible() || !painel.isFocused(); gravar(CFG(), cfg); anotar('VERSAO', 'atualizando sozinho para a ' + nova.versao); await atualizarApp(); if (nova && nova.estado === 'erro') { delete cfg.abrirQuieto; gravar(CFG(), cfg); }
}
// De minuto em minuto, e também quando ele volta para o app ou liga o computador.
let semOlhar = '', olhando = false, olhei = 0, completa = 0; async function olharVersao() {
  avisarVersao(); if (olhando || Date.now() - olhei < 15000 || (nova && nova.estado === 'baixando')) return; olhando = true; olhei = Date.now();
  try { const v = await versoes.ultima(); if (v && versoes.num(v) > versoes.num(VERSAO) && (!nova || nova.versao !== v)) { const d = await versoes.direta(v); if (d) { nova = { ...d, titulo: '', estado: 'nova', pct: 0 }; anotar('VERSAO', 'saiu a ' + v); avisarVersao(); enviar(); } else setTimeout(olharVersao, 16000); } else if (v && nova && !nova.titulo && Date.now() - completa > 55000) { completa = Date.now(); await procurarVersao(); } else if (v) { listaV = Date.now(); } } catch (e) { if (semOlhar !== e.message) anotar('VERSAO', 'não olhei: ' + e.message); semOlhar = e.message; } finally { olhando = false; } sozinho().catch((e) => anotar('VERSAO', 'não atualizei sozinho: ' + e.message));
}
async function atualizarApp() {
  if (!nova || nova.estado === 'baixando') return; if (token && !sim) throw new Error('Termine a partida antes de atualizar.'); const inst = (global.lolcoach || {}).instalar; if (!inst) throw new Error('Este app foi aberto sem o instalador. Use o arquivo da versão nova.'); Object.assign(nova, { estado: 'baixando', pct: 0, erro: null }); enviar(); let f;
  try { let u = 0; f = await versoes.baixar(nova, (p) => { nova.pct = p; if (p >= u + 5) { u = p; enviar(); } }); if (token && !sim) throw new Error('A partida começou. Atualize quando ela terminar.'); const r = inst(f); anotar('VERSAO', r.ok ? 'instalei a ' + r.versao : r.erro); if (!r.ok) throw new Error(r.erro); } catch (e) { Object.assign(nova, { estado: 'erro', erro: e.message }); enviar(); } finally { if (f) fs.rmSync(path.dirname(f), { recursive: true, force: true }); }
}
// Gravação de teste: só quando ele liga, e só durante uma partida.
let teste = null; async function fotografar() {
  if (!cfg.gravarTeste || sim || estado.fase !== 'partida' || permissaoTela() !== 'granted') return; teste = teste || { pasta: path.join(PASTA, 'teste', new Date().toISOString().replace(/[:.]/g, '-')), n: 0, de: fs.existsSync(DIARIO) ? Math.max(0, fs.statSync(DIARIO).size - 20000) : 0, em: 0 }; if (Date.now() - teste.em < 19000 || teste.n >= 180) return; teste.em = Date.now();
  try { fs.mkdirSync(teste.pasta, { recursive: true }); const l = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1440, height: 1440 } }), d = String(screen.getPrimaryDisplay().id), s = l.find((x) => x.display_id === d) || l[0]; if (s && teste) fs.writeFileSync(path.join(teste.pasta, `${String(++teste.n).padStart(3, '0')}-${Math.round(estado.seg)}s.jpg`), s.thumbnail.toJPEG(58)); } catch (e) { anotar('ERRO', 'teste ' + e.message); }
}
function fecharTeste() {
  const t = teste; teste = null; if (!t || !t.n) return; delete cfg.gravarTeste; gravar(CFG(), cfg); try { const b = fs.readFileSync(DIARIO); fs.writeFileSync(path.join(t.pasta, 'diario.txt'), b.subarray(b.length < t.de ? 0 : t.de)); } catch { /* vai só com as fotos */ }
  const z = path.join(process.env.LOLCOACH_DADOS || app.getPath('desktop'), `katarina-teste-${path.basename(t.pasta).slice(0, 16)}.zip`); const [prog, args] = process.platform === 'darwin' ? ['/usr/bin/ditto', ['-ck', '--keepParent', t.pasta, z]] : [path.join(process.env.SystemRoot || 'C:/Windows', 'System32/tar.exe'), ['-a', '-cf', z, '-C', path.dirname(t.pasta), path.basename(t.pasta)]]; execFile(prog, args, { windowsHide: true }, (e) => { anotar('TESTE', e ? 'não juntei: ' + e.message : `${t.n} fotos em ${path.basename(z)}`); if (!e) { fs.rmSync(t.pasta, { recursive: true, force: true }); shell.showItemInFolder(z); } });
}
let onze; let estadoLogin = null; const noInicio = () => (app.isPackaged || process.env.LOLCOACH_MODULOS) && ['darwin', 'win32'].includes(process.platform) ? cfg.noInicio === true : null;
// Partida achada: o app abre na frente de tudo, mesmo minimizado ou escondido. Só uma vez por seleção, e sem ficar preso na frente: clicou em outro programa, o outro fica.
let emSelecao = 0; function paraFrente() {
  try { if (painel.isMinimized()) painel.restore(); painel.setAlwaysOnTop(true); painel.show(); painel.moveTop(); if (process.platform === 'darwin') app.focus({ steal: true }); painel.focus(); anotar('JANELAS', 'partida achada, app na frente'); } finally { setTimeout(() => { if (!painel.isDestroyed()) painel.setAlwaysOnTop(false); }, 400); }
}
const semSelecao = () => { if (estado.fase === 'selecao') throw new Error('Abro outros perfis depois da seleção de campeões.'); };
// Só aparece com uma partida de verdade rodando. Na simulação, tudo fica dentro da janela do app.
const NA_SIM = !!process.env.LOLCOACH_SIM_JANELAS;
// Alt Tab: os painéis só ficam na tela com o LoL na frente. Enquanto ele destrava e arrasta um painel, não somem.
const frente = new Frente(() => { mostrarOverlay(); mostrarCarga(rivais ? rivais.lista.length : 0); }, (a, b) => anotar(a, b));
function noJogo() { return !!sim || solto.overlay || frente.visivel(); }
// Os dois times da partida: o que o cliente mostrou no carregamento e o placar de agora.
function timesDaTela() {
  const vivos = estado.times || [], azul = (x) => x.time === 'ORDER', eu = vivos[0]; let l = sim ? [] : rivais.lista;
  if (!l.length && eu) l = vivos.map((x) => ({ campeao: x.campeao, azul: azul(x), pos: POS[x.posicao] || null, eu: x === eu, lado: x.time === eu.time ? 'meu' : 'deles', meuRival: x.time !== eu.time && !!x.posicao && x.posicao === eu.posicao, sem: sim ? 'Simulação' : 'Dados não encontrados' })).sort((a, b) => ORDEM_T.indexOf(a.pos) - ORDEM_T.indexOf(b.pos));
  return l.map((x) => { const v = vivos.find((y) => y.campeao === x.campeao && (y.time === eu.time) === (x.lado === 'meu')); return { ...x, nomeCampeao: (motor.campeao(x.campeao) || {}).nome, agora: v ? { kda: [v.kills, v.mortes, v.assist], nivel: v.nivel } : null }; });
}
const ORDEM_T = ['top', 'jungle', 'mid', 'adc', 'support', null];
function mostrarOverlay() { if (!sim && ['partida', 'carregando'].includes(estado.fase)) frente.ligar(); else frente.desligar();
  const jogo = estado.fase === 'partida', tela = jogo && (!sim || NA_SIM) && !escondido; if (!tela && solto.overlay) soltar('overlay', false); if (!jogo) escondido = false; vigiarCadeado(tela && noJogo()); for (const [w, deve] of [[overlay, cfg.overlay && tela && noJogo()], [mapa, cfg.mapa && tela && !!estado.mapa && noJogo()]]) { if (!w || w.isDestroyed()) continue; if (deve && !w.isVisible()) w.showInactive(); if (!deve && w.isVisible()) w.hide(); } atalhosSelva(!!(jogo && estado.selva)); }
// Tela de carregamento: um aviso à direita; Espaço (ou clique) abre e fecha a fileira dos times. Quando a partida começa, some e o Espaço volta a ser só do jogo.
let cargaAberta = false, cargaModo = ''; function espaco() { cargaAberta = !cargaAberta; mostrarCarga(rivais.lista.length); if (carga && !carga.isDestroyed()) carga.webContents.send('mover', cargaAberta); }
function mostrarCarga(n) {
  if (!carga || carga.isDestroyed()) return; const deve = cfg.carga !== false && !sim && !!n && estado.fase === 'carregando' && noJogo(), modo = deve ? (cargaAberta ? 'aberta' : 'aviso') : ''; if (modo === cargaModo) return; const antes = cargaModo; cargaModo = modo;
  if (!deve) { globalShortcut.unregister('Space'); carga.hide(); if (estado.fase !== 'carregando') { cargaAberta = false; carga.webContents.send('mover', false); } return; } if (!antes && !globalShortcut.register('Space', espaco)) anotar('ATALHO', 'ocupado Espaço');
  const b = screen.getPrimaryDisplay().bounds, w = cargaAberta ? Math.min(1320, b.width - 40) : 232, h = cargaAberta ? Math.min(880, b.height - 60) : 68; carga.setResizable(true); carga.setBounds({ x: Math.round(cargaAberta ? b.x + (b.width - w) / 2 : b.x + b.width - w - 12), y: Math.round(b.y + (b.height - h) / 2), width: w, height: h }); carga.setResizable(false); if (!antes) carga.showInactive();
}
let comSelva = false; function atalhosSelva(v) { if (v === comSelva) return; comSelva = v; for (let k = 0; k <= 8; k++) { const t = 'Alt+Shift+' + k; if (!v) globalShortcut.unregister(t); else globalShortcut.register(t, () => marcarCampo(k)); } }
function marcarCampo(k) { if (!coach.selva || !coach.ant) return; if (k === 0) coach.selva.desfazer(); else coach.selva.marcar(ORDEM[k - 1], coach.ant.seg); if (!sim) ciclo(); }
// Travado, o painel deixa o clique passar para o jogo; só o cadeado (no canto de cima) recebe clique.
let vigia = null, sobre = false; function vigiarCadeado(v) { if (v && !vigia) vigia = setInterval(() => { const w = overlay; if (!w || w.isDestroyed() || solto.overlay) return; const c = screen.getCursorScreenPoint(), b = w.getBounds(), t = 38 * escala(), x = b.x + b.width - c.x, y = c.y - b.y, em = w.isVisible() && x >= 0 && x <= t && y >= 0 && y <= t; if (em !== sobre) { sobre = em; w.setIgnoreMouseEvents(!em); } }, 40); else if (!v && vigia) { clearInterval(vigia); vigia = null; } }
const escala = () => escalaDe(cfg.escalaOverlay);
function soltar(n, v) { const w = overlay; if (n !== 'overlay' || !w || w.isDestroyed()) return; v = v ?? !solto.overlay; if (v === !!solto.overlay) return; arrasto('fim'); solto.overlay = v; sobre = false; w.setIgnoreMouseEvents(!v); w.webContents.send('mover', v); }
// Arrasta e redimensiona seguindo o mouse, sem dar foco ao app: o LoL continua na frente.
let puxando = null; function arrasto(tipo, alto, falta) {
  if (puxando) { clearInterval(puxando); puxando = null; overlay.setResizable(false); cfg.posOverlay = overlay.getPosition(); gravar(CFG(), cfg); enviar(); }
  if (!solto.overlay || !['mover', 'no', 'ne', 'so', 'se'].includes(tipo)) return; const de = screen.getCursorScreenPoint(), b = overlay.getBounds(); if (Array.isArray(falta) && falta.every((n) => Math.abs(n) < 400)) { de.x -= falta[0]; de.y -= falta[1]; } const ini = { x: b.x, y: b.y, escala: escala(), alto: Math.max(40, Math.min(450, Number(alto) || 260)) }; let ant = ''; overlay.setResizable(true);
  puxando = setInterval(() => { if (overlay.isDestroyed()) return clearInterval(puxando); const c = screen.getCursorScreenPoint(), k = c.x + ',' + c.y; if (k === ant) return; ant = k; const { escala: s, ...r } = arrastar(tipo, ini, c.x - de.x, c.y - de.y, screen.getDisplayNearestPoint(c).bounds); if (tipo === 'mover') { r.width = b.width; r.height = b.height; } else if (s !== cfg.escalaOverlay) { cfg.escalaOverlay = s; overlay.webContents.send('escala', s); } overlay.setBounds(r); }, 16);
}
// Encaixe automático: olha os cantos da tela só durante a partida, para saber onde o jogo desenhou o minimapa.
let achado = null, procurando = false, proxima = 0, trab = null, pedido = 0, ultimoAviso = '';
function permissaoTela() { return process.platform === 'darwin' ? systemPreferences.getMediaAccessStatus('screen') : 'granted'; }
function procurar(px, W, H, mais) { return new Promise((ok) => { if (!trab) { trab = new Worker(path.join(__dirname, 'minimapa-trabalho.js')); trab.unref(); trab.on('error', (e) => { anotar('ERRO', 'minimapa ' + e.message); trab = null; }); } const n = ++pedido, fim = (r) => { clearTimeout(tm); if (trab) trab.off('message', ouve); ok(r); }, ouve = (m) => { if (m.n === n) fim(m.r); }, tm = setTimeout(() => fim(null), 8000); trab.on('message', ouve); trab.postMessage({ n, px, W, H, ...mais }); }); }
function porMapa(x, y, l) { const b = { x: Math.round(x), y: Math.round(y), width: Math.round(l), height: Math.round(l) }, a = mapa.getBounds(); if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.width - b.width) < 3) return; mapa.setResizable(true); mapa.setBounds(b); mapa.setResizable(false); }
async function encaixar() {
  if (procurando || Date.now() < proxima) return; const perm = permissaoTela(); if (perm !== 'granted') { if (ultimoAviso !== perm) anotar('MINIMAPA', 'sem permissão de tela: ' + perm); ultimoAviso = perm; return; }
  procurando = true; try {
    const ds = screen.getAllDisplays(), g = Math.max(...ds.map((d) => Math.max(d.size.width, d.size.height))), fontes = process.env.LOLCOACH_TELA ? [{ thumbnail: require('electron').nativeImage.createFromPath(process.env.LOLCOACH_TELA), display_id: '' }] : await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: g, height: g } }); let m = null;
    for (const f of fontes) { const s = f.thumbnail.getSize(); if (!s.width) continue; const d = ds.find((x) => String(x.id) === f.display_id) || screen.getPrimaryDisplay(), r = await procurar(f.thumbnail.toBitmap(), s.width, s.height); if (r && (!m || r.nota > m.nota)) { const k = d.bounds.width / s.width; m = { nota: r.nota, tela: d.id, x: d.bounds.x + r.x * k, y: d.bounds.y + r.y * k, l: r.lado * k }; } }
    proxima = Date.now() + (m ? 12000 : 4000); const av = m ? `achado x ${Math.round(m.x)} y ${Math.round(m.y)} lado ${Math.round(m.l)}` : 'não achei'; if (av !== ultimoAviso) anotar('MINIMAPA', av + (m ? ` nota ${m.nota}` : '')); ultimoAviso = av;
    if (m) { achado = m; cfg.mapaAuto = [m.x, m.y, m.l]; gravar(CFG(), cfg); porMapa(m.x, m.y, m.l); }
  } catch (e) { proxima = Date.now() + 15000; anotar('ERRO', 'minimapa ' + (e.stack || e)); } finally { procurando = false; }
}
// Relógio dos campos: a cada 0,6 s ou mais (em computador lento, espera 4 vezes o tempo da leitura), só o pedaço do minimapa. Sumiu um ícone, olha de novo em 0,25 s e já atualiza a tela. A imagem fica na memória, é lida e descartada.
// As bolinhas da rota que estão em cima dos campos agora. Mudou o desenho, espera meio segundo: a imagem lida tem que ser a do desenho novo.
let bolasAnt = ''; function bolasDe() { const t = (estado.selva && estado.selva.trilha) || [], lado = coach.ant && coach.ant.eu && coach.ant.eu.time, b = lado ? Object.fromEntries(t.map((x, k) => [lado + '.' + x.id, x.em > 0 ? '' : k ? 'n' + x.n : `um${x.n}${t[1] ? '@' + Math.round(Math.atan2(t[1].y - x.y, t[1].x - x.x) * 180 / Math.PI) : ''}`])) : {}; return [b, Object.entries(b).join()]; }
let resumoCampos = 0, relerCampos = null, lendo = false, proximaLeitura = 0, leitorNovo = true;
async function lerCampos() {
  const [bolas, chave] = bolasDe(); if (chave !== bolasAnt) { bolasAnt = chave; proximaLeitura = Math.max(proximaLeitura, Date.now() + 500); }
  if (lendo || !achado || Date.now() < proximaLeitura || !cfg.mapa || !estado.mapa || !noJogo() || permissaoTela() !== 'granted') return; lendo = true; const t0 = Date.now(), quem = coach.campos; let ja = false;
  try {
    const ds = screen.getAllDisplays(), d = ds.find((x) => x.id === achado.tela) || screen.getPrimaryDisplay(), z = Math.min(2, Math.max(1, d.scaleFactor)), g = Math.round(Math.max(d.size.width, d.size.height) * z), a = achado;
    const fs_ = process.env.LOLCOACH_TELA ? [{ thumbnail: nativeImage.createFromBuffer(fs.readFileSync(process.env.LOLCOACH_TELA)), display_id: '' }] : await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: g, height: g } }), f = fs_.find((x) => x.display_id === String(d.id)) || fs_[0]; if (!f || f.thumbnail.isEmpty()) return; const seg = estado.seg + (Date.now() - segEm) / 1000;
    const s = f.thumbnail.getSize(), k = s.width / d.bounds.width, x = Math.max(0, Math.floor((a.x - d.bounds.x) * k)), y = Math.max(0, Math.floor((a.y - d.bounds.y) * k)), w = Math.min(s.width - x, Math.ceil(a.l * k) + 1), h = Math.min(s.height - y, Math.ceil(a.l * k) + 1), c = f.thumbnail.crop({ x, y, width: w, height: h }), q = c.getSize();
    const r = await procurar(c.toBitmap(), q.width, q.height, { l: { x: (a.x - d.bounds.x) * k - x, y: (a.y - d.bounds.y) * k - y, lado: a.l * k }, zerar: leitorNovo, bolas, relogios: ((estado.mapa && estado.mapa.campos) || []).map((c) => c.id) }); leitorNovo = false; if (r && bolasDe()[1] === chave && coach.campos === quem) { ja = quem.ler(r, sim ? estado.seg : seg); if (!sim && Date.now() - resumoCampos > 30000) { resumoCampos = Date.now(); const lado = coach.ant.eu.time; anotar('CAMPOS', `${Math.round(seg)}s ` + Object.entries(r).filter(([id, v]) => v && (id.startsWith(lado) || id.startsWith('rio'))).map(([id, v]) => `${id.split('.')[1]} ${v}${quem.c[id].visto ? '' : '?'}`).join(', ')); } if (quem.novos.length && !sim) ciclo(); }
  } catch (e) { proximaLeitura = Date.now() + 15000; anotar('ERRO', 'campos ' + (e.stack || e)); } finally { lendo = false; proximaLeitura = Math.max(proximaLeitura, Date.now() + (ja ? 250 : Math.max(600, (Date.now() - t0) * 4))); }
}
let segEm = 0;
// O Mac prende a permissão à assinatura exata do app. Ao trocar o LOL Coach pelo katarina.gg, a chave fica ligada nos Ajustes, mas vale só para o app antigo.
// Aqui o app apaga a própria permissão velha (só a dele, só a de tela) e pede de novo. Só roda quando a pessoa clica.
async function refazerTela() { if (process.platform !== 'darwin' || !app.isPackaged) return pedirTela(); await new Promise((ok) => execFile('/usr/bin/tccutil', ['reset', 'ScreenCapture', 'app.lolcoach.desktop'], { timeout: 8000 }, (e) => { anotar('MINIMAPA', e ? 'não refiz a permissão: ' + e.message.split('\n')[0] : 'permissão refeita'); ok(); })); await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 64, height: 64 } }).catch(() => {}); await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture'); enviar(); }
async function pedirTela() { if (process.platform !== 'darwin') return; if (permissaoTela() === 'not-determined') await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 64, height: 64 } }).catch(() => {}); if (permissaoTela() !== 'granted') await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture'); enviar(); }

let bandeja = null; function criarBandeja() { try { bandeja = new Tray(nativeImage.createFromPath(path.join(__dirname, '../ui/icone.png')).resize({ width: 32, height: 32, quality: 'best' })); bandeja.setToolTip(NOME); bandeja.setContextMenu(Menu.buildFromTemplate([{ label: 'Abrir o ' + NOME, click: () => painel.show() }, { type: 'separator' }, { label: 'Sair', click: () => app.quit() }])); bandeja.on('click', () => painel.show()); } catch (e) { bandeja = null; anotar('ERRO', 'bandeja ' + e.message); } }
function avisarBandeja() { if (!bandeja) { if (process.platform === 'win32') app.quit(); return; } if (cfg.viuBandeja) return; cfg.viuBandeja = true; gravar(CFG(), cfg); bandeja.displayBalloon({ title: 'O coach continua aberto', content: 'Ele fica aqui, perto do relógio. Clique com o botão direito para sair.', iconType: 'info' }); }
function criarJanelas() {
  const web = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' };
  painel = new BrowserWindow({ width: 1340, height: 860, minWidth: 980, minHeight: 660, title: NOME, backgroundColor: '#0E1118', ...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 16, y: 15 } } : { titleBarStyle: 'hidden', titleBarOverlay: { color: '#13161E', symbolColor: '#D5D9E3', height: 47 }, icon: path.join(__dirname, '../ui/icone.png') }), show: false, webPreferences: web });
  painel.loadFile(path.join(__dirname, '../ui/painel.html')); const quieto = cfg.abrirQuieto; if (quieto) { delete cfg.abrirQuieto; gravar(CFG(), cfg); } painel.once('ready-to-show', () => { if (quieto) painel.showInactive(); else painel.show();
    // A tela abriu, então esta versão funciona. Sem isso, desligar o computador logo depois de abrir o app contava como falha, e ele voltava para uma versão antiga.
    fs.rm(path.join(dir(), 'atualizacoes', 'tentando.json'), { force: true }, () => {}); });
  if (app.dock) try { app.dock.setIcon(path.join(__dirname, '../ui/icone.png')); } catch (e) { anotar('ERRO', 'ícone: ' + e.message); }
  // Fechar só esconde: a voz continua durante a partida. No Mac, Cmd+Q encerra; no Windows, o ícone perto do relógio abre de novo ou encerra.
  painel.on('close', (e) => { if (['darwin', 'win32'].includes(process.platform) && !saindo) { e.preventDefault(); painel.hide(); avisarBandeja(); } }); if (process.platform === 'win32') criarBandeja();
  const a = screen.getPrimaryDisplay().workArea, p = cfg.posOverlay && screen.getAllDisplays().some((d) => cfg.posOverlay[0] >= d.bounds.x - 50 && cfg.posOverlay[0] < d.bounds.x + d.bounds.width - 60 && cfg.posOverlay[1] >= d.bounds.y && cfg.posOverlay[1] < d.bounds.y + d.bounds.height - 60) ? cfg.posOverlay : [a.x + a.width - 372, a.y + 150];
  overlay = new BrowserWindow({ width: Math.round(LARG * escala()), height: Math.round(ALT * escala()), x: p[0], y: p[1], transparent: true, frame: false, hasShadow: false, resizable: false, focusable: false, skipTaskbar: true, show: false, fullscreenable: false, ...(process.platform === 'darwin' ? { type: 'panel' } : {}), webPreferences: web });
  overlay.setAlwaysOnTop(true, 'screen-saver'); overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); overlay.setIgnoreMouseEvents(true);
  overlay.loadFile(path.join(__dirname, '../ui/overlay.html'));
  // Janela transparente que fica em cima do minimapa do jogo.
  const tela = screen.getPrimaryDisplay().bounds, n0 = tela.height * .239, pm = (cfg.mapaAuto || [tela.x + tela.width - n0 - tela.height * .009, tela.y + tela.height - n0 - tela.height * .009, n0]).map(Math.round), n = pm[2];
  mapa = new BrowserWindow({ width: n, height: n, x: pm[0], y: pm[1], transparent: true, frame: false, hasShadow: false, resizable: false, focusable: false, skipTaskbar: true, show: false, fullscreenable: false, enableLargerThanScreen: true, ...(process.platform === 'darwin' ? { type: 'panel' } : {}), webPreferences: web });
  mapa.setAlwaysOnTop(true, 'screen-saver'); mapa.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); mapa.setIgnoreMouseEvents(true); mapa.loadFile(path.join(__dirname, '../ui/mapa.html'));
  carga = new BrowserWindow({ width: 232, height: 68, transparent: true, frame: false, hasShadow: false, resizable: false, focusable: false, skipTaskbar: true, show: false, fullscreenable: false, ...(process.platform === 'darwin' ? { type: 'panel' } : {}), webPreferences: web });
  carga.setAlwaysOnTop(true, 'screen-saver'); carga.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); carga.loadFile(path.join(__dirname, '../ui/carga.html'));
  for (const w of [painel, overlay, mapa, carga]) { w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('console-message', (e) => { if (e.level === 'error') anotar('TELA', e.message); }); w.webContents.on('render-process-gone', (_e, d) => anotar('ERRO', d)); w.webContents.on('will-navigate', (e) => e.preventDefault()); w.webContents.on('did-finish-load', () => { if (w === painel) enviarPerfil(true); enviar(); }); }
}
function moverTudo() { if (solto.overlay || overlay.isVisible()) soltar('overlay', !solto.overlay); }

// Enquanto o jogo carrega, anota o relógio no diário (sem nomes) a cada mudança ou 20 leituras.
const comeco = new Comeco(); let lidas = 0, relogioAnt = null;
function jaComecou(p) { const antes = comeco.foi, foi = comeco.passo(p.seg, p.eventos); if (!foi && (relogioAnt !== p.seg || ++lidas % 20 === 0)) anotar('CARREGANDO', { relogio: +p.seg.toFixed(3), eventos: p.eventos.length }); if (foi && !antes) anotar('COMECOU', { relogio: +p.seg.toFixed(1) }); relogioAnt = p.seg; return foi; }
function encerrar() {
  comeco.zerar();
  const p = coach.ant; if (p && p.seg - (coach.inicio || 0) >= 180) {
    const e = p.eventos.find((x) => x.EventName === 'GameEnd'), min = p.seg / 60;
    hist.unshift({ quando: Date.now(), demo: !!sim, campeao: p.eu.campeao, nome: (motor.campeao(p.eu.campeao) || {}).nome, rota: coach.rec && coach.rec.rota, seg: Math.round(p.seg), kda: [p.eu.kills, p.eu.mortes, p.eu.assist], cs: p.eu.cs, csMin: +(p.eu.cs / min).toFixed(1), visao: p.eu.visao, resultado: e ? (e.Result === 'Win' ? 'Vitória' : 'Derrota') : null, itens: p.eu.itens.filter((i) => { const x = motor.item(i); return x && (x.final || x.bota); }), plano: coach.historicoItens, inimigos: p.inimigos.map((x) => x.campeao), comp: coach.comp });
    hist = hist.slice(0, 200); gravar(HIST(), hist);
  }
  if (!sim) { minhas.velho(); fecharTeste(); if (cfg.chaveOnze) onze.uso(); } coach.zerar(); leitorNovo = true; coach.rotaFixa = null; token = null;
}
async function ciclo() {
  if (ocupado) return; ocupado = true;
  try {
    await lol.passo(); if (lol.travado) { if (token) encerrar(); if (sim) sim = null; minhas.sair(); if (estado.fase !== 'travado') { runas.passo(null).catch(() => {}); preparo.passo(null).catch(() => {}); anotar('PATCH', `LoL ${lol.lol}, app ${lol.meu}: parado até atualizar`); } estado = { fase: 'travado', cliente: true, lol: lol.lol, meu: lol.meu }; enviar(); return; }
    let dados = null; if (sim) { sim.avancar(sim.passo); dados = sim.dados(); if (sim.seg >= sim.fim) { encerrar(); sim = null; estado = { fase: 'esperando' }; enviar(); return; } } else dados = await pegar(API_JOGO).catch(() => null);
    const p = resumir(dados);
    if (p && (p.carregando || (!sim && !jaComecou(p)))) { if (!sim) { await rivais.passo(); if (minhas.alvo) minhas.passo(); } estado = { fase: 'carregando' }; falhas = 0; enviar(); return; }
    if (p) {
      if (!sim) { await rivais.naPartida(); if (minhas.alvo) minhas.passo(); } falhas = 0; const t = p.eu.nome + p.eu.campeao; if (token && (token !== t || (coach.ant && p.seg < coach.ant.seg - 5))) encerrar();
      if (!token) { token = t; if (!sim && cfg.chaveOnze && cfg.onze && cfg.onze.ligado) onze.preparar(coach.fixas(), cfg.onze.voz, cfg.velocidade); const u = runas.ultimo; if (!sim && u && u.campeao === p.eu.campeao) coach.rotaFixa = u.estilo; if (!sim) await builds.atualizar(p.eu.campeao, p.eu.posicao).then((ok) => ok && gravar(path.join(dir(), 'builds.json'), builds.base)).catch(() => {}); }
      // Números do confronto direto: chegam em segundo plano e entram na conta assim que ficam prontos.
      const ua = runas.ultimoAlvo; p.eu.rival = ua && ua.campeao === p.eu.campeao ? ua.alvo : null; const rv = (p.eu.posicao && p.inimigos.find((x) => x.posicao === p.eu.posicao)) || null, alvoR = rv ? (motor.campeao(rv.campeao) || {}).id : p.eu.rival;
      if (!sim && alvoR && !builds.deRival(p.eu.campeao, p.eu.posicao, alvoR) && Date.now() > (rivalEspera || 0)) { rivalEspera = Date.now() + 30000; builds.rival(p.eu.campeao, p.eu.posicao, alvoR, (i) => motor.item(i)).catch((e) => anotar('BUILD', 'sem dados do confronto: ' + e.message)); }
      if (!sim || NA_SIM) { encaixar(); lerCampos(); if (!relerCampos) relerCampos = setInterval(() => { if (estado.fase === 'partida') lerCampos(); else { clearInterval(relerCampos); relerCampos = null; } }, 120); } const r = coach.passo(p); segEm = Date.now(); for (const c of coach.campos.vistos || []) anotar('CAMPO', `${Math.round(p.seg)}s ${c.id} ${c.vivo ? 'voltou' : 'feito'} no minimapa`); if (sim) sim.comprar(r.rec);
      estado = { fase: 'partida', times: [p.eu, ...p.aliados, ...p.inimigos], seg: p.seg, modo: p.modo, eu: { ...p.eu, nome: undefined, apelidos: undefined }, rec: r.rec, selva: r.selva, mapa: r.mapa, comp: r.comp, hab: r.hab, objetivos: r.objetivos, ultima: r.falas[0] || estado.ultima, classico: ['CLASSIC', 'PRACTICETOOL'].includes(p.modo) }; for (const x of (coach.eventos_ || []).splice(0)) anotar('EVENTO', x); fotografar(); r.falas.forEach((f) => { falar(f); anotar('FALA', `${Math.round(p.seg)}s [${f.tipo}] ${f.texto}`); }); if (r.selva && r.selva.novo) anotar('CAMPO', `${Math.round(p.seg)}s ${r.selva.novo} rota ${r.selva.rota}`);
      if (Math.abs(p.seg - ultimoRetrato) >= 10) { ultimoRetrato = p.seg; const j = (x) => ({ c: x.campeao, pos: x.posicao, n: x.nivel, i: x.itens, kda: [x.kills, x.mortes, x.assist], cs: x.cs }); anotar('PARTIDA', { seg: Math.round(p.seg), modo: p.modo, mapa: p.mapa, eu: { ...j(p.eu), ouro: p.eu.ouro, stats: p.eu.stats }, aliados: p.aliados.map(j), inimigos: p.inimigos.map(j), eventos: p.eventos.length, item: r.rec && r.rec.proximo && r.rec.proximo.nome, rota: r.rec && r.rec.rota }); } enviar(); return;
    }
    if (token && ++falhas < 12) return; // queda curta da API não encerra a partida
    if (token) encerrar();
    if (await rivais.passo()) { runas.passo(null).catch(() => {}); estado = { fase: 'carregando' }; enviar(); return; }
    const s = await selecao.ler(); runas.passo(s.selecao || null).then(() => preparo.passo(s.selecao || null, runas.t)).catch((e) => anotar('ERRO', 'runas ' + (e.stack || e))); if (s.cliente && !s.selecao) minhas.passo(); else if (!s.cliente) minhas.sair(); if (s.selecao) { frescor(s.selecao); if (Date.now() - emSelecao > 8000 && cfg.focar !== false) paraFrente(); emSelecao = Date.now(); const f = cfg.favoritos; estado = { fase: 'selecao', sel: s.selecao, dicas: runas.t.pos || s.selecao.posicao ? meta.sugerir(s.selecao, runas.t.pos || POS[s.selecao.posicao.toUpperCase()], runas.t.alvo || alvoDe(s.selecao)) : null, analise: motor.selecao(s.selecao.aliados, s.selecao.inimigos, f) }; falarSelecao(s.selecao); const k = s.selecao; if (k.meu) { const m = motor.escolherRota({ campeao: k.meu, posicao: k.posicao }, k.aliados.map((campeao) => ({ campeao, nivel: 11 })), k.inimigos.map((campeao) => ({ campeao, nivel: 11 }))); const q = runas.t.campeao === k.meu && runas.t.estilo, x = (q && m.rotas.find((y) => y.nome === q)) || m.escolhida, core = (q && runas.t.core && runas.t.core.ids) || x.core; estado.meuPlano = { mag: (motor.retrato({ campeao: k.meu, nivel: 11, posicao: k.posicao }) || {}).mag ?? .5, loja: vitrine(motor, k.meu, (runas.t.pos && builds.de(k.meu, runas.t.pos)) || null, q || x.nome, q && runas.t.core, usadosDe(k.meu, runas.t.pos, q || x.nome)), meus: minhas.comCampeao(k.meu), maestria: maestriaDe(k.meuId), feiticos: ((runas.t.pos && builds.de(k.meu, runas.t.pos)) || {}).feiticos || null, nome: motor.campeao(k.meu).nome, id: motor.campeao(k.meu).id, rota: x.nome, motivos: x === m.escolhida ? m.motivos : [], itens: core.filter((id) => motor.item(id)).map((id) => ({ id, nome: motor.item(id).nome })), runas: m.escolhida.build && m.escolhida.build.runas }; } }
    else { draft.zerar(); estado = { fase: 'esperando', cliente: s.cliente }; }
    enviar();
  } catch (e) { console.error('ciclo:', e); anotar('ERRO', 'ciclo ' + (e.stack || e)); } finally { ocupado = false; }
}
// Na seleção: os números do patch do campeão escolhido e a maestria da própria conta, uma vez para cada campeão.
const usadosDe = (id, pos, e) => { const p = pos && builds.padrao(id, pos), i = p && (p.itens[e] || p.itens.G || Object.values(p.itens)[0]); return i ? Object.entries(i).sort((a, b) => b[1].t - a[1].t).map(([k]) => +k) : []; };
let fresco = '', maestrias = null, pedindoM = 0;
function frescor(s) {
  const p = runas.t.campeao === s.meu && runas.t.pos, k = s.meu && p ? s.meu + p : ''; if (k && k !== fresco) { fresco = k; builds.atualizar(s.meu, { top: 'TOP', jungle: 'JUNGLE', mid: 'MIDDLE', adc: 'BOTTOM', support: 'UTILITY' }[p]).catch((e) => anotar('BUILD', 'seleção: ' + e.message)); }
  if (estado.fase !== 'selecao') maestrias = null; const a = acesso(process.env.LOLCOACH_LOCKFILE); if (!maestrias && a && Date.now() > pedindoM) { pedindoM = Date.now() + 15000; pegar(a.base + '/lol-summoner/v1/current-summoner', { auth: a.auth }).then((u) => pegar(`${a.base}/lol-champion-mastery/v1/${u.puuid}/champion-mastery`, { auth: a.auth })).then((l) => { maestrias = Array.isArray(l) ? l : null; }).catch(() => {}); }
}
function maestriaDe(id) { const m = (maestrias || []).find((x) => x.championId === id); return m ? { nivel: m.championLevel, pontos: m.championPoints } : null; }
// Voz na seleção de campeões. O duelo vem dos números do patch: só fala quando a base tem os dois.
function falarSelecao(s) {
  s = { ...s, aliados: s.aliadosCertos, inimigos: s.inimigosCertos }; const pos = runas.t.pos || POS[String(s.posicao || '').toUpperCase()] || null, rivais = pos ? provaveis(s.inimigos, pos, runas.dados.rotas) : [], r = rivais[0], tem = (a, b) => meta.dificeis(a, pos).some((x) => x.id === b), duelo = r && s.meu ? (tem(s.meu, r.id) ? 'ruim' : tem(r.id, s.meu) ? 'bom' : null) : null;
  const l = draft.passo(s, { dicas: estado.dicas, rivais, analise: estado.analise, duelo }); if (cfg.modulos.selecao !== false) for (const f of l) { falar(f); anotar('FALA', `seleção ${f.texto}`); }
}
async function perguntar(texto) {
  const k = chave(); let r = perguntas.local(texto, estado.rec, estado.objetivos, motor, estado.selva);
  if (!r) r = k ? await perguntas.ia(texto, estado.rec, k, cfg.tom) : cfg.chave ? 'Não consegui abrir a sua chave da Groq. Guarde de novo em Ajustes.' : 'Essa eu só respondo com a IA ligada. Coloca a chave da Groq em Ajustes.'; const f = { texto: r, tipo: 'resposta', mod: 'resposta', seg: Math.round(estado.seg || 0), pergunta: texto }; estado.ultima = f; falar(f); enviar(); return r;
}
const alvoDe = (s) => { const pos = POS[String(s.posicao || '').toUpperCase()]; return pos && s.inimigos.length ? (provaveis(s.inimigos, pos, runas.dados.rotas).filter((x) => x.p >= .5)[0] || {}).id : null; };
const ACOES = {
  estado: () => { enviarPerfil(true); enviar(); }, modulos: () => MODULOS,
  campeoes: () => Object.values(motor.cat.campeoes).map((c) => ({ id: c.id, nome: c.nome })).sort((a, b) => a.nome.localeCompare(b.nome)),
  itens: () => Object.fromEntries(Object.values(motor.cat.itens).map((i) => [i.id, i.nome])),
  ajustar: (d) => { for (const [k, v] of Object.entries(d || {})) { if (k === 'modulos') Object.assign(cfg.modulos, v); else if (['tom', 'voz', 'velocidade', 'volume', 'overlay', 'mapa', 'favoritos', 'mudo', 'runasAuto', 'carga', 'feiticosAuto', 'itensAuto', 'verComparar', 'verHabilidade', 'focar', 'animar', 'autoAtualizar', 'analiseVoz', 'onze', 'semTela'].includes(k)) cfg[k] = v; } gravar(CFG(), cfg); enviar(); },
  chave: (v) => guardar('chave', v),
  chaveOnze: async (v) => { if (!v) { delete cfg.onze; onze.erro = null; onze.info = null; return guardar('chaveOnze', null); } const l = await onze.vozes(String(v).trim()); onze.parado = 0; onze.erro = null; guardar('chaveOnze', v); if (l[0]) cfg.onze = { ligado: true, voz: l[0].id, nome: l[0].nome }; gravar(CFG(), cfg); await onze.uso(); enviar(); },
  vozesOnze: async () => { onze.uso().then(() => enviar()); return onze.vozes(); },
  gravarTeste: async () => { if (!cfg.gravarTeste && permissaoTela() !== 'granted') { await pedirTela(); throw new Error('Libere a Gravação de Tela para o app nos Ajustes do Mac, reabra o app e tente de novo.'); } if (cfg.gravarTeste) delete cfg.gravarTeste; else cfg.gravarTeste = true; gravar(CFG(), cfg); enviar(); },
  verificar: () => procurarVersao(), atualizarApp: () => atualizarApp(), depois: () => { if (nova) cfg.viNova = nova.versao; gravar(CFG(), cfg); enviar(); },
  versoes: async () => { if (!ultimaV) await procurarVersao().catch(() => {}); const emb = require('../dados/novidades.json'), l = ultimaV || []; return l.length ? l.map((x) => ({ ...(emb.find((y) => y.versao === x.versao) || {}), ...x, ...(x.itens.length ? {} : { itens: (emb.find((y) => y.versao === x.versao) || {}).itens || [], titulo: x.titulo || (emb.find((y) => y.versao === x.versao) || {}).titulo || '' }) })) : emb; },
  demo: (tipo) => { if (lol.travado || (token && !sim)) return false; if (sim) { encerrar(); sim = null; estado = { fase: 'esperando' }; enviar(); return false; } sim = new Simulador(motor, tipo === 'selva'); sim.passo = tipo === 'selva' ? 3 : Number(process.env.LOLCOACH_PASSO) || 7; ciclo(); return true; },
  rota: (n) => { coach.rotaFixa = n; coach.itemDito = null; ciclo(); }, cadeado: (n) => soltar(n), arrasto: (d) => arrasto(d && d.tipo, d && d.alto, d && d.falta), tamanhoPadrao: () => { arrasto('fim'); delete cfg.escalaOverlay; delete cfg.posOverlay; gravar(CFG(), cfg); const a = screen.getPrimaryDisplay().workArea; overlay.setResizable(true); overlay.setBounds({ x: a.x + a.width - 372, y: a.y + 150, width: LARG, height: ALT }); overlay.setResizable(false); overlay.webContents.send('escala', 1); enviar(); }, permitirTela: () => pedirTela(), refazerTela: () => refazerTela(), reabrir: () => { app.relaunch(); app.quit(); }, perguntar: (t) => perguntar(String(t).slice(0, 300)),
  audio: async (som) => { const t = await voz.ouvir(som); if (t) await perguntar(t); else falar({ texto: 'Não entendi. Pergunta de novo?', tipo: 'resposta' }); return t; },
  verConta: (p) => { semSelecao(); return minhas.ver(typeof p === 'string' ? p : null); }, procurar: ({ nome, tag }) => { semSelecao(); return minhas.procurar(String(nome).slice(0, 40), String(tag).slice(0, 10)); }, maisPartidas: (n) => minhas.mais(Number(n) || 20),
  esquecerConta: (p) => { cfg.contas = (cfg.contas || []).filter((c) => c.puuid !== p); minhas.pdl.esquecer(p); minhas.cofre.apagar(p); if (minhas.ultima === p) { minhas.ultima = minhas.dono; vPerfil++; } if (minhas.alvo === p) minhas.ver(null); gravar(CFG(), cfg); enviar(); },
  elo: async (e) => { await meta.escolher(String(e)); cfg.elo = meta.elo; gravar(CFG(), cfg); enviar(); },
  lab: ({ rota, min }) => { const d = minhas.dados; return d && d.lista && d.lista.length ? analisar({ partidas: d.lista, rota, min: [1, 3, 5, 10].includes(+min) ? +min : 3, lista: meta.atual.lista, campeoes: motor.cat.campeoes, dificeis: (id, pos) => meta.dificeis(id, pos) }) : null; },
  campeao: ({ id, pos }) => { const c = motor.campeao(id), b = c && builds.de(c.id, pos); if (!b) return null; const l = Object.keys((builds.base.builds[c.id] || {}).rotas || {}), item = (i) => ({ id: i, nome: (motor.item(i) || {}).nome || '' }), g = (x) => x && { itens: x.ids.map(item), vit: x.vit, jogos: x.jogos, taxa: x.taxa }; return { id: c.id, nome: c.nome, pos: b.pos, outras: l, inicio: g(b.inicio), core: g(b.core), bota: g(b.bota), quarto: (b.quarto || []).map(g), quinto: (b.quinto || []).map(g), sexto: (b.sexto || []).map(g), ordem: b.ordem, feiticos: b.feiticos, dificeis: (b.dificeis || []).map(([n, v]) => ({ id: meta.achar(n), vit: v })).filter((x) => x.id), paginas: runas.paginasDe(c.id, b.pos) }; },
  noInicio: (v) => { cfg.noInicio = !!v; app.setLoginItemSettings({ openAtLogin: !!v }); gravar(CFG(), cfg); enviar(); },
  relatar: (t) => shell.openExternal('https://github.com/victormatheuspereira/lol-coach/issues/new?' + new URLSearchParams({ title: String(t).split('\n')[0].slice(0, 80), body: `${String(t).slice(0, 3000)}\n\n---\n${NOME} ${VERSAO}, patch ${motor.cat.versao}, macOS ${process.getSystemVersion()} (${process.arch})` })),
  deNovoOnze: () => { onze.parado = 0; onze.erro = null; },
  portalOnze: () => shell.openExternal('https://elevenlabs.io/app/developers/api-keys'),
  portalDiscord: () => shell.openExternal('https://discord.com/developers/applications'),
  portalFirebase: () => shell.openExternal('https://console.firebase.google.com/'),
  chaveLogin: (k) => { k = String(k || '').replace(/[\s"',]/g, ''); if (!chaveBoa(k)) throw new Error('A Chave de API da Web começa com AIza e tem 39 letras e números. Copie de novo.'); cfg.chaveLogin = k; gravar(CFG(), cfg); enviar(); },
  conta: async ({ acao, email, senha, senha2 }) => { const f = { criar: () => conta.criar(email, senha, senha2), entrar: () => conta.entrar(email, senha), conferir: () => conta.conferirEmail(), reenviar: () => conta.reenviar(), esqueci: () => conta.esqueci(email), apagar: () => conta.apagar(), sair: () => conta.sair() }[acao]; if (!f) throw new Error('Não entendi o pedido.'); try { return await f(); } finally { enviar(); } },
  discord: async (id) => { const n = String(LOGIN.discord || id || cfg.discordId || '').trim(); estadoLogin = 'esperando'; enviar(); try { const d = await discord.entrar(n, (u) => (process.env.LOLCOACH_DISCORD ? fetch(u) : shell.openExternal(u))); cfg.discordId = n; cfg.discord = d; gravar(CFG(), cfg); painel.show(); } finally { estadoLogin = null; enviar(); } },
  sairDiscord: () => { delete cfg.discord; gravar(CFG(), cfg); enviar(); },
  viNovidades: () => { cfg.vistaVersao = VERSAO; gravar(CFG(), cfg); enviar(); },
  diario: () => { anotar('ABRIU', 'pasta'); return shell.openPath(PASTA); },
  partida: (id) => minhas.partida(id), analises: () => minhas.analises((id) => motor.campeao(id), ler(ANALISES(), {}), (d) => gravar(ANALISES(), d)), atualizarPerfil: () => minhas.atualizar(), runasCat: () => ({ estilos: runas.dados.estilos, frag: FRAG }), runas: (d) => runas.agir(d || {}), confirmar: async (id) => { await selecao.confirmar(id); anotar('SELECAO', 'campeão confirmado pelo botão'); },
  espaco: () => { if (cargaModo) espaco(); },
  vozes: () => VOZES, baixarVoz: (q) => { if (q === 'fala' || q === 'ouvido') voz.baixar(q); }, sintetizar: async ({ texto, voz: v, tipo }) => (/^11:/.test(v || '') ? { mp3: await onze.falar(texto, v.slice(3), tipo, cfg.velocidade) } : voz.falar(texto, v || cfg.voz, cfg.velocidade, tipo)), campo: (n) => marcarCampo(Number(n)),
  microfone: () => (process.platform === 'darwin' ? systemPreferences.askForMediaAccess('microphone') : true),
  limparHistorico: () => { hist = []; gravar(HIST(), hist); enviar(); },
};
async function atualizarItens() { // correção dentro do mesmo patch: baixa itens e nomes direto da Riot
  try {
    const D = 'https://ddragon.leagueoflegends.com'; const j = (u) => fetch(u, { signal: AbortSignal.timeout(15000) }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
    const v = (await j(D + '/api/versions.json'))[0]; if (v === motor.cat.versao || patchDe(v) !== lol.meu) return; /* patch novo pede versão nova do app */ const [en, pt] = await Promise.all(['en_US', 'pt_BR'].map((l) => j(`${D}/cdn/${v}/data/${l}/item.json`)));
    const g = Object.fromEntries(Object.values(motor.cat.itens).map((i) => [i.id, i.grupos])), itens = lerItens(en.data, pt.data, g); if (Object.values(itens).filter((i) => i.final).length < 70) return;
    const rn = lerRunas(await j(`${D}/cdn/${v}/data/pt_BR/runesReforged.json`)), rotas = await builds.rotas(motor.cat.campeoes); if (rn.length >= 5 && Object.keys(rotas).length > 120) { Object.assign(runas.dados, { versao: v, estilos: rn, rotas }); runas.pag.estilos = rn; gravar(path.join(dir(), 'runas.json'), runas.dados); }
    motor.cat.itens = itens; motor.cat.versao = v; gravar(path.join(dir(), 'itens.json'), { versao: v, itens }); enviar();
  } catch { /* sem internet: segue com a base embutida */ }
}
app.whenReady().then(() => {
  if (process.platform === 'linux') safeStorage.setUsePlainTextEncryption(true); // só nos testes: o app sai para Mac e Windows, que têm cofre próprio
  const cat = require('../dados/catalogo.json'), novo = ler(path.join(dir(), 'itens.json'), null); const num = (v) => v.split('.').reduce((a, x) => a * 1000 + Number(x), 0); lol = new Patch({ meu: cat.versao, acesso: () => acesso(process.env.LOLCOACH_LOCKFILE) }); if (novo && patchDe(novo.versao) === lol.meu && num(novo.versao) > num(cat.versao)) Object.assign(cat, novo);
  const bEmb = require('../dados/builds.json'), bLoc = ler(path.join(dir(), 'builds.json'), null); builds = new Builds(bLoc && bLoc.v === bEmb.v && bLoc.data >= bEmb.data ? bLoc : bEmb); motor = new Motor(cat, builds);
  cfg = { tom: 'serio', voz: 'dora', mapa: true, velocidade: 1.05, volume: 1, overlay: true, favoritos: [], mudo: false, runasAuto: true, ...ler(CFG(), {}) }; cfg.modulos = { ...Object.fromEntries(Object.keys(MODULOS).map((k) => [k, true])), ...cfg.modulos }; hist = ler(HIST(), []);
  // 0.1.2: as posições antigas foram marcadas fora do jogo e o painel pode ter sido desligado só para sumir da tela.
  if (cfg.v !== 2) { delete cfg.posMapa; delete cfg.tamMapa; cfg.overlay = true; cfg.mapa = true; cfg.v = 2; gravar(CFG(), cfg); } delete cfg.mapaMao; // o relógio agora é sempre automático
  if (!VOZES[cfg.voz]) cfg.voz = ANTIGAS[cfg.voz] || 'dora'; voz = new Voz(process.env.LOLCOACH_VOZ || pastaDaVoz(path.join(dir(), 'vozes'), process.platform, process.env.ProgramData), () => enviar()); if (!process.env.LOLCOACH_SEM_BAIXAR) voz.baixar('fala');
  draft = new Draft((id) => (motor.campeao(id) || {}).nome || id); coach = new Coach(motor, cfg); selecao = new Selecao(process.env.LOLCOACH_LOCKFILE); const rEmb = require('../dados/runas.json'), rLoc = ler(path.join(dir(), 'runas.json'), null);
  runas = new Runas({ motor, builds, cfg, dados: rLoc && patchDe(rLoc.versao) === lol.meu && num(rLoc.versao) > num(rEmb.versao) ? rLoc : rEmb, salvar: () => gravar(CFG(), cfg), mudou: () => enviar(), anotar, falar, acesso: () => acesso(process.env.LOLCOACH_LOCKFILE) });
  rivais = new Rivais({ acesso: () => acesso(process.env.LOLCOACH_LOCKFILE), builds, rotas: () => runas.dados.rotas, nomeDe: (a, o) => selecao.nomes(a, o), mudou: () => enviar(), anotar });
  const ac = () => acesso(process.env.LOLCOACH_LOCKFILE), fEmb = require('../dados/forca.json'), fLoc = ler(path.join(dir(), 'forca.json'), null);
  meta = new Meta({ builds, motor, dados: fLoc && fLoc.data > fEmb.data ? fLoc : fEmb, salvar: (d) => gravar(path.join(dir(), 'forca.json'), d), mudou: () => enviar(), anotar, elos: eloGuardado(), salvarElos: (d) => gravar(path.join(dir(), 'elos.json'), d), elo: cfg.elo }); preparo = new Preparo({ motor, builds, cfg, acesso: ac, mudou: () => enviar(), anotar });
  minhas = new Minhas({ acesso: ac, nomeDe: (a, o) => selecao.nomes(a, o), mudou: () => { vPerfil++; enviar(); }, anotar, pdl: new Pdl(ler(PDL(), {}), (d) => gravar(PDL(), d)), cofre: cofre(), pico: (a, o, c) => rivais.pico(a, o, c), conta: (c) => { const l = cfg.contas || [], k = l.findIndex((x) => x.puuid === c.puuid); if (k >= 0 && JSON.stringify(l[k]) === JSON.stringify(c)) return; cfg.contas = k >= 0 ? l.map((x, i) => (i === k ? c : x)) : [...l, c].slice(-12); gravar(CFG(), cfg); } }); coach.normal = (pos) => (sim ? null : minhas.normal(POS[pos])); setTimeout(() => meta.atualizar(), 4000); setInterval(() => meta.atualizar(), 12 * 3600000).unref();
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'media' && wc === painel.webContents));
  ipcMain.handle('acao', async (e, a, d) => { if (!Object.hasOwn(ACOES, a)) throw new Error('ação desconhecida'); return ACOES[a](d); });
  anotar('INICIO', { versao: VERSAO, sistema: process.getSystemVersion(), arch: process.arch, telas: screen.getAllDisplays().map((d) => [d.bounds, d.scaleFactor]) });
  onze = new Onze({ pasta: path.join(dir(), 'falas11'), chave: () => segredo('chaveOnze'), anotar }); criarJanelas(); atualizarItens(); if (!process.env.LOLCOACH_SEM_VERSAO) { setTimeout(() => procurarVersao().catch(() => {}).then(() => sozinho()).catch((e) => anotar('VERSAO', 'não atualizei sozinho: ' + e.message)), 5000); /* logo depois de ligar o computador a internet pode demorar */ for (const t of [20000, 40000]) setTimeout(olharVersao, t).unref(); setInterval(olharVersao, Number(process.env.LOLCOACH_OLHAR) || 60000); require('electron').powerSaveBlocker.start('prevent-app-suspension'); /* sem isso, o Mac atrasa a procura quando a janela está escondida */ app.on('browser-window-focus', () => { try { if (app.dock) app.dock.setBadge(''); } catch { /* só um enfeite */ } olharVersao(); }); require('electron').powerMonitor.on('resume', () => setTimeout(olharVersao, 5000)); } setInterval(ciclo, 1000);
  for (const [t, f] of [['Alt+Shift+O', () => { if (estado.fase === 'partida') { escondido = !escondido; mostrarOverlay(); } }], ['Alt+Shift+M', () => moverTudo()], ['Alt+Shift+F', () => painel.webContents.send('gravar')]]) if (!globalShortcut.register(t, f)) anotar('ATALHO', 'ocupado ' + t);
});
app.on('second-instance', () => painel && painel.show()); app.on('activate', () => painel && painel.show()); app.on('before-quit', () => { saindo = true; if (coach) encerrar(); if (voz) voz.fim(); }); app.on('window-all-closed', () => app.quit()); app.on('will-quit', () => { frente.desligar(); globalShortcut.unregisterAll(); });
