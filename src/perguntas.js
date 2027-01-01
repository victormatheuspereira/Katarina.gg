'use strict';
// Perguntas por voz ou texto. O básico é respondido no próprio computador; o resto vai para a IA, se houver chave.
const { dezena, falado } = require('./coach'); const { perfil } = require('./perfil'); const { NOMES } = require('./selva');
const sem = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function local(texto, rec, objetivos, motor, selva) {
  const t = sem(texto); if (!rec) return 'Entra numa partida que eu te ajudo com os itens.';
  const x = rec.proximo, tm = rec.time;
  if (/\b(ap|ad)\b.*\b(ap|ad)\b|de (ap|ad)\b/.test(t)) return `${rec.flexivel ? `Vai de ${falado(rec.sugerida)}` : `${rec.campeao} é ${falado(rec.rota)}`}${rec.motivosRota[0] ? ', porque ' + rec.motivosRota[0] : ''}.`;
  if (selva && /campo|selva|jungle|rota|camp/.test(t)) return `Agora ${NOMES[selva.rota[0]]}, depois ${selva.rota.slice(1).map((k) => NOMES[k]).join(' e ')}.`;
  if (selva) for (const [re, id] of [[/azul|blue/, 'azul'], [/vermelho|red\b/, 'vermelho'], [/gromp/, 'gromp'], [/lobo/, 'lobos'], [/raptor|galinha/, 'raptores'], [/krug|pedra/, 'krugs']]) if (re.test(t)) { const c = selva.pontos.find((k) => k.id === id); return c.vivo ? `${c.nome} já está lá.` : `${c.nome} volta em ${dezena(c.em)}.`; }
  const junto = (z) => sem(z).replace(/[^a-z0-9]/g, ''); const citado = tm.jogadores.find((j) => junto(t).includes(junto(j.nome))); if (citado && !/item|build/.test(t)) return perfil(motor.campeao(citado.id), citado, tm);
  if (/perfil|quem sao|como jog/.test(t)) return tm.jogadores.slice().sort((a, b) => b.peso - a.peso).slice(0, 2).map((j) => perfil(motor.campeao(j.id), j, tm)).join(' ');
  if (/\bbota/.test(t)) return rec.bota ? `${rec.bota.nome}, porque ${rec.bota.motivo}.` : 'Sua bota já está resolvida.';
  for (const [re, id] of [[/anciao/, 'anciao'], [/dragao|drake/, 'dragao'], [/barao|baron/, 'barao'], [/arauto/, 'arauto'], [/larva/, 'larvas']]) if (re.test(t)) { const o = (objetivos || []).find((k) => k.id === id); return o ? (o.vivo ? `${o.nome} já está vivo.` : `${o.nome} em ${dezena(o.em)}.`) : 'Esse objetivo não vai nascer agora.'; }
  if (/depois|seguinte/.test(t) && /item|build|fac|compr/.test(t) && rec.depois.length) return `Depois vem ${rec.depois.slice(0, 2).map((k) => k.nome).join(' e ')}.`;
  if (/por ?que/.test(t) && x) return x.motivos[0] ? `${x.nome} ${x.motivos[0]}.` : `${x.nome} está na build que mais funciona de ${rec.campeao} neste patch.`;
  if (/perigo|forte|ameaca|medo|cuidado|focar|foco/.test(t) && tm.maior) return `Quem mais ameaça é ${tm.maior.nome}, com dano ${tm.maior.mag >= .5 ? 'mágico' : 'físico'}.`;
  if (/tanque/.test(t)) return tm.tanques.length ? `Os tanques deles são ${tm.tanques.slice(0, 3).join(', ')}.` : 'Eles não têm tanque.';
  if (/time deles|outro time|inimigo/.test(t)) return `${Math.round(tm.magico * 100)} por cento do dano deles é mágico. ${tm.maior ? `O mais forte agora é ${tm.maior.nome}.` : ''}`;
  if (/item|build|compr|fac|fecho|agora/.test(t) && x) { const a = x.compra.agora[0]; return x.compra.fecha ? `Fecha ${x.nome}, você já tem o ouro.` : `${x.nome}${x.motivos[0] ? ', que ' + x.motivos[0] : ''}. ${a ? `Agora dá para comprar ${a.nome}.` : `Faltam ${x.compra.falta} de ouro.`}`; }
  return null;
}
const API = 'https://api.groq.com/openai/v1';
async function ia(texto, rec, chave, tom, modo) {
  const estado = rec && { campeao: rec.campeao, rota: rec.rota, item_recomendado: rec.proximo && { nome: rec.proximo.nome, motivos: rec.proximo.motivos }, depois: rec.depois.map((x) => x.nome), fechados: rec.fechados.map((x) => x.nome), inimigos: rec.time.jogadores.map((j) => ({ campeao: j.nome, kda: j.kda, nivel: j.nivel })), dano_magico_deles: rec.time.magico };
  const r = await fetch(API + '/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + chave, 'content-type': 'application/json' }, signal: AbortSignal.timeout(15000), body: JSON.stringify({ model: 'openai/gpt-oss-120b', max_tokens: 400, temperature: .4, messages: [{ role: 'system', content: `Você é coach de League of Legends e fala português do Brasil${modo ? `, no papel de ${modo}` : ''}${tom === 'leve' ? ', com humor leve' : ''}. Responda em uma ou duas frases curtas, para serem ouvidas durante a partida. Use só os dados enviados; para itens, siga o item recomendado. Se não souber, diga.` }, { role: 'user', content: JSON.stringify(estado) + '\n\nPergunta: ' + texto }] }) });
  if (!r.ok) throw new Error(r.status === 401 ? 'A chave da Groq não foi aceita.' : 'A I.A não respondeu agora.'); return (await r.json()).choices[0].message.content.trim();
}
module.exports = { local, ia };
