'use strict';
const { app, BrowserWindow, ipcMain, globalShortcut, screen, safeStorage, systemPreferences, session, desktopCapturer, shell } = require('electron');
const fs = require('fs'), path = require('path'), { Worker } = require('worker_threads');
const { NOME } = require('./marca'); const { Motor } = require('./motor'); const { Builds } = require('./builds'); const { lerItens } = require('./ler-itens');
const { Coach, MODULOS } = require('./coach'); const { pegar, resumir } = require('./leitura'); const { Selecao, acesso } = require('./selecao'); const { Runas, lerRunas, FRAG, provaveis } = require('./runas'); const { Simulador } = require('./simulador'); const perguntas = require('./perguntas'); const { Voz } = require('./voz'); const { VOZES } = require('./vozes'); const { ORDEM } = require('./selva');
const { Rivais } = require('./rivais'); const { Meta } = require('./meta'), { Preparo } = require('./preparo'), { Minhas } = require('./minhas'), { POS } = require('./builds'), { Patch, patchDe } = require('./patch');
const API_JOGO = process.env.LOLCOACH_API || 'https://127.0.0.1:2999/liveclientdata/allgamedata';
const VERSAO = (global.lolcoach || {}).versao || require('../package.json').version;
if (!app.requestSingleInstanceLock()) app.quit();

const ler = (f, padrao) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return padrao; } };
const gravar = (f, d) => { const t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(d)); fs.renameSync(t, f); };
const dir = () => app.getPath('userData'), CFG = () => path.join(dir(), 'ajustes.json'), HIST = () => path.join(dir(), 'partidas.json');
let painel, overlay, mapa, carga, rivais, meta, preparo, minhas, voz, cfg, motor, builds, coach, selecao, runas, lol, sim = null, hist = [], solto = { overlay: false, mapa: false }, escondido = false, saindo = false, falhas = 0, token = null, ocupado = false;
// Diário para acompanhar testes: ~/LOL Coach/diario.txt, sem nomes de jogadores.
const PASTA = process.env.LOLCOACH_DADOS || path.join(app.getPath('home'), 'LOL Coach'), DIARIO = path.join(PASTA, 'diario.txt'); let ultimoRetrato = -99;
function anotar(tipo, d) { try { fs.mkdirSync(PASTA, { recursive: true }); if (fs.existsSync(DIARIO) && fs.statSync(DIARIO).size > 8e6) fs.renameSync(DIARIO, DIARIO + '.antigo'); fs.appendFileSync(DIARIO, `${new Date().toISOString()} ${tipo} ${typeof d === 'string' ? d : JSON.stringify(d)}\n`); } catch { /* o diário nunca derruba o app */ } }
process.on('uncaughtException', (e) => anotar('ERRO', e.stack || String(e))); process.on('unhandledRejection', (e) => anotar('ERRO', (e && e.stack) || String(e)));
let estado = { fase: 'esperando' };

