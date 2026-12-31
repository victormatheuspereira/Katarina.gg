'use strict';
/* No Mac, cada janela tem uma camada. Aqui o app vê em que camada o jogo está, para ficar logo acima dele. Só lê dono, camada e tamanho, nunca o conteúdo. */
const { execFile } = require('child_process');
const JXA = `ObjC.import('CoreGraphics');ObjC.import('Foundation');function run(){const l=ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo(1,0)))||[];return JSON.stringify(l.map((w,i)=>({o:i,d:w.kCGWindowOwnerName||'',p:w.kCGWindowOwnerPID,c:w.kCGWindowLayer,b:w.kCGWindowBounds})))}`;
const JOGO = new RegExp(process.env.LOLCOACH_JOGO || '^League ?Of ?Legends$', 'i');
const SISTEMA = /^(Window ?Server|Dock|Finder|Control|Central|Notif|Spotlight|SystemUI|Screen|loginwindow)/i; // se o jogo tiver outro nome, vale a janela grande que está acima das comuns
function janelas() { return new Promise((ok, no) => execFile('/usr/bin/osascript', ['-l', 'JavaScript', '-e', JXA], { timeout: 6000, maxBuffer: 4e6 }, (e, s) => { if (e) return no(e); try { ok(JSON.parse(s)); } catch (x) { no(x); } })); }
// Resumo do que importa: a maior janela do jogo e se os nossos painéis estão à frente dela. A lista vem da frente para trás.
function situar(l, pid) { const area = (w) => (w.b ? w.b.Width * w.b.Height : 0), j = l.filter((w) => w.p !== pid && JOGO.test(w.d) && area(w) > 300000).sort((a, b) => area(b) - area(a))[0] || l.find((w) => w.p !== pid && w.c > 0 && area(w) > 600000 && !SISTEMA.test(w.d)), n = l.filter((w) => w.p === pid && w.c > 0); return j ? { jogo: j, atras: n.filter((w) => w.o > j.o).length, nossas: n.length } : null; }
module.exports = { janelas, situar };
