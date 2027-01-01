'use strict';
// Seleção de campeões pelo cliente do LoL (lockfile local). Só lê campeões já visíveis na tela; não identifica jogadores.
const fs = require('fs'), path = require('path'), os = require('os'); const { pegar, mandar } = require('./leitura');
const LOCAIS = process.platform === 'darwin'
  ? ['/Applications/League of Legends.app/Contents/LoL/lockfile', path.join(os.homedir(), 'Applications/League of Legends.app/Contents/LoL/lockfile')]
  : ['C:/Riot Games/League of Legends/lockfile'];
// No Windows o LoL pode estar em outro disco: o próprio cliente da Riot anota as pastas dos jogos aqui.
function doRiot(arquivo = path.join(process.env.ProgramData || 'C:/ProgramData', 'Riot Games/RiotClientInstalls.json')) { try { return Object.keys(JSON.parse(fs.readFileSync(arquivo, 'utf8')).associated_client || {}).filter((x) => /league of legends/i.test(x)).map((x) => path.join(x, 'lockfile')); } catch { return []; } }
// extra: o LoL de mentira dos testes. Com ele, o cliente de verdade nunca é lido.
function acesso(extra) { for (const f of extra ? [extra] : [...LOCAIS, ...(process.platform === 'win32' ? doRiot() : [])]) { try { const [, , porta, senha, proto] = fs.readFileSync(f, 'utf8').split(':'); return { base: `${proto || 'https'}://127.0.0.1:${porta}`, auth: 'riot:' + senha }; } catch { /* cliente fechado */ } } return null; }
class Selecao {
  async nomes(a, o) { if (!this.chaves) { const l = await pegar(a.base + '/lol-game-data/assets/v1/champion-summary.json', o); this.chaves = Object.fromEntries(l.map((c) => [c.id, c.alias])); } return (id) => ({ FiddleSticks: 'Fiddlesticks' }[this.chaves[id]] || this.chaves[id]); }
  constructor(arquivo) { this.arquivo = arquivo; this.chaves = null; }
  // Só roda quando a pessoa clica em Confirmar. Lê a seleção de novo antes, para não confirmar um campeão que ela já trocou.
  async confirmar(id) {
    const a = acesso(this.arquivo); if (!a) throw new Error('O cliente do LoL está fechado.'); const s = await pegar(a.base + '/lol-champ-select/v1/session', { auth: a.auth }), x = (s.actions || []).flat().find((y) => y.actorCellId === s.localPlayerCellId && y.type === 'pick' && y.isInProgress && !y.completed); if (!x) throw new Error('Ainda não é a sua vez de escolher.');
    const eu = (s.myTeam || []).find((p) => p.cellId === s.localPlayerCellId) || {}, agora = x.championId || eu.championId || eu.championPickIntent; if (!(id > 0) || agora !== id) throw new Error('O campeão mudou no cliente. Confira e clique de novo.');
    await mandar(`${a.base}/lol-champ-select/v1/session/actions/${x.id}`, 'PATCH', { championId: id, completed: true }, { auth: a.auth });
  }
  async ler() {
    const a = acesso(this.arquivo); if (!a) { this.chaves = null; return { cliente: false }; }
    try {
      if (!this.chaves) { const l = await pegar(a.base + '/lol-game-data/assets/v1/champion-summary.json', { auth: a.auth }); this.chaves = Object.fromEntries(l.map((c) => [c.id, c.alias])); }
      const s = await pegar(a.base + '/lol-champ-select/v1/session', { auth: a.auth }); const nome = (id) => ({ FiddleSticks: 'Fiddlesticks' }[this.chaves[id]] || this.chaves[id]);
      const eu = s.myTeam.find((p) => p.cellId === s.localPlayerCellId) || {};
      const fechado = (s.actions || []).flat().some((x) => x.actorCellId === s.localPlayerCellId && x.type === 'pick' && x.completed) || (s.timer || {}).phase === 'FINALIZATION';
      // Quem só mostrou o campeão, sem confirmar, entra como prévia. Se a pessoa trocar, a próxima leitura já troca tudo.
      const picks = (s.actions || []).flat().filter((x) => x.type === 'pick'), fim = (s.timer || {}).phase === 'FINALIZATION', banido = [...((s.bans || {}).myTeamBans || []), ...((s.bans || {}).theirTeamBans || [])];
      const ver = (p) => { const l = picks.filter((x) => x.actorCellId === p.cellId), id = p.championId > 0 ? p.championId : (l.find((x) => !x.completed && x.championId > 0) || {}).championId || p.championPickIntent || 0, certo = p.championId > 0 && (fim || !l.length || l.some((x) => x.completed)); return id > 0 && (certo || !banido.includes(id)) ? { id, nome: nome(id), certo } : null; };
      const meu = ver(eu), al = s.myTeam.filter((p) => p !== eu).map(ver).filter(Boolean), ini = s.theirTeam.map(ver).filter(Boolean), certos = (l) => l.filter((x) => x.certo).map((x) => x.nome);
      return { cliente: true, selecao: { meuPrevia: !!meu && !meu.certo, previas: [...al, ...ini].filter((x) => !x.certo).map((x) => x.nome), aliadosCertos: certos(al), inimigosCertos: certos(ini), fechado: fechado && eu.championId > 0, aram: !!s.benchEnabled, meuId: meu ? meu.id : 0, feiticos: [eu.spell1Id || 0, eu.spell2Id || 0], podeConfirmar: (s.actions || []).flat().some((x) => x.actorCellId === s.localPlayerCellId && x.type === 'pick' && x.isInProgress && !x.completed) && !!meu, banindo: (s.actions || []).flat().some((x) => x.actorCellId === s.localPlayerCellId && x.type === 'ban' && x.isInProgress), banidos: [...((s.bans || {}).myTeamBans || []), ...((s.bans || {}).theirTeamBans || [])].filter((x) => x > 0).map(nome).filter(Boolean), meu: meu ? meu.nome : null, posicao: eu.assignedPosition || '', aliados: al.map((x) => x.nome), inimigos: ini.map((x) => x.nome) } };
    } catch { return { cliente: true }; }
  }
}
module.exports = { Selecao, acesso, doRiot };