function publicoCfg() { const { chave, minhasRunas, ...r } = cfg; return { ...r, temChave: !!chave }; }
function chave() { if (!cfg.chave) return null; try { return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(Buffer.from(cfg.chave, 'base64')) : null; } catch { return null; } }
function enviar() { const d = { ...estado, runas: runas && runas.publico(), preparo: preparo && preparo.publico(), perfil: minhas && minhas.dados, forca: meta && meta.dados, rivais: estado.fase === 'carregando' && rivais ? rivais.lista.map((x) => ({ ...x, nomeCampeao: (motor.campeao(x.campeao) || {}).nome })) : null, cfg: publicoCfg(), nome: NOME, versao: VERSAO, novidades: cfg.vistaVersao === VERSAO ? null : (global.lolcoach || {}).novidades || [], patch: motor.cat.versao, fonte: builds.base.data, demo: !!sim, hist: hist.slice(0, 40), voz: voz.estado, local: { permissao: permissaoTela(), nota: achado && achado.nota }, mac: process.platform === 'darwin' }; for (const w of [painel, overlay, mapa, carga]) if (w && !w.isDestroyed()) w.webContents.send('estado', d); mostrarOverlay(); mostrarCarga(d.rivais && d.rivais.length); }
function falar(f) { for (const w of [painel, overlay]) if (w && !w.isDestroyed()) w.webContents.send('fala', f); }
// Só aparece com uma partida de verdade rodando. Na simulação, tudo fica dentro da janela do app.
const NA_SIM = !!process.env.LOLCOACH_SIM_JANELAS;
function mostrarOverlay() { const jogo = estado.fase === 'partida', tela = jogo && (!sim || NA_SIM) && !escondido; if (!tela && (solto.overlay || solto.mapa)) { soltar('overlay', false); soltar('mapa', false); } if (!jogo) escondido = false; vigiarCadeado(tela); for (const [w, deve] of [[overlay, cfg.overlay && tela], [mapa, cfg.mapa && tela && !!estado.mapa]]) { if (!w || w.isDestroyed()) continue; if (deve && !w.isVisible()) w.showInactive(); if (!deve && w.isVisible()) w.hide(); } atalhosSelva(!!(jogo && estado.selva)); }
// Tela de carregamento: um aviso à direita; Espaço (ou clique) abre e fecha a fileira dos times. Quando a partida começa, some e o Espaço volta a ser só do jogo.
let cargaAberta = false, cargaModo = ''; function espaco() { cargaAberta = !cargaAberta; mostrarCarga(rivais.lista.length); if (carga && !carga.isDestroyed()) carga.webContents.send('mover', cargaAberta); }
function mostrarCarga(n) {
  if (!carga || carga.isDestroyed()) return; const deve = cfg.carga !== false && !sim && !!n && estado.fase === 'carregando', modo = deve ? (cargaAberta ? 'aberta' : 'aviso') : ''; if (modo === cargaModo) return; const antes = cargaModo; cargaModo = modo;
  if (!deve) { globalShortcut.unregister('Space'); cargaAberta = false; carga.hide(); carga.webContents.send('mover', false); return; } if (!antes && !globalShortcut.register('Space', espaco)) anotar('ATALHO', 'ocupado Espaço');
  const b = screen.getPrimaryDisplay().bounds, w = cargaAberta ? Math.min(1320, b.width - 40) : 232, h = cargaAberta ? Math.min(880, b.height - 60) : 68; carga.setResizable(true); carga.setBounds({ x: Math.round(cargaAberta ? b.x + (b.width - w) / 2 : b.x + b.width - w - 12), y: Math.round(b.y + (b.height - h) / 2), width: w, height: h }); carga.setResizable(false); if (!antes) carga.showInactive();
}
let comSelva = false; function atalhosSelva(v) { if (v === comSelva) return; comSelva = v; for (let k = 0; k <= 8; k++) { const t = 'Alt+Shift+' + k; if (!v) globalShortcut.unregister(t); else globalShortcut.register(t, () => marcarCampo(k)); } }
function marcarCampo(k) { if (!coach.selva || !coach.ant) return; if (k === 0) coach.selva.desfazer(); else coach.selva.marcar(ORDEM[k - 1], coach.ant.seg); if (!sim) ciclo(); }
// Travado, o painel deixa o clique passar para o jogo; só o cadeado (no canto de cima) recebe clique.
let vigia = null, sobre = {}; function vigiarCadeado(v) { if (v && !vigia) vigia = setInterval(() => { const c = screen.getCursorScreenPoint(); for (const [n, w] of [['overlay', overlay], ['mapa', mapa]]) { if (!w || w.isDestroyed() || solto[n]) continue; const b = w.getBounds(), x = n === 'mapa' ? c.x - b.x : b.x + b.width - c.x, y = c.y - b.y, t = n === 'mapa' ? 24 : 34, em = w.isVisible() && x >= 0 && x <= t && y >= 0 && y <= t; if (em !== !!sobre[n]) { sobre[n] = em; w.setIgnoreMouseEvents(!em); } } }, 90); else if (!v && vigia) { clearInterval(vigia); vigia = null; } }
function soltar(n, v) { const w = n === 'mapa' ? mapa : overlay; if (!w || w.isDestroyed() || (n !== 'mapa' && n !== 'overlay')) return; v = v ?? !solto[n]; if (v === solto[n]) return; solto[n] = v; sobre[n] = false; w.setIgnoreMouseEvents(!v); if (n === 'mapa') { mapa.setResizable(v); if (v) { mapa.setAspectRatio(1); mapa.setMinimumSize(120, 120); solto.de = JSON.stringify(mapa.getBounds()); } else { const b = mapa.getBounds(); if (JSON.stringify(b) !== solto.de) { cfg.mapaMao = [b.x, b.y, b.width]; gravar(CFG(), cfg); enviar(); } } } else if (!v) { cfg.posOverlay = overlay.getPosition(); gravar(CFG(), cfg); } w.webContents.send('mover', v); }
// Encaixe automático: olha os cantos da tela só durante a partida, para saber onde o jogo desenhou o minimapa.
let achado = null, procurando = false, proxima = 0, trab = null, pedido = 0, ultimoAviso = '';
function permissaoTela() { return process.platform === 'darwin' ? systemPreferences.getMediaAccessStatus('screen') : 'granted'; }
function procurar(px, W, H) { return new Promise((ok) => { if (!trab) { trab = new Worker(path.join(__dirname, 'minimapa-trabalho.js')); trab.unref(); trab.on('error', (e) => { anotar('ERRO', 'minimapa ' + e.message); trab = null; }); } const n = ++pedido, fim = (r) => { clearTimeout(tm); if (trab) trab.off('message', ouve); ok(r); }, ouve = (m) => { if (m.n === n) fim(m.r); }, tm = setTimeout(() => fim(null), 8000); trab.on('message', ouve); trab.postMessage({ n, px, W, H }); }); }
function porMapa(x, y, l) { const b = { x: Math.round(x), y: Math.round(y), width: Math.round(l), height: Math.round(l) }, a = mapa.getBounds(); if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.width - b.width) < 3) return; mapa.setResizable(true); mapa.setBounds(b); mapa.setResizable(false); }
async function encaixar() {
  if (cfg.mapaMao || solto.mapa || procurando || Date.now() < proxima) return; const perm = permissaoTela(); if (perm !== 'granted') { if (ultimoAviso !== perm) anotar('MINIMAPA', 'sem permissão de tela: ' + perm); ultimoAviso = perm; return; }
  procurando = true; try {
    const ds = screen.getAllDisplays(), g = Math.max(...ds.map((d) => Math.max(d.size.width, d.size.height))), fontes = process.env.LOLCOACH_TELA ? [{ thumbnail: require('electron').nativeImage.createFromPath(process.env.LOLCOACH_TELA), display_id: '' }] : await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: g, height: g } }); let m = null;
    for (const f of fontes) { const s = f.thumbnail.getSize(); if (!s.width) continue; const d = ds.find((x) => String(x.id) === f.display_id) || screen.getPrimaryDisplay(), r = await procurar(f.thumbnail.toBitmap(), s.width, s.height); if (r && (!m || r.nota > m.nota)) { const k = d.bounds.width / s.width; m = { nota: r.nota, x: d.bounds.x + r.x * k, y: d.bounds.y + r.y * k, l: r.lado * k }; } }
    proxima = Date.now() + (m ? 30000 : 4000); const av = m ? `achado x ${Math.round(m.x)} y ${Math.round(m.y)} lado ${Math.round(m.l)}` : 'não achei'; if (av !== ultimoAviso) anotar('MINIMAPA', av + (m ? ` nota ${m.nota}` : '')); ultimoAviso = av;
    if (m && !solto.mapa) { achado = m; cfg.mapaAuto = [m.x, m.y, m.l]; gravar(CFG(), cfg); porMapa(m.x, m.y, m.l); }
  } catch (e) { proxima = Date.now() + 15000; anotar('ERRO', 'minimapa ' + (e.stack || e)); } finally { procurando = false; }
}
async function pedirTela() { if (process.platform !== 'darwin') return; if (permissaoTela() === 'not-determined') await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 64, height: 64 } }).catch(() => {}); if (permissaoTela() !== 'granted') await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture'); enviar(); }

