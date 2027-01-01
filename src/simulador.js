'use strict';
// Partida de demonstração: gera o mesmo formato da API local do LoL, para ver o app funcionando sem abrir o jogo.
const J = (nome, campeao, team, position, plano) => ({ nome, campeao, team, position, plano });
const EU = 'Você';
// plano: [segundo, item]. O time deles vira um time de tanques com cura, para a build ter de mudar.
const TIME = [
  J(EU, 'Ahri', 'ORDER', 'MIDDLE', []),
  J('Aliado 1', 'Darius', 'ORDER', 'TOP', [[30, 1055], [420, 1001], [780, 3142]]), J('Aliado 2', 'LeeSin', 'ORDER', 'JUNGLE', [[30, 1101], [600, 6692]]),
  J('Aliado 3', 'Jinx', 'ORDER', 'BOTTOM', [[30, 1055], [700, 3031]]), J('Aliado 4', 'Nautilus', 'ORDER', 'UTILITY', [[30, 3866], [800, 3190]]),
  J('Rival 1', 'Ornn', 'CHAOS', 'TOP', [[30, 1054], [360, 3111], [620, 3084], [1050, 2504], [1500, 4401]]), J('Rival 2', 'Zac', 'CHAOS', 'JUNGLE', [[30, 1101], [650, 3084], [1100, 3065], [1550, 4401]]),
  J('Rival 3', 'Vladimir', 'CHAOS', 'MIDDLE', [[30, 1056], [560, 4629], [1150, 3089]]), J('Rival 4', 'Samira', 'CHAOS', 'BOTTOM', [[30, 1055], [690, 6676], [1180, 3031], [1650, 3072]]), J('Rival 5', 'Soraka', 'CHAOS', 'UTILITY', [[30, 3866], [760, 6617], [1300, 3107]]),
];
const EV = [[95, 'ChampionKill', { KillerName: EU, VictimName: 'Rival 3' }], [392, 'DragonKill', { DragonType: 'Fire', KillerName: 'Aliado 2' }], [520, 'HordeKill', { KillerName: 'Rival 2' }], [524, 'HordeKill', { KillerName: 'Rival 2' }], [528, 'HordeKill', { KillerName: 'Rival 2' }], [735, 'DragonKill', { DragonType: 'Water', KillerName: 'Rival 2' }], [980, 'HeraldKill', { KillerName: 'Aliado 1' }], [1085, 'DragonKill', { DragonType: 'Hextech', KillerName: 'Aliado 2' }], [1420, 'DragonKill', { DragonType: 'Hextech', KillerName: 'Aliado 2' }], [1530, 'InhibKilled', { InhibKilled: 'Barracks_T2_C1', KillerName: EU }], [1490, 'BaronKill', { KillerName: 'Aliado 2' }], [1790, 'DragonKill', { DragonType: 'Hextech', KillerName: 'Aliado 2' }]];
const ABATES = [95, 610, 905, 1330, 1600], MORTES = [455, 1210];
const CAMPO = [90, 80, 72, 75, 90, 85];
class Simulador {
  constructor(motor, selva = false) { this.selva = selva; this.time = selva ? TIME.map((j) => (j.nome === EU ? { ...j, campeao: 'LeeSin', position: 'JUNGLE' } : j.campeao === 'LeeSin' ? { ...j, campeao: 'Ahri', position: 'MIDDLE', plano: [[30, 1056], [640, 6655]] } : j)) : TIME; if (selva) this.proxCampo = 78; this.motor = motor; this.seg = 0; this.itens = [selva ? 1101 : 1056]; this.ouro = 0; this.renda = 0; this.fim = 1860; }
  avancar(s) { for (let i = 0; i < s; i++) { this.seg++; if (this.selva) { this.ouro += 2; if (this.pinga && this.pinga.length && this.seg % 3 === 0) this.ouro += this.pinga.shift(); /* Krugs: o ouro vem em pedaços */ if (this.seg >= this.proxCampo) { const v = CAMPO[this.k = ((this.k ?? -1) + 1) % CAMPO.length]; if (this.k === 5) this.pinga = [15, 15, 14, 14, 14, 13]; else this.ouro += v; this.proxCampo = this.seg + 21 + (this.k === 5 ? 45 : 0); } } else if (this.seg > 90) this.ouro += 7.4; if (ABATES.includes(this.seg)) this.ouro += 300; } }
  // Compra seguindo a recomendação a cada "volta à base", como uma pessoa faria.
  comprar(rec) {
    if (!rec || !rec.proximo || this.seg < 120 || this.seg - (this.volta || 0) < 140) return; this.volta = this.seg; const tira = (i) => { const usa = this.motor.pecasUsadas(i, this.itens); for (const u of usa) this.itens.splice(this.itens.indexOf(u), 1); this.itens.push(i.id); };
    const vd = rec.proximo.compra.vender; if (vd) { this.itens.splice(this.itens.indexOf(vd.id), 1); this.ouro += vd.volta; return; }
    const lista = [...(rec.bota && rec.bota.agora && rec.bota.compra.fecha ? [{ id: rec.bota.id, preco: rec.bota.compra.falta }] : []), ...rec.proximo.compra.agora];
    for (const c of lista) if (c.preco <= this.ouro && this.itens.length < 7) { this.ouro -= c.preco; tira(this.motor.item(c.id)); }
  }
  habil(nivel, t) { // sobe na ordem do patch, com alguns segundos de atraso, como uma pessoa
    const b = this.motor.builds.de(this.selva ? 'LeeSin' : 'Ahri', this.selva ? 'JUNGLE' : 'MIDDLE'), o = ((b && b.ordem) || 'QWEQQRQWQWRWWEE') + 'REE', n = Math.max(0, nivel - ((t - 60) % 95 < 20 ? 1 : 0)), h = { Q: 0, W: 0, E: 0, R: 0 }; for (const k of o.slice(0, n)) h[k]++; return Object.fromEntries(Object.entries(h).map(([k, abilityLevel]) => [k, { abilityLevel }]));
  }
  dados() {
    const t = this.seg, nivel = Math.min(18, 1 + Math.floor(Math.max(0, t - 60) / 95)), item = (id, slot) => ({ itemID: id, count: 1, slot, displayName: (this.motor.item(id) || {}).nome || '', price: (this.motor.item(id) || {}).preco || 0 });
    const k = ABATES.filter((x) => x <= t).length, m = MORTES.filter((x) => x <= t).length, morto = MORTES.some((x) => t >= x && t < x + 25);
    const est = this.motor.meus({ campeao: this.selva ? 'LeeSin' : 'Ahri', nivel, itens: this.itens });
    return {
      activePlayer: { abilities: this.habil(nivel, t), riotIdGameName: EU, currentGold: this.ouro, level: nivel, championStats: { attackDamage: est.ad, abilityPower: est.ap, attackSpeed: est.as, critChance: 0, abilityHaste: est.haste, physicalLethality: 0, armorPenetrationPercent: 1, magicPenetrationFlat: est.penMF, magicPenetrationPercent: 1 - est.penM / 100, maxHealth: est.vida, currentHealth: est.vida * (morto ? 0 : .8), armor: est.armadura, magicResist: est.rm } },
      allPlayers: this.time.map((j, n) => ({ riotIdGameName: j.nome, championName: j.campeao, rawChampionName: 'game_character_displayname_' + j.campeao, team: j.team, position: j.position, level: j.nome === EU ? nivel : Math.max(1, nivel - (j.position === 'UTILITY' ? 2 : 0)), isDead: j.nome === EU && morto,
        items: (j.nome === EU ? this.itens : j.plano.filter((x) => x[0] <= t).map((x) => x[1])).map(item), scores: j.nome === EU ? { kills: k, deaths: m, assists: Math.floor(t / 300), creepScore: Math.floor(Math.max(0, t - 95) / 60 * (t < 900 ? 6.8 : 7.3)), wardScore: t / 90 } : { kills: Math.floor(t / (260 + n * 70) * (j.nome === 'Rival 4' ? 2.1 : 1)), deaths: Math.floor(t / (330 + n * 30)), assists: Math.floor(t / 280), creepScore: Math.floor(t / 60 * (j.position === 'UTILITY' ? 1 : 6)) } })),
      events: { Events: EV.filter((e) => e[0] <= t).map((e, i) => ({ EventID: i, EventName: e[1], EventTime: e[0], ...e[2] })) }, gameData: { gameMode: 'CLASSIC', gameTime: t, mapNumber: 11 },
    };
  }
}
module.exports = { Simulador };
