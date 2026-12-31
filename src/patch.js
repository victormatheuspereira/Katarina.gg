'use strict';
/* O LOL Coach acompanha a versão do LoL: cada versão do app vale para um patch.
 * Quando o LoL instalado está em um patch mais novo, o app abre e avisa, mas não executa até ser atualizado. */
const { pegar } = require('./leitura');
const patchDe = (v) => { const m = /^(\d+)\.(\d+)/.exec(String(v || '')); return m ? `${+m[1]}.${+m[2]}` : null; }, valor = (p) => { const [a, b] = p.split('.').map(Number); return a * 1000 + b; };
const maisNovo = (a, b) => !!a && !!b && valor(a) > valor(b);
class Patch {
  constructor({ meu, acesso }) { this.meu = patchDe(meu); this.acesso = acesso; this.lol = null; this.proxima = 0; }
  get travado() { return maisNovo(this.lol, this.meu); } // sem conseguir ler a versão, não trava
  async passo() {
    const a = this.acesso(); if (!a || Date.now() < this.proxima) return; const o = { auth: a.auth }; let v = null;
    for (const [u, ler] of [['/lol-patch/v1/game-version', (x) => x], ['/system/v1/builds', (x) => x && x.version]]) { v = patchDe(ler(await pegar(a.base + u, o).catch(() => null))); if (v) break; }
    if (v) this.lol = v; this.proxima = Date.now() + (v ? 30000 : 5000);
  }
}
module.exports = { Patch, patchDe, maisNovo };