function criarJanelas() {
  const web = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' };
  painel = new BrowserWindow({ width: 1260, height: 840, minWidth: 980, minHeight: 660, title: NOME, backgroundColor: '#0E1118', titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 18, y: 18 }, show: false, webPreferences: web });
  painel.loadFile(path.join(__dirname, '../ui/painel.html')); painel.once('ready-to-show', () => painel.show());
  if (app.dock) try { app.dock.setIcon(path.join(__dirname, '../ui/icone.png')); } catch (e) { anotar('ERRO', 'ícone: ' + e.message); }
  // No Mac, fechar só esconde: a voz continua durante a partida. Cmd+Q encerra.
  painel.on('close', (e) => { if (process.platform === 'darwin' && !saindo) { e.preventDefault(); painel.hide(); } });
  const a = screen.getPrimaryDisplay().workArea, p = cfg.posOverlay && screen.getAllDisplays().some((d) => cfg.posOverlay[0] >= d.bounds.x - 50 && cfg.posOverlay[0] < d.bounds.x + d.bounds.width - 60 && cfg.posOverlay[1] >= d.bounds.y && cfg.posOverlay[1] < d.bounds.y + d.bounds.height - 60) ? cfg.posOverlay : [a.x + a.width - 372, a.y + 150];
  overlay = new BrowserWindow({ width: 356, height: 460, x: p[0], y: p[1], transparent: true, frame: false, hasShadow: false, resizable: false, focusable: false, skipTaskbar: true, show: false, fullscreenable: false, ...(process.platform === 'darwin' ? { type: 'panel' } : {}), webPreferences: web });
  overlay.setAlwaysOnTop(true, 'screen-saver'); overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); overlay.setIgnoreMouseEvents(true);
  overlay.loadFile(path.join(__dirname, '../ui/overlay.html'));
  // Janela transparente que fica em cima do minimapa do jogo.
  const tela = screen.getPrimaryDisplay().bounds, n0 = tela.height * .239, pm = (cfg.mapaMao || cfg.mapaAuto || [tela.x + tela.width - n0 - tela.height * .009, tela.y + tela.height - n0 - tela.height * .009, n0]).map(Math.round), n = pm[2];
  mapa = new BrowserWindow({ width: n, height: n, x: pm[0], y: pm[1], transparent: true, frame: false, hasShadow: false, resizable: false, focusable: false, skipTaskbar: true, show: false, fullscreenable: false, enableLargerThanScreen: true, ...(process.platform === 'darwin' ? { type: 'panel' } : {}), webPreferences: web });
  mapa.setAlwaysOnTop(true, 'screen-saver'); mapa.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); mapa.setIgnoreMouseEvents(true); mapa.loadFile(path.join(__dirname, '../ui/mapa.html'));
  carga = new BrowserWindow({ width: 232, height: 68, transparent: true, frame: false, hasShadow: false, resizable: false, focusable: false, skipTaskbar: true, show: false, fullscreenable: false, ...(process.platform === 'darwin' ? { type: 'panel' } : {}), webPreferences: web });
  carga.setAlwaysOnTop(true, 'screen-saver'); carga.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); carga.loadFile(path.join(__dirname, '../ui/carga.html'));
  for (const w of [painel, overlay, mapa, carga]) { w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('console-message', (e) => { if (e.level === 'error') anotar('TELA', e.message); }); w.webContents.on('render-process-gone', (_e, d) => anotar('ERRO', d)); w.webContents.on('will-navigate', (e) => e.preventDefault()); w.webContents.on('did-finish-load', enviar); }
}
function moverTudo() { const v = !(solto.overlay || solto.mapa); for (const [n, w] of [['overlay', overlay], ['mapa', mapa]]) if (!v || w.isVisible()) soltar(n, v); }

