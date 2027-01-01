'use strict';
/* Análise de uma partida que já terminou, sempre no mesmo formato: pilares, o que foi bem, o que melhorar, começo/meio/fim, duelo da rota e foco da próxima.
 * Só contas sobre o histórico que o próprio cliente mostra. O resultado guarda campeões e números, nunca o nome de outro jogador. */
const dc = (n, c = 1) => Number(n).toFixed(c).replace('.', ','), mil = (n) => Math.round(Math.abs(n)).toLocaleString('pt-BR'), lim = (n) => Math.max(0, Math.min(100, Math.round(n))), qt = (n, um, mais) => `${n} ${n === 1 ? um : mais}`, pct = (n) => Math.round(n * 100) + '%';
const ALVO = { farm: { top: 7, jungle: 6, mid: 7.5, adc: 8 }, visao: { support: 2, jungle: 1 }, dano: { support: .1, jungle: .17, top: .22, mid: .26, adc: .27 } };
const NOMES = { farm: 'Farm', lutas: 'Lutas', vida: 'Sobrevivência', dano: 'Dano', visao: 'Visão' };
const FOCO = {
  farm: { t: 'Não perder leva', como: (x) => (x.pos === 'jungle' ? 'Limpe um campo entre cada tentativa de ajudar uma rota. Selva vazia é ouro parado.' : 'Depois de cada luta ou volta à base, pegue a leva mais próxima antes de andar pelo mapa.') },
  lutas: { t: 'Chegar junto do time', como: (x) => (x.pos === 'top' ? 'Guarde o teleporte para dragão e barão, e desça quando o objetivo estiver para nascer.' : 'Trinta segundos antes de um objetivo, largue o que estiver fazendo e vá para perto do time.') },
  vida: { t: 'Morrer menos', como: () => 'Antes de avançar, conte quantos inimigos aparecem no mapa. Se faltarem dois ou mais, recue.' },
  dano: { t: 'Bater mais nas lutas', como: (x) => (x.longe ? 'Ataque quem estiver ao seu alcance, mesmo que seja o tanque, e ande entre os ataques.' : 'Espere o inimigo gastar o controle principal e entre depois. Viver mais tempo na luta é mais dano.') },
  visao: { t: 'Enxergar mais', como: (x) => (x.pos === 'support' ? 'Limpe e coloque visão um minuto antes de cada objetivo.' : 'Compre uma sentinela de controle em cada volta à base e use o amuleto sempre que carregar.') },
};
// O adversário da mesma rota. Sem certeza de quem é, não compara.
function rivalDe(times, eu) { if (!eu || !eu.pos) return null; const mesmo = (t) => t.jogadores.filter((j) => j.pos === eu.pos), a = times.filter((t) => t.meu).flatMap(mesmo), b = times.filter((t) => !t.meu).flatMap(mesmo); return a.length === 1 && b.length === 1 ? b[0] : null; }
const perto = (pts, s) => pts.reduce((a, b) => (Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a));

