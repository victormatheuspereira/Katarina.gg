'use strict';
const { app, BrowserWindow, ipcMain, globalShortcut, screen, safeStorage, systemPreferences, session } = require('electron');
const fs = require('fs'), path = require('path');
const { NOME } = require('./marca'); const { Motor } = require('./motor'); const { Builds } = require('./builds'); const { lerItens } = require('./ler-itens');
const { Coach, MODULOS } = require('./coach'); const { pegar, resumir } = require('./leitura'); const { Selecao } = require('./selecao'); const { Simulador } = require('./simulador'); const perguntas = require('./perguntas'); const { Voz } = require('./voz'); const { VOZES } = require('./vozes'); const { ORDEM } = require('./selva');
const API_JOGO = process.env.LOLCOACH_API || 'https://127.0.0.1:2999/liveclientdata/allgamedata';
if (process.env.LOLCOACH_DADOS) app.setPath('userData', process.env.LOLCOACH_DADOS);
if (!app.requestSingleInstanceLock()) app.quit();

const ler = (f, padrao) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return padrao; } };
const gravar = (f, d) => { const t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(d)); fs.renameSync(t, f); };
const dir = () => app.getPath('userData'), CFG = () => path.join(dir(), 'ajustes.json'), HIST = () => path.join(dir(), 'partidas.json');
let painel, overlay, mapa, voz, cfg, motor, builds, coach, selecao, sim = null, hist = [], movendo = false, saindo = false, falhas = 0, token = null, ocupado = false;
// Diário para acompanhar testes: ~/LOL Coach/diario.txt, sem nomes de jogadores.
const PASTA = process.env.LOLCOACH_DADOS || path.join(app.getPath('home'), 'LOL Coach'), DIARIO = path.join(PASTA, 'diario.txt'); let ultimoRetrato = -99;
function anotar(tipo, d) { try { fs.mkdirSync(PASTA, { recursive: true }); if (fs.existsSync(DIARIO) && fs.statSync(DIARIO).size > 8e6) fs.renameSync(DIARIO, DIARIO + '.antigo'); fs.appendFileSync(DIARIO, `${new Date().toISOString()} ${tipo} ${typeof d === 'string' ? d : JSON.stringify(d)}\n`); } catch { /* o diário nunca derruba o app */ } }
process.on('uncaughtException', (e) => anotar('ERRO', e.stack || String(e))); process.on('unhandledRejection', (e) => anotar('ERRO', (e && e.stack) || String(e)));
let estado = { fase: 'esperando' };

function publicoCfg() { const { chave, ...r } = cfg; return { ...r, temChave: !!chave }; }
function chave() { if (!cfg.chave) return null; try { return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(Buffer.from(cfg.chave, 'base64')) : null; } catch { return null; } }
function enviar() { const d = { ...estado, cfg: publicoCfg(), nome: NOME, patch: motor.cat.versao, fonte: builds.base.data, demo: !!sim, hist: hist.slice(0, 40), voz: voz.estado, mac: process.platform === 'darwin' }; for (const w of [painel, overlay, mapa]) if (w && !w.isDestroyed()) w.webContents.send('estado', d); mostrarOverlay(); }
function falar(f) { for (const w of [painel, overlay]) if (w && !w.isDestroyed()) w.webContents.send('fala', f); }
function mostrarOverlay() { const jogo = estado.fase === 'partida'; for (const [w, deve] of [[overlay, cfg.overlay && (jogo || movendo)], [mapa, cfg.mapa && ((jogo && estado.selva) || movendo)]]) { if (!w || w.isDestroyed()) continue; if (deve && !w.isVisible()) w.showInactive(); if (!deve && w.isVisible()) w.hide(); } atalhosSelva(!!(jogo && estado.selva)); }
let comSelva = false; function atalhosSelva(v) { if (v === comSelva) return; comSelva = v; for (let k = 0; k <= 8; k++) { const t = 'Alt+Shift+' + k; if (!v) globalShortcut.unregister(t); else globalShortcut.register(t, () => marcarCampo(k)); } }
function marcarCampo(k) { if (!coach.selva || !coach.ant) return; if (k === 0) coach.selva.desfazer(); else coach.selva.marcar(ORDEM[k - 1], coach.ant.seg); if (!sim) ciclo(); }
function tamanhoMapa(n) { cfg.tamMapa = Math.max(140, Math.min(640, Math.round(n))); const [x, y] = mapa.getPosition(), [l] = mapa.getSize(); mapa.setBounds({ x: x + l - cfg.tamMapa, y: y + l - cfg.tamMapa, width: cfg.tamMapa, height: cfg.tamMapa }); gravar(CFG(), cfg); }