function encerrar() {
  const p = coach.ant; if (p && p.seg - (coach.inicio || 0) >= 180) {
    const e = p.eventos.find((x) => x.EventName === 'GameEnd'), min = p.seg / 60;
    hist.unshift({ quando: Date.now(), demo: !!sim, campeao: p.eu.campeao, nome: (motor.campeao(p.eu.campeao) || {}).nome, rota: coach.rec && coach.rec.rota, seg: Math.round(p.seg), kda: [p.eu.kills, p.eu.mortes, p.eu.assist], cs: p.eu.cs, csMin: +(p.eu.cs / min).toFixed(1), visao: p.eu.visao, resultado: e ? (e.Result === 'Win' ? 'Vitória' : 'Derrota') : null, itens: p.eu.itens.filter((i) => { const x = motor.item(i); return x && (x.final || x.bota); }), plano: coach.historicoItens, inimigos: p.inimigos.map((x) => x.campeao), comp: coach.comp });
    hist = hist.slice(0, 200); gravar(HIST(), hist);
  }
  if (!sim) minhas.velho(); coach.zerar(); coach.rotaFixa = null; coach.larvasMortas = 0; token = null;
}
async function ciclo() {
  if (ocupado) return; ocupado = true;
  try {
    await lol.passo(); if (lol.travado) { if (token) encerrar(); if (sim) sim = null; minhas.sair(); if (estado.fase !== 'travado') { runas.passo(null).catch(() => {}); preparo.passo(null).catch(() => {}); anotar('PATCH', `LoL ${lol.lol}, app ${lol.meu}: parado até atualizar`); } estado = { fase: 'travado', cliente: true, lol: lol.lol, meu: lol.meu }; enviar(); return; }
    let dados = null; if (sim) { sim.avancar(sim.passo); dados = sim.dados(); if (sim.seg >= sim.fim) { encerrar(); sim = null; estado = { fase: 'esperando' }; enviar(); return; } } else dados = await pegar(API_JOGO).catch(() => null);
    const p = resumir(dados);
    if (p && (p.carregando || (!sim && p.seg <= 0))) { if (!sim) await rivais.passo(); estado = { fase: 'carregando' }; falhas = 0; enviar(); return; }
    if (p) {
      if (!sim) rivais.comecou(); falhas = 0; const t = p.eu.nome + p.eu.campeao; if (token && (token !== t || (coach.ant && p.seg < coach.ant.seg - 5))) encerrar();
      if (!token) { token = t; const u = runas.ultimo; if (!sim && u && u.campeao === p.eu.campeao) coach.rotaFixa = u.estilo; if (!sim) await builds.atualizar(p.eu.campeao, p.eu.posicao).then((ok) => ok && gravar(path.join(dir(), 'builds.json'), builds.base)).catch(() => {}); }
      if (!sim || NA_SIM) encaixar(); const r = coach.passo(p); if (sim) sim.comprar(r.rec);
      estado = { fase: 'partida', seg: p.seg, modo: p.modo, eu: { ...p.eu, nome: undefined }, rec: r.rec, selva: r.selva, mapa: r.mapa, comp: r.comp, hab: r.hab, objetivos: r.objetivos, ultima: r.falas[0] || estado.ultima, classico: ['CLASSIC', 'PRACTICETOOL'].includes(p.modo) }; r.falas.forEach((f) => { falar(f); anotar('FALA', `${Math.round(p.seg)}s [${f.tipo}] ${f.texto}`); }); if (r.selva && r.selva.novo) anotar('CAMPO', `${Math.round(p.seg)}s ${r.selva.novo} rota ${r.selva.rota}`);
      if (Math.abs(p.seg - ultimoRetrato) >= 10) { ultimoRetrato = p.seg; const j = (x) => ({ c: x.campeao, pos: x.posicao, n: x.nivel, i: x.itens, kda: [x.kills, x.mortes, x.assist], cs: x.cs }); anotar('PARTIDA', { seg: Math.round(p.seg), modo: p.modo, mapa: p.mapa, eu: { ...j(p.eu), ouro: p.eu.ouro, stats: p.eu.stats }, aliados: p.aliados.map(j), inimigos: p.inimigos.map(j), eventos: p.eventos.length, item: r.rec && r.rec.proximo && r.rec.proximo.nome, rota: r.rec && r.rec.rota }); } enviar(); return;
    }
    if (token && ++falhas < 12) return; // queda curta da API não encerra a partida
    if (token) encerrar();
    if (await rivais.passo()) { runas.passo(null).catch(() => {}); estado = { fase: 'carregando' }; enviar(); return; }
    const s = await selecao.ler(); runas.passo(s.selecao || null).then(() => preparo.passo(s.selecao || null, runas.t)).catch((e) => anotar('ERRO', 'runas ' + (e.stack || e))); if (s.cliente && !s.selecao) minhas.passo(); else if (!s.cliente) minhas.sair(); if (s.selecao) { const f = cfg.favoritos; estado = { fase: 'selecao', sel: s.selecao, dicas: runas.t.pos || s.selecao.posicao ? meta.sugerir(s.selecao, runas.t.pos || POS[s.selecao.posicao.toUpperCase()], runas.t.alvo || alvoDe(s.selecao)) : null, analise: motor.selecao(s.selecao.aliados, s.selecao.inimigos, f) }; const k = s.selecao; if (k.meu) { const m = motor.escolherRota({ campeao: k.meu, posicao: k.posicao }, k.aliados.map((campeao) => ({ campeao, nivel: 11 })), k.inimigos.map((campeao) => ({ campeao, nivel: 11 }))); const q = runas.t.campeao === k.meu && runas.t.estilo, x = (q && m.rotas.find((y) => y.nome === q)) || m.escolhida, core = (q && runas.t.core && runas.t.core.ids) || x.core; estado.meuPlano = { nome: motor.campeao(k.meu).nome, id: motor.campeao(k.meu).id, rota: x.nome, motivos: x === m.escolhida ? m.motivos : [], itens: core.filter((id) => motor.item(id)).map((id) => ({ id, nome: motor.item(id).nome })), runas: m.escolhida.build && m.escolhida.build.runas }; } }
    else estado = { fase: 'esperando', cliente: s.cliente };
    enviar();
  } catch (e) { console.error('ciclo:', e); anotar('ERRO', 'ciclo ' + (e.stack || e)); } finally { ocupado = false; }
}
async function perguntar(texto) {
  const k = chave(); let r = perguntas.local(texto, estado.rec, estado.objetivos, motor, estado.selva);
  if (!r) r = k ? await perguntas.ia(texto, estado.rec, k, cfg.tom, (VOZES[cfg.voz] || {}).modo) : 'Essa eu só respondo com a IA ligada. Coloca a chave da Groq em Ajustes.'; const f = { texto: r, tipo: 'resposta', mod: 'resposta', seg: Math.round(estado.seg || 0), pergunta: texto }; estado.ultima = f; falar(f); enviar(); return r;
}
const alvoDe = (s) => { const pos = POS[String(s.posicao || '').toUpperCase()]; return pos && s.inimigos.length ? (provaveis(s.inimigos, pos, runas.dados.rotas).filter((x) => x.p >= .5)[0] || {}).id : null; };
const ACOES = {
  estado: () => enviar(), modulos: () => MODULOS,
  campeoes: () => Object.values(motor.cat.campeoes).map((c) => ({ id: c.id, nome: c.nome })).sort((a, b) => a.nome.localeCompare(b.nome)),
  itens: () => Object.fromEntries(Object.values(motor.cat.itens).map((i) => [i.id, i.nome])),
  ajustar: (d) => { for (const [k, v] of Object.entries(d || {})) { if (k === 'modulos') Object.assign(cfg.modulos, v); else if (['tom', 'voz', 'velocidade', 'volume', 'overlay', 'mapa', 'favoritos', 'mudo', 'runasAuto', 'carga', 'feiticosAuto', 'itensAuto', 'verComparar', 'verHabilidade'].includes(k)) cfg[k] = v; } gravar(CFG(), cfg); enviar(); },
  chave: (v) => { if (!v) delete cfg.chave; else { if (!safeStorage.isEncryptionAvailable()) throw new Error('Não consegui guardar a chave com segurança neste computador.'); cfg.chave = safeStorage.encryptString(String(v).trim()).toString('base64'); } gravar(CFG(), cfg); enviar(); },
  demo: (tipo) => { if (lol.travado || (token && !sim)) return false; if (sim) { encerrar(); sim = null; estado = { fase: 'esperando' }; enviar(); return false; } sim = new Simulador(motor, tipo === 'selva'); sim.passo = tipo === 'selva' ? 3 : Number(process.env.LOLCOACH_PASSO) || 7; ciclo(); return true; },
  rota: (n) => { coach.rotaFixa = n; coach.itemDito = null; ciclo(); }, cadeado: (n) => soltar(n), automatico: () => { delete cfg.mapaMao; gravar(CFG(), cfg); proxima = 0; if (cfg.mapaAuto) porMapa(...cfg.mapaAuto); enviar(); }, permitirTela: () => pedirTela(), reabrir: () => { app.relaunch(); app.quit(); }, perguntar: (t) => perguntar(String(t).slice(0, 300)),
  audio: async (som) => { const t = await voz.ouvir(som); if (t) await perguntar(t); else falar({ texto: 'Não entendi. Pergunta de novo?', tipo: 'resposta' }); return t; },
  baixarAtualizacao: () => shell.openExternal('https://github.com/victormatheuspereira/lol-coach/releases/latest'),
  viNovidades: () => { cfg.vistaVersao = VERSAO; gravar(CFG(), cfg); enviar(); },
  diario: () => { anotar('ABRIU', 'pasta'); return shell.openPath(PASTA); },
  partida: (id) => minhas.partida(id), atualizarPerfil: () => { minhas.proxima = 0; return minhas.passo(); }, runasCat: () => ({ estilos: runas.dados.estilos, frag: FRAG }), runas: (d) => runas.agir(d || {}),
  espaco: () => { if (cargaModo) espaco(); },
  vozes: () => VOZES, baixarVoz: (q) => { if (q === 'fala' || q === 'ouvido') voz.baixar(q); }, sintetizar: ({ texto, voz: v }) => voz.falar(texto, v || cfg.voz, cfg.velocidade), campo: (n) => marcarCampo(Number(n)),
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
  const cat = require('../dados/catalogo.json'), novo = ler(path.join(dir(), 'itens.json'), null); const num = (v) => v.split('.').reduce((a, x) => a * 1000 + Number(x), 0); lol = new Patch({ meu: cat.versao, acesso: () => acesso(process.env.LOLCOACH_LOCKFILE) }); if (novo && patchDe(novo.versao) === lol.meu && num(novo.versao) > num(cat.versao)) Object.assign(cat, novo);
  const bEmb = require('../dados/builds.json'), bLoc = ler(path.join(dir(), 'builds.json'), null); builds = new Builds(bLoc && bLoc.v === bEmb.v && bLoc.data >= bEmb.data ? bLoc : bEmb); motor = new Motor(cat, builds);
  cfg = { tom: 'serio', voz: 'dora', mapa: true, velocidade: 1.05, volume: 1, overlay: true, favoritos: [], mudo: false, runasAuto: true, ...ler(CFG(), {}) }; cfg.modulos = { ...Object.fromEntries(Object.keys(MODULOS).map((k) => [k, true])), ...cfg.modulos }; hist = ler(HIST(), []);
  // 0.1.2: as posições antigas foram marcadas fora do jogo e o painel pode ter sido desligado só para sumir da tela.
  if (cfg.v !== 2) { delete cfg.posMapa; delete cfg.tamMapa; cfg.overlay = true; cfg.mapa = true; cfg.v = 2; gravar(CFG(), cfg); }
  if (!VOZES[cfg.voz]) cfg.voz = 'dora'; voz = new Voz(process.env.LOLCOACH_VOZ || path.join(dir(), 'vozes'), () => enviar()); if (!process.env.LOLCOACH_SEM_BAIXAR) voz.baixar('fala');
  coach = new Coach(motor, cfg); selecao = new Selecao(process.env.LOLCOACH_LOCKFILE); const rEmb = require('../dados/runas.json'), rLoc = ler(path.join(dir(), 'runas.json'), null);
  runas = new Runas({ motor, builds, cfg, dados: rLoc && patchDe(rLoc.versao) === lol.meu && num(rLoc.versao) > num(rEmb.versao) ? rLoc : rEmb, salvar: () => gravar(CFG(), cfg), mudou: () => enviar(), anotar, falar, acesso: () => acesso(process.env.LOLCOACH_LOCKFILE) });
  rivais = new Rivais({ acesso: () => acesso(process.env.LOLCOACH_LOCKFILE), builds, rotas: () => runas.dados.rotas, nomeDe: (a, o) => selecao.nomes(a, o), mudou: () => enviar(), anotar });
  const ac = () => acesso(process.env.LOLCOACH_LOCKFILE), fEmb = require('../dados/forca.json'), fLoc = ler(path.join(dir(), 'forca.json'), null);
  meta = new Meta({ builds, motor, dados: fLoc && fLoc.data > fEmb.data ? fLoc : fEmb, salvar: (d) => gravar(path.join(dir(), 'forca.json'), d), mudou: () => enviar(), anotar }); preparo = new Preparo({ motor, builds, cfg, acesso: ac, mudou: () => enviar(), anotar });
  minhas = new Minhas({ acesso: ac, nomeDe: (a, o) => selecao.nomes(a, o), mudou: () => enviar(), anotar }); coach.normal = (pos) => (sim ? null : minhas.normal(POS[pos])); setTimeout(() => meta.atualizar(), 4000); setInterval(() => meta.atualizar(), 12 * 3600000).unref();
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'media' && wc === painel.webContents));
  ipcMain.handle('acao', async (e, a, d) => { if (!Object.hasOwn(ACOES, a)) throw new Error('ação desconhecida'); return ACOES[a](d); });
  anotar('INICIO', { versao: VERSAO, sistema: process.getSystemVersion(), arch: process.arch, telas: screen.getAllDisplays().map((d) => [d.bounds, d.scaleFactor]) });
  criarJanelas(); atualizarItens(); setInterval(ciclo, 1000);
  for (const [t, f] of [['Alt+Shift+O', () => { if (estado.fase === 'partida') { escondido = !escondido; mostrarOverlay(); } }], ['Alt+Shift+M', () => moverTudo()], ['Alt+Shift+F', () => painel.webContents.send('gravar')]]) if (!globalShortcut.register(t, f)) anotar('ATALHO', 'ocupado ' + t);
});
app.on('second-instance', () => painel && painel.show()); app.on('activate', () => painel && painel.show()); app.on('before-quit', () => { saindo = true; if (coach) encerrar(); if (voz) voz.fim(); }); app.on('window-all-closed', () => app.quit()); app.on('will-quit', () => globalShortcut.unregisterAll());