function analisarPartida(x, d, { campeao = () => null, normal = null } = {}) {
  const min = Math.max(1, x.seg / 60), rift = x.mapa === 11, nome = (id) => (campeao(id) || {}).nome || id, c = campeao(x.campeao) || {}, [k, m, a] = x.kda, eu = d && d.times.flatMap((t) => t.jogadores).find((j) => j.eu), meu = d && d.times.find((t) => t.meu), pos = rift ? x.pos || (eu && eu.pos) || null : null, sup = pos === 'support', info = { pos, longe: c.alcance === 'longe' }, pil = [];
  const por = (id, v, texto, ref) => pil.push({ id, nome: NOMES[id], v: lim(v), texto, ref: ref || null });
  if (rift && !sup) por('farm', x.csMin / (ALVO.farm[pos] || 7) * 85, `${dc(x.csMin)} por minuto`, normal && `seu normal: ${dc(normal.farm)}`);
  if (eu && meu) por('lutas', eu.part / (pos === 'top' ? .5 : .6) * 80, `${pct(eu.part)} dos abates do time`);
  const m10 = m / (min / 10); por('vida', (rift ? 115 : 130) - m10 * (rift ? 30 : 13), qt(m, 'morte', 'mortes'), `${dc(m10)} a cada 10 min`);
  let parte = null; if (eu && meu) { const t = meu.jogadores.reduce((s, j) => s + j.dano, 0); parte = t ? eu.dano / t : 0; por('dano', parte / (rift ? ALVO.dano[pos] || .2 : .2) * 75, `${pct(parte)} do dano do time`, `${mil(eu.dano)} no total`); }
  if (rift && x.visaoMin != null) por('visao', x.visaoMin / (ALVO.visao[pos] || .75) * 80, `${dc(x.visaoMin)} por minuto`, normal && normal.visao != null && `seu normal: ${dc(normal.visao)}`);

  const pts = (d && d.linha && d.linha.pontos) || [], lutas = (d && d.linha && d.linha.lutas) || [], fim = pts[pts.length - 1], pico = pts.length ? pts.reduce((p, q) => (q.d > p.d ? q : p)) : null, fundo = pts.length ? pts.reduce((p, q) => (q.d < p.d ? q : p)) : null, rel = (s) => `${Math.floor(s / 60)} min`;
  const bem = [], mal = [], B = (peso, t, p) => bem.push({ peso, t, p }), M = (peso, t, p, foco) => mal.push({ peso, t, p, foco }), P = Object.fromEntries(pil.map((p) => [p.id, p])), dif = (n, u) => (Math.abs(n) < .05 ? 'igual ao seu normal' : `${dc(Math.abs(n))} ${n > 0 ? 'acima' : 'abaixo'} do seu normal${u || ''}`);
  // Pilares fortes e fracos
  if (P.farm) { const n = normal && x.csMin - normal.farm, r = n == null ? '' : `, ${dif(n)}`; if (P.farm.v >= 75) B(P.farm.v, 'Farm em dia', `Você fez ${dc(x.csMin)} por minuto${r}.`); else if (P.farm.v < 62) M(100 - P.farm.v, 'Farm abaixo do ideal', `Foram ${dc(x.csMin)} por minuto${r}. Chegar a ${dc(ALVO.farm[pos] || 7)} daria perto de ${mil(Math.max(0, (ALVO.farm[pos] || 7) - x.csMin) * min * 20)} de ouro a mais.`, 'farm'); }
  if (P.lutas) { if (P.lutas.v >= 80) B(P.lutas.v, 'Presente nas lutas', `Você participou de ${pct(eu.part)} dos abates do seu time.`); else if (P.lutas.v < 55) M(95 - P.lutas.v, 'Longe das lutas', `Você esteve em só ${pct(eu.part)} dos abates do time.`, 'lutas'); }
  if (P.vida.v >= 75) B(P.vida.v + (m ? 0 : 15), m ? 'Morreu pouco' : 'Nenhuma morte', m ? `Só ${qt(m, 'morte', 'mortes')} em ${Math.round(min)} minutos.` : `Você passou ${Math.round(min)} minutos sem morrer.`); else if (P.vida.v < 50) M(110 - P.vida.v, 'Mortes demais', `Foram ${m} mortes, uma a cada ${dc(min / m)} minutos.`, 'vida');
  if (P.dano) { if (P.dano.v >= 82) B(P.dano.v, 'Muito dano', `Você fez ${pct(parte)} do dano do time em campeões.`); else if (P.dano.v < 50 && !sup && !(c.papeis || []).includes('tank')) M(92 - P.dano.v, 'Pouco dano nas lutas', `Só ${pct(parte)} do dano do time foi seu.`, 'dano'); }
  if (P.visao) { if (P.visao.v >= 85) B(P.visao.v - 12, 'Boa visão', `${dc(x.visaoMin)} de placar de visão por minuto.`); else if (P.visao.v < 50) M((sup ? 105 : 82) - P.visao.v, 'Pouca visão', `${dc(x.visaoMin)} de placar de visão por minuto${eu && !eu.sentinelas ? ', e nenhuma sentinela de controle comprada' : ''}.`, 'visao'); }
  // A história da partida
  if (pico && fim && !x.venceu && pico.d >= 2500) M(72, 'A vantagem escapou', `Seu time chegou a ter ${mil(pico.d)} de ouro a mais, aos ${rel(pico.s)}. Com vantagem, leve torres e objetivos antes de procurar luta.`, 'lutas');
  if (fundo && x.venceu && fundo.d <= -2500) B(88, 'Virada', `Seu time esteve ${mil(fundo.d)} de ouro atrás, aos ${rel(fundo.s)}, e venceu.`);
  const mortes = lutas.filter((l) => l.morte), cedo = mortes.filter((l) => l.s < 840), algoz = Object.entries(mortes.reduce((o, l) => (l.outro ? { ...o, [l.outro]: (o[l.outro] || 0) + 1 } : o), {})).sort((p, q) => q[1] - p[1])[0];
  if (rift && cedo.length >= 3) M(70, 'Começo arriscado', `${cedo.length} das suas ${m} mortes foram antes dos 14 minutos.`, 'vida'); if (algoz && algoz[1] >= 3) M(64, `${nome(algoz[0])} te pegou ${algoz[1]} vezes`, 'Quando esse campeão sumir do mapa, jogue mais recuado.', 'vida');
  // Duelo da rota
  let duelo = null; const rv = d && rift ? rivalDe(d.times, eu) : null; if (rv) {
    const L = (n, p, q, f = mil, menor = false) => ({ n, eu: f(p), ele: f(q), v: p === q ? 0 : (p > q) !== menor ? 1 : -1, parte: p + q ? Math.round(p / (p + q) * 100) : 50 }), q14 = pts.length && fim.s >= 780 && pts.some((p) => p.r != null) ? perto(pts.filter((p) => p.r != null), 840) : null;
    duelo = { campeao: rv.campeao, linhas: [L('Abates', k, rv.kda[0]), L('Mortes', m, rv.kda[1], mil, true), L('Ouro', eu.ouro, rv.ouro), ...(sup ? [] : [L('Farm', eu.cs, rv.cs)]), L('Dano', eu.dano, rv.dano), ...(eu.visao || rv.visao ? [L('Visão', eu.visao, rv.visao)] : [])], aos14: q14 ? q14.r : null };
    if (q14) { if (q14.r >= 500) B(78, 'Ganhou a rota', `Aos 14 minutos você tinha ${mil(q14.r)} de ouro a mais que ${nome(rv.campeao)}.`); else if (q14.r <= -500) M(60, 'Rota difícil', `Aos 14 minutos ${nome(rv.campeao)} tinha ${mil(q14.r)} de ouro a mais que você.`, P.farm && P.farm.v < 75 ? 'farm' : 'vida'); }
  }
  if (!bem.length) { const p = [...pil].sort((p, q) => q.v - p.v)[0]; if (p && p.v >= 40) B(1, `Seu melhor número: ${p.nome.toLowerCase()}`, `${p.texto[0].toUpperCase()}${p.texto.slice(1)}.`); }
  // Começo, meio e fim
  const fases = pts.length < 4 ? [] : [['Começo', 0, 840], ['Meio', 840, 1500], ['Fim', 1500, 1e9]].filter(([, de]) => de < fim.s - 60).map(([n, de, ate]) => { const p = perto(pts, de), q = perto(pts, Math.min(ate, fim.s)), g = q.d - p.d, l = lutas.filter((z) => z.s >= de && z.s < ate), mo = l.filter((z) => z.morte).length, ab = l.length - mo; return { n, quando: ate > 9999 ? `depois dos ${de / 60} min` : `${de / 60} a ${Math.round(Math.min(ate, fim.s) / 60)} min`, ouro: Math.round(g), abates: ab, mortes: mo, texto: Math.abs(g) < 500 ? 'Jogo parelho.' : g > 0 ? `Seu time abriu ${mil(g)} de ouro.` : `O time deles abriu ${mil(g)} de ouro.` }; });
  const ord = (l, n) => l.sort((p, q) => q.peso - p.peso).slice(0, n).map(({ peso, ...r }) => r), ruins = ord(mal, 3), bons = ord(bem, 3);
  const nota = eu ? eu.nota : null, alta = nota != null && nota >= 6.5, baixa = nota != null && nota < 4.5, titulo = x.venceu ? (nota == null ? 'Vitória' : alta ? 'Vitória com grande partida sua' : baixa ? 'O time venceu, e você pode render mais' : 'Vitória com uma partida sólida') : pico && pico.d >= 2500 ? 'Derrota de virada' : alta ? 'Derrota, mas você jogou bem' : baixa ? 'Derrota difícil, com lições claras' : nota == null ? 'Derrota' : 'Derrota por detalhes';
  // Sempre há um foco: sem erro claro, o pilar mais baixo.
  const ids = [...new Set([...ruins.map((r) => r.foco), ...pil.filter((p) => !(p.id === 'dano' && (sup || (c.papeis || []).includes('tank')))).sort((p, q) => p.v - q.v).map((p) => p.id)])].slice(0, ruins.length > 1 ? 2 : 1), focos = ids.map((id) => ({ id, t: FOCO[id].t, como: FOCO[id].como(info) }));
  const voz = [`${titulo}. ${nome(x.campeao)}, ${qt(k, 'abate', 'abates')}, ${qt(m, 'morte', 'mortes')} e ${qt(a, 'assistência', 'assistências')}${nota == null ? '' : `, nota ${dc(nota)}`}.`, bons[0] && `O que foi bem: ${bons[0].p}`, ruins[0] && `O que melhorar: ${ruins[0].p}`, focos[0] && `Na próxima: ${focos[0].como}`].filter(Boolean).join(' ').replace(/(\d)\.(\d{3})/g, '$1$2');
  return { id: x.id, v: 1, campeao: x.campeao, nome: nome(x.campeao), venceu: x.venceu, fila: x.fila, quando: x.quando, seg: x.seg, mapa: x.mapa, pos, kda: x.kda, itens: x.itens, nota, medalhas: d ? d.medalhas : [], titulo, pilares: pil, bem: bons, melhorar: ruins, fases, duelo, focos, voz, pontos: pts.map((p) => ({ s: p.s, d: p.d, cs: p.cs })), parcial: !d };
}
// O que se repete nas últimas partidas.
function padrao(l) {
  if (l.length < 2) return null; const pil = Object.keys(NOMES).map((id) => { const v = l.map((a) => (a.pilares.find((p) => p.id === id) || {}).v).filter((v) => v != null); return v.length * 2 > l.length ? { id, nome: NOMES[id], v: Math.round(v.reduce((s, x) => s + x, 0) / v.length), vs: v } : null; }).filter(Boolean), v = l.filter((a) => a.venceu).length, com = l.filter((a) => a.nota != null);
  const conta = (f) => Object.entries(l.flatMap((a) => [...new Set(f(a))]).reduce((o, id) => ({ ...o, [id]: (o[id] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1] || pil.findIndex((p) => p.id === a[0]) - pil.findIndex((p) => p.id === b[0]))[0], ruim = conta((a) => a.melhorar.map((m) => m.foco)), forte = [...pil].sort((a, b) => b.v - a.v)[0], fraco = [...pil].sort((a, b) => a.v - b.v)[0], foco = ruim && ruim[1] >= 2 ? ruim[0] : fraco && fraco.id;
  const FORTE = { farm: 'o seu farm', lutas: 'a sua presença nas lutas', vida: 'morrer pouco', dano: 'o seu dano', visao: 'a sua visão' }, FRACO = { farm: 'o farm ficou abaixo do ideal', lutas: 'você ficou longe das lutas ou a vantagem escapou', vida: 'as mortes pesaram', dano: 'faltou dano nas lutas', visao: 'faltou visão' };
  const ult = l.find((a) => a.focos.some((f) => f.id === foco)), texto = [`${v} ${v === 1 ? 'vitória' : 'vitórias'} em ${l.length} partidas.`, forte && forte.v >= 60 && `Seu ponto forte é ${FORTE[forte.id]}.`, ruim && ruim[1] >= 2 && `Em ${ruim[1]} das ${l.length}, ${FRACO[ruim[0]]}.`].filter(Boolean).join(' ');
  return { n: l.length, v, nota: com.length ? +(com.reduce((s, a) => s + a.nota, 0) / com.length).toFixed(1) : null, pilares: pil, texto, foco: foco ? { id: foco, t: FOCO[foco].t, como: ult ? ult.focos.find((f) => f.id === foco).como : FOCO[foco].como({}) } : null };
}
module.exports = { analisarPartida, padrao, rivalDe, NOMES };
