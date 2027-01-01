'use strict'; // Temporário: qual jeito de receber o clique no overlay não tira o foco do jogo, no Mac?
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
if (process.versions.electron) {
  const { app, BrowserWindow, screen } = require('electron'), V = process.env.VAR, diz = (t) => fs.appendFileSync(process.env.FOCO, `${Date.now()} ${t}\n`);
  app.whenReady().then(() => {
    const p = new BrowserWindow({ width: 700, height: 500 }); p.loadURL('data:text/html,<h1>painel');
    const w = new BrowserWindow({ x: 200, y: 200, width: 300, height: 200, transparent: V !== 'opaca', frame: false, hasShadow: false, resizable: false, focusable: V === 'focavel', skipTaskbar: true, show: false, fullscreenable: false, acceptFirstMouse: true, type: 'panel' });
    w.setAlwaysOnTop(true, 'screen-saver'); w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); w.setIgnoreMouseEvents(true);
    w.loadURL('data:text/html,<body style="margin:0;background:%23c33;height:200px" onpointerdown="document.title=\'clique\'+Date.now()" onpointerup="document.title=\'solta\'+Date.now()">'); w.on('page-title-updated', (_e, t) => { if (/^(clique|solta)/.test(t)) diz('ov-' + t.slice(0, 5)); }); app.on('did-become-active', () => diz('ov-ativou'));
    setTimeout(() => { app.setActivationPolicy(V === 'proibida' ? 'prohibited' : 'accessory'); w.showInactive(); if (V === 'escondida') p.hide(); }, 3000);
    let s = false; setInterval(() => { const c = screen.getCursorScreenPoint(), b = w.getBounds(), em = c.x >= b.x && c.x < b.x + b.width && c.y >= b.y && c.y < b.y + b.height; if (em === s) return; s = em; if (V === 'sobre') app.setActivationPolicy(em ? 'prohibited' : 'accessory'); w.setIgnoreMouseEvents(!em); diz('ov-sobre' + em + ' vis' + w.isVisible()); }, 40);
  });
} else (async () => {
  const electron = require('electron'), dorme = (n) => new Promise((r) => setTimeout(r, n)), rato = (l) => execFileSync('/usr/bin/osascript', ['-l', 'JavaScript', '-e', `ObjC.import('CoreGraphics');function run(){for(const [t,x,y,ms] of ${JSON.stringify(l)}){const e=$.CGEventCreateMouseEvent($(),t,{x,y},0);$.CGEventPost(0,e);delay(ms/1000)}}`]);
  const AJUDA = `ObjC.import('Cocoa');function run(){const a=$.NSApplication.sharedApplication;a.setActivationPolicy(1);ObjC.registerSubclass({name:'KV',superclass:'NSView',methods:{'mouseDown:':{types:['void',['id']],implementation:function(e){$.NSFileHandle.fileHandleWithStandardOutput.writeData($('ov-clique\\n').dataUsingEncoding(4))}},'acceptsFirstMouse:':{types:['bool',['id']],implementation:function(e){return true}}}});const H=$.NSScreen.mainScreen.frame.size.height,r=$.NSMakeRect(200,H-400,300,200),p=$.NSPanel.alloc.initWithContentRectStyleMaskBackingDefer(r,128,2,false);p.setLevel(1002);p.setCollectionBehavior(1|16|256);p.setHidesOnDeactivate(false);p.setContentView($.KV.alloc.initWithFrame($.NSMakeRect(0,0,300,200)));p.setOpaque(false);p.setBackgroundColor($.NSColor.colorWithWhiteAlpha(0,.02));p.orderFrontRegardless;a.run}`;
  for (const V of ['base', 'focavel', 'escondida', 'proibida', 'sobre', 'ajuda']) for (const modo of ['espaco', 'semborda']) {
    const d = fs.mkdtempSync(os.tmpdir() + '/tf-'), foco = d + '/f.txt'; fs.writeFileSync(foco, ''); rato([[5, 700, 600, 50]]);
    const ov = spawn(electron, [__filename], { stdio: 'ignore', env: { ...process.env, VAR: V, FOCO: foco } }); await dorme(3800); const jogo = spawn(electron, [path.join(__dirname, 'ver-clique-mac.js')], { stdio: 'ignore', env: { ...process.env, MODO: modo, FOCO: foco } }); await dorme(9000); let aj = null, err = '';
    if (V === 'ajuda') { aj = spawn('/usr/bin/osascript', ['-l', 'JavaScript', '-e', AJUDA]); aj.stdout.on('data', (x) => fs.appendFileSync(foco, `${Date.now()} aj-${x}`)); aj.stderr.on('data', (x) => (err += x)); await dorme(2500); }
    fs.appendFileSync(foco, '0 ---\n'); rato([[5, 300, 300, 500], [1, 300, 300, 120], [2, 300, 300, 600]]); await dorme(700); const fr = execFileSync('/bin/sh', ['-c', 'lsappinfo info -only pid $(lsappinfo front)'], { encoding: 'utf8' }).replace(/\D/g, '');
    try { fs.mkdirSync('fotos', { recursive: true }); execFileSync('screencapture', ['-x', `fotos/foco-${V}-${modo}.png`]); } catch { /* sem foto */ }
    console.log(V, modo, 'na frente:', fr === String(jogo.pid) ? 'JOGO' : fr === String(ov.pid) ? 'DIANA' : fr, '|', fs.readFileSync(foco, 'utf8').split('---')[1].trim().split('\n').map((x) => x.split(' ').slice(1).join(' ')).join(', '), err.slice(0, 200)); if (aj) aj.kill(); ov.kill(); jogo.kill(); await dorme(900);
  }
  process.exit(0);
})();