function criarJanelas() {
  const web = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' };
  painel = new BrowserWindow({ width: 1260, height: 840, minWidth: 980, minHeight: 660, title: NOME, backgroundColor: '#0c1a21', titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 18, y: 18 }, show: false, webPreferences: web });
  painel.loadFile(path.join(__dirname, '../ui/painel.html')); painel.once('ready-to-show', () => painel.show());
  // No Mac, fechar só esconde: a voz continua durante a partida. Cmd+Q encerra.
  painel.on('close', (e) => { if (process.platform === 'darwin' && !saindo) { e.preventDefault(); painel.hide(); } });
  const a = screen.getPrimaryDisplay().workArea, p = cfg.posOverlay && screen.getAllDisplays().some((d) => cfg.posOverlay[0] >= d.bounds.x - 50 && cfg.posOverlay[0] < d.bounds.x + d.bounds.width - 60 && cfg.posOverlay[1] >= d.bounds.y && cfg.posOverlay[1] < d.bounds.y + d.bounds.height - 60) ? cfg.posOverlay : [a.x + a.width - 372, a.y + 150];
  overlay = new BrowserWindow({ width: 356, height: 330, x: p[0], y: p[1], transparent: true, frame: false, hasShadow: false, resizable: false, focusable: false, skipTaskbar: true, show: false, fullscreenable: false, ...(process.platform === 'darwin' ? { type: 'panel' } : {}), webPreferences: web });
  overlay.setAlwaysOnTop(true, 'screen-saver'); overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); overlay.setIgnoreMouseEvents(true);
  overlay.loadFile(path.join(__dirname, '../ui/overlay.html')); overlay.on('moved', () => { cfg.posOverlay = overlay.getPosition(); gravar(CFG(), cfg); });
  // Janela transparente que fica em cima do minimapa do jogo.
  const tela = screen.getPrimaryDisplay().bounds, n = cfg.tamMapa || (cfg.tamMapa = Math.round(tela.height * .25)); const pm = cfg.posMapa || [tela.x + tela.width - n, tela.y + tela.height - n];
  mapa = new BrowserWindow({ width: n, height: n, x: pm[0], y: pm[1], transparent: true, frame: false, hasShadow: false, resizable: false, focusable: false, skipTaskbar: true, show: false, fullscreenable: false, enableLargerThanScreen: true, ...(process.platform === 'darwin' ? { type: 'panel' } : {}), webPreferences: web });
  mapa.setAlwaysOnTop(true, 'screen-saver'); mapa.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); mapa.setIgnoreMouseEvents(true); mapa.loadFile(path.join(__dirname, '../ui/mapa.html')); mapa.on('moved', () => { cfg.posMapa = mapa.getPosition(); gravar(CFG(), cfg); });
  for (const w of [painel, overlay, mapa]) { w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('console-message', (e) => { if (e.level === 'error') anotar('TELA', e.message); }); w.webContents.on('render-process-gone', (_e, d) => anotar('ERRO', d)); w.webContents.on('will-navigate', (e) => e.preventDefault()); w.webContents.on('did-finish-load', enviar); }
}
function mover(v) { movendo = v ?? !movendo; for (const w of [overlay, mapa]) { w.setIgnoreMouseEvents(!movendo); w.webContents.send('mover', movendo); } if (!movendo) { cfg.posMapa = mapa.getPosition(); cfg.posOverlay = overlay.getPosition(); gravar(CFG(), cfg); } mostrarOverlay(); }

