'use strict';
// Lista de força por rota e sugestões de escolha e banimento durante a seleção.
const { porNome } = require('./builds');
class Meta {
  constructor({ builds, motor, dados, salvar, mudou, anotar }) { Object.assign(this, { builds, motor, dados, salvar, mudou, anotar }); this.achar = porNome(motor.cat.campeoes); this.extras = new Map(); }
  async atualizar() { try { const l = await this.builds.forca(this.motor.cat.campeoes); if (Object.values(l).every((x) => x.length >= 20)) { this.dados = { data: new Date().toISOString().slice(0, 10), lista: l }; this.salvar(this.dados); this.mudou(); } } catch (e) { this.anotar('META', 'sigo com a lista guardada: ' + e.message); } }
  nome(id) { return (this.motor.campeao(id) || {}).nome || id; }
  // Quem mais vence um campeão naquela rota. Vem da base; se faltar, busca uma vez.
  dificeis(id, pos) { const b = this.builds.de(id, pos), l = b && b.pos === pos && b.dificeis; if (l) return l.map(([n, v]) => ({ id: this.achar(n), vit: v })).filter((x) => x.id); return []; }
  sugerir(sel, pos, alvo) {
    const lista = (this.dados.lista || {})[pos]; if (!lista || sel.fechado || sel.aram) return null; const fora = new Set([...sel.aliados, ...sel.inimigos, ...(sel.banidos || [])]), livre = lista.filter((x) => !fora.has(x.id));
    const contra = new Map((alvo ? this.dificeis(alvo, pos) : []).map((x) => [x.id, x.vit])), rank = new Map(lista.map((x) => [x.id, x]));
    const escolhas = [...[...contra].filter(([id]) => !fora.has(id)).map(([id, v]) => ({ id, nota: 2 + (.5 - v), porque: `vence ${this.nome(alvo)} em ${Math.round((1 - v) * 100)}%` })), ...livre.filter((x) => !contra.has(x.id) && x.id !== sel.meu).map((x) => ({ id: x.id, nota: 1 - x.ordem / 200, porque: `${Math.round(x.vit * 100)}% de vitória` }))].sort((a, b) => b.nota - a.nota).slice(0, 5);
    const meus = sel.meu ? this.dificeis(sel.meu, pos).filter((x) => !fora.has(x.id)) : [], ruins = meus.map((x) => ({ id: x.id, porque: `vence ${this.nome(sel.meu)} em ${Math.round((1 - x.vit) * 100)}%` }));
    const bans = [...ruins, ...livre.filter((x) => x.id !== sel.meu && !ruins.some((r) => r.id === x.id)).sort((a, b) => b.ban + b.esc * .5 - (a.ban + a.esc * .5)).map((x) => ({ id: x.id, porque: `banido em ${Math.round(x.ban * 100)}%` }))].slice(0, 5), f = (l) => l.map((x) => ({ id: x.id, nome: this.nome(x.id), porque: x.porque, faixa: (rank.get(x.id) || {}).faixa }));
    return { pos, escolhas: f(escolhas), bans: f(bans), banindo: !!sel.banindo };
  }
}
module.exports = { Meta };
