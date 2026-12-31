'use strict';
// Converte o item.json do Data Dragon no formato do motor. Os números vêm do texto em inglês
// (rótulos estáveis) e os nomes do arquivo em português.
const RE = [
  ['ad', /^([\d.]+) Attack Damage$/], ['ap', /^([\d.]+) Ability Power$/], ['as', /^([\d.]+)% Attack Speed$/],
  ['crit', /^([\d.]+)% Critical Strike Chance$/], ['critDano', /^([\d.]+)% Critical Strike Damage$/],
  ['vida', /^([\d.]+) Health$/], ['armadura', /^([\d.]+) Armor$/], ['rm', /^([\d.]+) Magic Resist$/],
  ['haste', /^([\d.]+) Ability Haste$/], ['letalidade', /^([\d.]+) Lethality$/], ['penA', /^([\d.]+)% Armor Penetration$/],
  ['penMF', /^([\d.]+) Magic Penetration$/], ['penM', /^([\d.]+)% Magic Penetration$/], ['mana', /^([\d.]+) Mana$/],
  ['roubo', /^([\d.]+)% (?:Life Steal|Omnivamp)$/], ['ms', /^([\d.]+)% Move Speed$/], ['tenacidade', /^([\d.]+)% Tenacity$/],
  ['curaEscudo', /^([\d.]+)% Heal and Shield Power$/], ['regenMana', /^([\d.]+)% Base Mana Regen$/],
];
const ARAM = new Set([2051, 3112, 3177, 3184]);

function stats(desc) {
  const m = /<stats>([\s\S]*?)<\/stats>/.exec(desc || '');
  const s = {};
  if (!m) return s;
  for (const linha of m[1].split(/<br\s*\/?>/)) {
    const t = linha.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    for (const [k, re] of RE) { const r = re.exec(t); if (r) s[k] = (s[k] || 0) + Number(r[1]); }
  }
  return s;
}

function lerItens(en, pt, grupos = {}) {
  const itens = {};
  for (const [id, e] of Object.entries(en)) {
    const n = Number(id);
    if (n >= 10000 || !e.maps || !e.maps['11'] || !e.name || e.requiredChampion || e.requiredAlly) continue;
    const tags = e.tags || [];
    const s = stats(e.description);
    const bota = tags.includes('Boots');
    const naLoja = e.inStore !== false && !!e.gold.purchasable && !ARAM.has(n);
    itens[n] = {
      id: n, nome: (pt[id] || e).name.replace(/<[^>]+>/g, ''), preco: e.gold.total, montagem: e.gold.base,
      de: (e.from || []).map(Number), stats: s, bota, consumivel: !!e.consumed || tags.includes('Consumable'),
      amuleto: tags.includes('Trinket'), grupos: grupos[id] || [],
      final: naLoja && !bota && e.gold.total >= 2100 && !(e.into || []).some((x) => en[x] && en[x].maps['11'] && Number(x) < 10000 && en[x].gold.purchasable),
      naLoja,
    };
  }
  return itens;
}
module.exports = { lerItens };