function encerrar() {
  const p = coach.ant; if (p && p.seg - (coach.inicio || 0) >= 180) {
    const e = p.eventos.find((x) => x.EventName === 'GameEnd'), min = p.seg / 60;
    hist.unshift({ quando: Date.now(), demo: !!sim, campeao: p.eu.campeao, nome: (motor.campeao(p.eu.campeao) || {}).nome, rota: coach.rec && coach.rec.rota, seg: Math.round(p.seg), kda: [p.eu.kills, p.eu.mortes, p.eu.assist], cs: p.eu.cs, csMin: +(p.eu.cs / min).toFixed(1), visao: p.eu.visao, resultado: e ? (e.Result === 'Win' ? 'Vitória' : 'Derrota') : null, itens: p.eu.itens.filter((i) => { const x = motor.item(i); return x && (x.final || x.bota); }), plano: coach.historicoItens, inimigos: p.inimigos.map((x) => x.campeao) });
    hist = hist.slice(0, 200); gravar(HIST(), hist);
  }
  coach.zerar(); coach.rotaFixa = null; coach.larvasMortas = 0; token = null;
}
async function ciclo() {
  if (ocupado) return; ocupado = true;
  try {
    let dados = null; if (sim) { sim.avancar(sim.passo); dados = sim.dados(); if (sim.seg >= sim.fim) { encerrar(); sim = null; estado = { fase: 'esperando' }; enviar(); return; } } else dados = await pegar(API_JOGO).catch(() => null);
    const p = resumir(dados);
    if (p && p.carregando) { estado = { fase: 'carregando' }; falhas = 0; enviar(); return; }
    if (p) {
      falhas = 0; const t = p.eu.nome + p.eu.campeao; if (token && (token !== t || (coach.ant && p.seg < coach.ant.seg - 5))) encerrar();
      if (!token) { token = t; if (!sim) await builds.atualizar(p.eu.campeao, p.eu.posicao).then((ok) => ok && gravar(path.join(dir(), 'builds.json'), builds.base)).catch(() => {}); }
      const r = coach.passo(p); if (sim) sim.comprar(r.rec);
      estado = { fase: 'partida', seg: p.seg, modo: p.modo, eu: { ...p.eu, nome: undefined }, rec: r.rec, selva: r.selva, objetivos: r.objetivos, ultima: r.falas[0] || estado.ultima, classico: ['CLASSIC', 'PRACTICETOOL'].includes(p.modo) }; r.falas.forEach((f) => { falar(f); anotar('FALA', `${Math.round(p.seg)}s [${f.tipo}] ${f.texto}`); }); if (r.selva && r.selva.novo) anotar('CAMPO', `${Math.round(p.seg)}s ${r.selva.novo} rota ${r.selva.rota}`);
      if (Math.abs(p.seg - ultimoRetrato) >= 10) { ultimoRetrato = p.seg; const j = (x) => ({ c: x.campeao, pos: x.posicao, n: x.nivel, i: x.itens, kda: [x.kills, x.mortes, x.assist], cs: x.cs }); anotar('PARTIDA', { seg: Math.round(p.seg), modo: p.modo, mapa: p.mapa, eu: { ...j(p.eu), ouro: p.eu.ouro, stats: p.eu.stats }, aliados: p.aliados.map(j), inimigos: p.inimigos.map(j), eventos: p.eventos.length, item: r.rec && r.rec.proximo && r.rec.proximo.nome, rota: r.rec && r.rec.rota }); } enviar(); return;
    }
    if (token && ++falhas < 12) return; // queda curta da API não encerra a partida
    if (token) encerrar();
    const s = await selecao.ler(); if (s.selecao) { const f = cfg.favoritos; estado = { fase: 'selecao', sel: s.selecao, analise: motor.selecao(s.selecao.aliados, s.selecao.inimigos, f) }; const k = s.selecao; if (k.meu) { const m = motor.escolherRota({ campeao: k.meu, posicao: k.posicao }, k.aliados.map((campeao) => ({ campeao, nivel: 11 })), k.inimigos.map((campeao) => ({ campeao, nivel: 11 }))); estado.meuPlano = { nome: motor.campeao(k.meu).nome, id: motor.campeao(k.meu).id, rota: m.escolhida.nome, motivos: m.motivos, itens: m.escolhida.core.map((id) => ({ id, nome: motor.item(id).nome })), runas: m.escolhida.build && m.escolhida.build.runas }; } }
    else estado = { fase: 'esperando', cliente: s.cliente };
    enviar();
  } catch (e) { console.error('ciclo:', e); anotar('ERRO', 'ciclo ' + (e.stack || e)); } finally { ocupado = false; }
}
async function perguntar(texto) {
  const k = chave(); let r = perguntas.local(texto, estado.rec, estado.objetivos, motor, estado.selva);
  if (!r) r = k ? await perguntas.ia(texto, estado.rec, k, cfg.tom, (VOZES[cfg.voz] || {}).modo) : 'Essa eu só respondo com a IA ligada. Coloca a chave da Groq em Ajustes.'; const f = { texto: r, tipo: 'resposta', mod: 'resposta', seg: Math.round(estado.seg || 0), pergunta: texto }; estado.ultima = f; falar(f); enviar(); return r;
}
const ACOES = {
  estado: () => enviar(), modulos: () => MODULOS,
  campeoes: () => Object.values(motor.cat.campeoes).map((c) => ({ id: c.id, nome: c.nome })).sort((a, b) => a.nome.localeCompare(b.nome)),
  itens: () => Object.fromEntries(Object.values(motor.cat.itens).map((i) => [i.id, i.nome])),
  ajustar: (d) => { for (const [k, v] of Object.entries(d || {})) { if (k === 'modulos') Object.assign(cfg.modulos, v); else if (['tom', 'voz', 'velocidade', 'volume', 'overlay', 'mapa', 'favoritos', 'mudo'].includes(k)) cfg[k] = v; } gravar(CFG(), cfg); enviar(); },
  chave: (v) => { if (!v) delete cfg.chave; else { if (!safeStorage.isEncryptionAvailable()) throw new Error('Não consegui guardar a chave com segurança neste computador.'); cfg.chave = safeStorage.encryptString(String(v).trim()).toString('base64'); } gravar(CFG(), cfg); enviar(); },
  demo: (tipo) => { if (token && !sim) return false; if (sim) { encerrar(); sim = null; estado = { fase: 'esperando' }; enviar(); return false; } sim = new Simulador(motor, tipo === 'selva'); sim.passo = tipo === 'selva' ? 3 : Number(process.env.LOLCOACH_PASSO) || 7; ciclo(); return true; },
  rota: (n) => { coach.rotaFixa = n; coach.itemDito = null; ciclo(); }, mover: (v) => mover(v), perguntar: (t) => perguntar(String(t).slice(0, 300)),
  audio: async (som) => { const t = await voz.ouvir(som); if (t) await perguntar(t); else falar({ texto: 'Não entendi. Pergunta de novo?', tipo: 'resposta' }); return t; },
  diario: () => { anotar('ABRIU', 'pasta'); return require('electron').shell.openPath(PASTA); },
  vozes: () => VOZES, baixarVoz: (q) => { if (q === 'fala' || q === 'ouvido') voz.baixar(q); }, sintetizar: ({ texto, voz: v }) => voz.falar(texto, v || cfg.voz, cfg.velocidade), tamMapa: (d) => tamanhoMapa(cfg.tamMapa + Number(d)), campo: (n) => marcarCampo(Number(n)),
  microfone: () => (process.platform === 'darwin' ? systemPreferences.askForMediaAccess('microphone') : true),
  limparHistorico: () => { hist = []; gravar(HIST(), hist); enviar(); },
};
async function atualizarItens() { // patch novo: baixa itens e nomes direto da Riot
  try {
    const D = 'https://ddragon.leagueoflegends.com'; const j = (u) => fetch(u, { signal: AbortSignal.timeout(15000) }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
    const v = (await j(D + '/api/versions.json'))[0]; if (v === motor.cat.versao) return; const [en, pt] = await Promise.all(['en_US', 'pt_BR'].map((l) => j(`${D}/cdn/${v}/data/${l}/item.json`)));
    const g = Object.fromEntries(Object.values(motor.cat.itens).map((i) => [i.id, i.grupos])), itens = lerItens(en.data, pt.data, g); if (Object.values(itens).filter((i) => i.final).length < 70) return;
    motor.cat.itens = itens; motor.cat.versao = v; gravar(path.join(dir(), 'itens.json'), { versao: v, itens }); enviar();
  } catch { /* sem internet: segue com a base embutida */ }
}
app.whenReady().then(() => {
  const cat = require('../dados/catalogo.json'), novo = ler(path.join(dir(), 'itens.json'), null); const num = (v) => v.split('.').reduce((a, x) => a * 1000 + Number(x), 0); if (novo && num(novo.versao) > num(cat.versao)) Object.assign(cat, novo);
  const bEmb = require('../dados/builds.json'), bLoc = ler(path.join(dir(), 'builds.json'), null); builds = new Builds(bLoc && bLoc.data >= bEmb.data ? bLoc : bEmb); motor = new Motor(cat, builds);
  cfg = { tom: 'serio', voz: 'dora', mapa: true, velocidade: 1.05, volume: 1, overlay: true, favoritos: [], mudo: false, ...ler(CFG(), {}) }; cfg.modulos = { ...Object.fromEntries(Object.keys(MODULOS).map((k) => [k, true])), ...cfg.modulos }; hist = ler(HIST(), []);
  if (!cfg.voz) cfg.voz = 'dora'; voz = new Voz(process.env.LOLCOACH_VOZ || path.join(dir(), 'vozes'), () => enviar()); if (!process.env.LOLCOACH_SEM_BAIXAR) voz.baixar('fala');
  coach = new Coach(motor, cfg); selecao = new Selecao(process.env.LOLCOACH_LOCKFILE);
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'media' && wc === painel.webContents));
  ipcMain.handle('acao', async (e, a, d) => { if (!Object.hasOwn(ACOES, a)) throw new Error('ação desconhecida'); return ACOES[a](d); });
  anotar('INICIO', { versao: app.getVersion(), sistema: process.getSystemVersion(), arch: process.arch, telas: screen.getAllDisplays().map((d) => [d.bounds, d.scaleFactor]) });
  criarJanelas(); atualizarItens(); setInterval(ciclo, 1000);
  for (const [t, f] of [['Alt+Shift+O', () => ACOES.ajustar({ overlay: !cfg.overlay })], ['Alt+Shift+M', () => mover()], ['Alt+Shift+F', () => painel.webContents.send('gravar')]]) if (!globalShortcut.register(t, f)) anotar('ATALHO', 'ocupado ' + t);
});
app.on('second-instance', () => painel && painel.show()); app.on('activate', () => painel && painel.show()); app.on('before-quit', () => { saindo = true; if (coach) encerrar(); if (voz) voz.fim(); }); app.on('window-all-closed', () => app.quit()); app.on('will-quit', () => globalShortcut.unregisterAll());
