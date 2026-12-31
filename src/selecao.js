'use strict';
// Seleção de campeões pelo cliente do LoL (lockfile local). Só lê campeões já visíveis na tela; não identifica jogadores.
const fs = require('fs'), path = require('path'), os = require('os'); const { pegar } = require('./leitura');
const LOCAIS = process.platform === 'darwin'
  ? ['/Applications/League of Legends.app/Contents/LoL/lockfile', path.join(os.homedir(), 'Applications/League of Legends.app/Contents/LoL/lockfile')]
  : ['C:/Riot Games/League of Legends/lockfile'];
// No Windows o LoL pode estar em outro disco: o próprio cliente da Riot anota as pastas dos jogos aqui.
function doRiot(arquivo = path.join(process.env.ProgramData || 'C:/ProgramData', 'Riot Games/RiotClientInstalls.json')) { try { return Object.keys(JSON.parse(fs.readFileSync(arquivo, 'utf8')).associated_client || {}).filter((x) => /league of legends/i.test(x)).map((x) => path.join(x, 'lockfile')); } catch { return []; } }
function acesso(extra) { for (const f of [extra, ...LOCAIS, ...(process.platform === 'win32' ? doRiot() : [])].filter(Boolean)) { try { const [, , porta, senha, proto] = fs.readFileSync(f, 'utf8').split(':'); return { base: `${proto || 'https'}://127.0.0.1:${porta}`, auth: 'riot:' + senha }; } catch { /* cliente fechado */ } } return null; }
class Selecao {
  async nomes(a, o) { if (!this.chaves) { const l = await pegar(a.base + '/lol-game-data/assets/v1/champion-summary.json', o); this.chaves = Object.fromEntries(l.map((c) => [c.id, c.alias])); } return (id) => ({ FiddleSticks: 'Fiddlesticks' }[this.chaves[id]] || this.chaves[id]); }
  constructor(arquivo) { this.arquivo = arquivo; this.chaves = null; }
  async ler() {
    const a = acesso(this.arquivo); if (!a) { this.chaves = null; return { cliente: false }; }
    try {
      if (!this.chaves) { const l = await pegar(a.base + '/lol-game-data/assets/v1/champion-summary.json', { auth: a.auth }); this.chaves = Object.fromEntries(l.map((c) => [c.id, c.alias])); }
      const s = await pegar(a.base + '/lol-champ-select/v1/session', { auth: a.auth }); const nome = (id) => ({ FiddleSticks: 'Fiddlesticks' }[this.chaves[id]] || this.chaves[id]);
      const eu = s.myTeam.find((p) => p.cellId === s.localPlayerCellId) || {};
      const fechado = (s.actions || []).flat().some((x) => x.actorCellId === s.localPlayerCellId && x.type === 'pick' && x.completed) || (s.timer || {}).phase === 'FINALIZATION';
      return { cliente: true, selecao: { fechado: fechado && eu.championId > 0, aram: !!s.benchEnabled, meuId: eu.championId || 0, feiticos: [eu.spell1Id || 0, eu.spell2Id || 0], banindo: (s.actions || []).flat().some((x) => x.actorCellId === s.localPlayerCellId && x.type === 'ban' && x.isInProgress), banidos: [...((s.bans || {}).myTeamBans || []), ...((s.bans || {}).theirTeamBans || [])].filter((x) => x > 0).map(nome).filter(Boolean), meu: eu.championId > 0 ? nome(eu.championId) : null, posicao: eu.assignedPosition || '', aliados: s.myTeam.filter((p) => p !== eu && p.championId > 0).map((p) => nome(p.championId)), inimigos: s.theirTeam.filter((p) => p.championId > 0).map((p) => nome(p.championId)) } };
    } catch { return { cliente: true }; }
  }
}
module.exports = { Selecao, acesso, doRiot };
