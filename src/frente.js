'use strict';
/* Diz se o LoL é a janela em uso. Quando a pessoa dá Alt Tab, os painéis somem; quando ela volta ao jogo, reaparecem.
 * Lê só o nome do programa que está na frente, e só durante uma partida. Nada é guardado nem enviado. */
const { spawn } = require('child_process'), path = require('path'), fs = require('fs');
const JOGO = new RegExp(process.env.LOLCOACH_JOGO || 'league ?of ?legends', 'i'), CLIENTE = /leagueclient|riot ?client/i;
const COMUM = /^(explorer|searchhost|startmenuexperiencehost|shellexperiencehost|finder|chrome|msedge|firefox|safari|discord|spotify|katarina|diana)|leagueclient|riot ?client|com\.apple\.finder|app\.lolcoach/i;
const NOSSO = /^(diana|katarina|electron)|app\.lolcoach/i; const ehJogo = (n) => JOGO.test(n) && !CLIENTE.test(n);
const WIN = (pai) => `$ErrorActionPreference='SilentlyContinue';Add-Type -TypeDefinition 'using System;using System.Runtime.InteropServices;public class KF{[DllImport("user32.dll")]static extern IntPtr GetForegroundWindow();[DllImport("user32.dll")]static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);public static uint P(){uint p=0;IntPtr h=GetForegroundWindow();if(h!=IntPtr.Zero)GetWindowThreadProcessId(h,out p);return p;}}';$a=0;$n=0;while($true){$p=[KF]::P();if($p -ne 0 -and $p -ne $a){$a=$p;[Console]::Out.WriteLine('F '+(Get-Process -Id $p).ProcessName);[Console]::Out.Flush()};$n++;if($n -ge 8){$n=0;if(-not (Get-Process -Id ${pai})){exit}};Start-Sleep -Milliseconds 250}`;
const MAC = (pai) => `u=; while kill -0 ${pai} 2>/dev/null; do a=$(/usr/bin/lsappinfo front); if [ -n "$a" ] && [ "$a" != "$u" ]; then u=$a; echo "F $(/usr/bin/lsappinfo info "$a" | /usr/bin/grep -E 'ASN:|bundleID=' | /usr/bin/head -2 | /usr/bin/tr '\\n' ' ')"; fi; /bin/sleep 0.35; done`;
class Frente {
  constructor(mudou, anotar) { this.mudou = mudou; this.anotar = anotar; this.p = null; this.zerar(); }
  zerar() { this.nome = null; this.viu = false; this.falhou = false; }
  ligar() {
    if (this.p || this.falhou) return; const pid = process.pid; let c;
    if (process.env.LOLCOACH_FRENTE) { const t = setInterval(() => { try { this.recebe(fs.readFileSync(process.env.LOLCOACH_FRENTE, 'utf8').trim()); } catch { /* teste */ } }, 150); this.p = { kill: () => clearInterval(t) }; return; }
    if (process.platform === 'win32') c = [path.join(process.env.SystemRoot || 'C:/Windows', 'System32/WindowsPowerShell/v1.0/powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', WIN(pid)]]; else if (process.platform === 'darwin') c = ['/bin/sh', ['-c', MAC(pid)]]; else return;
    const f = this.p = spawn(c[0], c[1], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); let resto = ''; f.stdout.setEncoding('utf8');
    f.stdout.on('data', (d) => { const l = (resto + d).split('\n'); resto = l.pop(); for (const x of l) if (x.startsWith('F ') && this.p === f) this.recebe(x.slice(2).trim()); });
    const fim = (m) => { if (this.p !== f) return; this.p = null; this.nome = null; this.falhou = true; this.anotar('FRENTE', 'não consigo ver a janela em uso: ' + m); this.mudou(); }; f.on('error', (e) => fim(e.message)); f.on('exit', (c) => fim('saiu ' + c));
  }
  recebe(n) { if (!n || n === this.nome) return; const antes = this.visivel(); this.nome = n; const j = ehJogo(n); if (j && !this.viu) { this.viu = true; this.anotar('FRENTE', 'LoL reconhecido'); } const v = this.visivel(); if (v !== antes) { this.anotar('FRENTE', v ? 'no jogo' : 'fora do jogo, overlays escondidos'); this.mudou(); } }
  // Sem certeza (nunca vi o LoL na frente ou a leitura falhou), só esconde para programas que com certeza não são o jogo.
  visivel() { return !this.nome ? true : this.viu ? ehJogo(this.nome) : !COMUM.test(this.nome); }
  // Tem certeza de que o LoL está na frente agora? Só assim o app pode pegar a tecla Espaço. Sem conseguir ler a janela em uso, vale a fase da partida.
  certo() { return this.viu ? ehJogo(this.nome) : this.falhou || (!this.nome && !this.p); }
  // O próprio app está na frente: acontece se o sistema passar o foco para o overlay no clique.
  nosso() { return NOSSO.test(this.nome || ''); }
  desligar() { const p = this.p; this.p = null; if (p) p.kill(); this.zerar(); }
}
module.exports = { Frente, ehJogo };
