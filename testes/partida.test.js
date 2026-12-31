'use strict'; // Avisos da partida, voz da ElevenLabs e atualização automática, sem internet
const { test } = require('node:test'), ok = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), zlib = require('zlib');
const { Coach } = require('../src/coach'), { Motor } = require('../src/motor'), { Builds } = require('../src/builds'), { resumir } = require('../src/leitura');
const m = new Motor(require('../dados/catalogo.json'), new Builds(require('../dados/builds.json')));
const J = (n, c, t, pos, x = {}) => ({ riotIdGameName: n, summonerName: n + '#BR1', championName: c, rawChampionName: 'game_character_displayname_' + c, team: t, position: pos, level: 6, isDead: false, items: [], scores: { kills: 0, deaths: 0, assists: 0, creepScore: 60, wardScore: 3 }, ...x });
const jogo = (t, ev = [], eu = {}) => resumir({ activePlayer: { riotIdGameName: 'Teste', currentGold: 200, championStats: { maxHealth: 900, currentHealth: 900 } }, allPlayers: [J('Teste', 'Ahri', 'ORDER', 'MIDDLE', eu), J('Amigo', 'Garen', 'ORDER', 'TOP'), J('Zed Bot', 'Zed', 'CHAOS', 'MIDDLE'), J('Lux Bot', 'Lux', 'CHAOS', 'UTILITY'), J('Vi Bot', 'Vi', 'CHAOS', 'JUNGLE')], events: { Events: ev }, gameData: { gameMode: 'CLASSIC', gameTime: t, mapNumber: 11 } });
function rodar(ate, eventos, eu = () => ({})) { const c = new Coach(m, { tom: 'serio', voz: 'dora', modulos: {} }), f = []; for (let t = 1; t <= ate; t++) f.push(...c.passo(jogo(t, eventos.filter((e) => e.EventTime <= t), eu(t))).falas); return f; }
test('olhar o mapa: a cada 30 segundos, com 5 frases que se revezam', () => {
  const l = rodar(600, []).filter((f) => f.tipo === 'mapa'), d = l.slice(1).map((f, i) => f.seg - l[i].seg); ok.ok(l.length >= 15, 'vezes: ' + l.length); ok.ok(d.every((x) => x >= 30 && x <= 48), 'intervalos: ' + d); ok.equal(new Set(l.map((f) => f.texto)).size, 5); ok.ok(l.every((f, i) => !i || f.texto !== l[i - 1].texto));
});
test('larvas do outro time: avisa na hora, uma por uma', () => {
  const l = rodar(560, [500, 512, 524].map((t, i) => ({ EventID: i, EventName: 'HordeKill', EventTime: t, KillerName: 'Vi Bot' }))).filter((f) => f.tipo === 'inimigo_obj'); ok.equal(l.length, 3); ok.match(l[0].texto, /primeira larva. Faltam duas, corre que dá tempo de fazer as próximas/); ok.ok(l[0].seg - 500 <= 4, 'demorou ' + (l[0].seg - 500)); ok.match(l[1].texto, /mais uma/); ok.match(l[2].texto, /três larvas/);
});
test('larvas nossas ou divididas: diz quantas faltam', () => {
  const fala = (quem) => rodar(560, quem.map((k, i) => ({ EventID: i, EventName: 'HordeKill', EventTime: 500 + i * 12, KillerName: k }))).filter((f) => /larva/i.test(f.texto) && /_obj/.test(f.tipo)).map((f) => f.texto);
  const n = fala(['Amigo', 'Amigo', 'Amigo']); ok.match(n[0], /primeira larva é nossa! Faltam duas/); ok.match(n[1], /Mais uma larva nossa! Falta só uma/); ok.match(n[2], /Larvas feitas/);
  const m = fala(['Vi Bot', 'Amigo', 'Vi Bot']); ok.match(m[0], /Faltam duas/); ok.match(m[1], /Essa larva é nossa! Falta só uma/); ok.match(m[2], /última larva/);
});
test('dragão, Barão e torre: diz de quem foi, com qualquer forma do nome', () => {
  const l = rodar(1700, [{ EventID: 0, EventName: 'DragonKill', DragonType: 'Fire', EventTime: 400, KillerName: 'Vi Bot#BR1' }, { EventID: 1, EventName: 'DragonKill', DragonType: 'Air', EventTime: 800, KillerName: 'Amigo' }, { EventID: 2, EventName: 'TurretKilled', TurretKilled: 'Turret_T1_L_03_A', EventTime: 1000, KillerName: 'Minion_T2' }, { EventID: 3, EventName: 'BaronKill', EventTime: 1650, KillerName: 'Zed Bot' }]).map((f) => f.texto);
  ok.ok(l.some((x) => /inimigo fez o primeiro dragão/.test(x))); ok.ok(l.some((x) => /dragão é nosso/.test(x))); ok.ok(l.some((x) => /derrubou uma torre sua/.test(x))); ok.ok(l.some((x) => /inimigo fez o Barão/.test(x)));
});
test('evento de quem não sei não vira palpite', () => { const l = rodar(520, [{ EventID: 0, EventName: 'HordeKill', EventTime: 500, KillerName: 'Alguem' }]); ok.ok(!l.some((f) => /inimigo_obj|nosso_obj/.test(f.tipo))); });
test('toda morte tem dica, com quem matou e o que fazer', () => {
  const mortes = [300, 345, 390, 700], ev = mortes.map((t, i) => ({ EventID: i, EventName: 'ChampionKill', EventTime: t, KillerName: 'Zed Bot', VictimName: i % 2 ? 'Teste#BR1' : 'Teste', Assisters: [] }));
  const l = rodar(760, ev, (t) => ({ isDead: mortes.some((x) => t >= x && t < x + 15), scores: { kills: 0, deaths: mortes.filter((x) => x <= t).length, assists: 0, creepScore: 60, wardScore: 3 } })).filter((f) => f.tipo === 'morte'); ok.equal(l.length, 4); ok.match(l[0].texto, /Zed te pegou/); ok.match(l[2].texto, /3 vezes/); ok.ok(l.every((f, i) => f.seg - mortes[i] <= 8)); ok.ok(!l.some((f) => /undefined|null/.test(f.texto)));
});
const servir = (f) => new Promise((r) => { const s = http.createServer((q, a) => { let b = ''; q.on('data', (x) => (b += x)); q.on('end', () => f(q, a, b)); }).listen(0, '127.0.0.1', () => r(s)); });
const novo = (mod, env, u) => { process.env[env] = u; delete require.cache[require.resolve(mod)]; const x = require(mod); delete process.env[env]; return x; };
test('ElevenLabs: gera uma vez, guarda, e volta ao modelo antigo se o v3 não servir', async () => {
  const p = []; let modo = 'ok'; const s = await servir((q, a, b) => { p.push({ u: q.url, k: q.headers['xi-api-key'], b: b && JSON.parse(b) }); if (modo === 'cota') { a.writeHead(401, { 'content-type': 'application/json' }); return a.end('{"detail":{"status":"quota_exceeded"}}'); } if (modo === 'semv3' && JSON.parse(b).model_id === 'eleven_v3') { a.writeHead(403); return a.end('{"detail":{"status":"model_access_denied"}}'); } a.end(Buffer.alloc(900, 7)); });
  const { Onze } = novo('../src/onze', 'LOLCOACH_ONZE', 'http://127.0.0.1:' + s.address().port), pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'onze-')), o = new Onze({ pasta, chave: () => 'chave-falsa', anotar() {} }), v = 'abcDEF1234567890';
  await Promise.all([o.falar('Olha para o mapa.', v, 'mapa'), o.falar('Olha para o mapa.', v, 'mapa')]); await o.falar('Olha para o mapa.', v, 'mapa'); ok.equal(p.length, 1); ok.equal(p[0].b.model_id, 'eleven_v3'); ok.match(p[0].b.text, /^\[\w+\] Olha para o mapa/); ok.equal(p[0].k, 'chave-falsa');
  modo = 'semv3'; await o.falar('Outra.', v, 'mapa'); ok.equal(p.at(-1).b.model_id, 'eleven_multilingual_v2'); ok.equal(p.at(-1).b.text, 'Outra.');
  modo = 'cota'; await ok.rejects(o.falar('Mais uma.', v, 'mapa'), /créditos/); const n = p.length; await ok.rejects(o.falar('Outra ainda.', v, 'mapa')); ok.equal(p.length, n); await ok.rejects(o.falar('x', '../fora', 'mapa')); s.close(); fs.rmSync(pasta, { recursive: true });
});
test('ElevenLabs: no v3 vai só a estabilidade, e um erro 400 tenta mais simples antes de desistir', async () => {
  const p = [], notas = []; let regra = (b) => (b.model_id === 'eleven_v3' && Object.keys(b.voice_settings || {}).some((x) => x !== 'stability') ? 'invalid_voice_settings' : null);
  const s = await servir((q, a, b) => { const c = b && JSON.parse(b); p.push({ u: q.url, b: c }); const e = c ? regra(c) : /v1\/voices/.test(q.url) ? 'bad_request' : null; if (e) { a.writeHead(400, { 'content-type': 'application/json' }); return a.end(JSON.stringify({ detail: { type: 'validation_error', code: e, status: e, message: 'A voice setting is not supported' } })); } a.end(c ? Buffer.alloc(900, 7) : '{"voices":[{"voice_id":"abcDEF1234567890","name":"Voz"}]}'); });
  const { Onze } = novo('../src/onze', 'LOLCOACH_ONZE', 'http://127.0.0.1:' + s.address().port), pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'onze-')), chave = 'sk_' + 'a1'.repeat(24), o = new Onze({ pasta, chave: () => chave, anotar: (t, x) => notas.push(x) }), v = 'abcDEF1234567890';
  await o.falar('Rápido.', v, 'mapa', 1.15); ok.equal(p.length, 1); ok.deepEqual(p[0].b.voice_settings, { stability: .5 }); ok.ok(!('language_code' in p[0].b));
  regra = (b) => (b.voice_settings ? 'invalid_voice_settings' : null); p.length = 0; await o.falar('Mais simples.', v, 'mapa'); ok.equal(p.length, 3); ok.equal(p[2].b.voice_settings, undefined);
  regra = () => 'algo_novo'; await ok.rejects(o.falar('Sem jeito.', v, 'mapa'), /erro 400: A voice setting/); ok.ok(notas.some((x) => /algo_novo/.test(x)));
  p.length = 0; ok.equal((await o.vozes(` "${chave}"\n`)).length, 1); ok.match(p[1].u, /v2\/voices/); await ok.rejects(o.vozes('sk_...a1b2'), /incompleta/); await ok.rejects(o.vozes('••••••••••••••••••••a1b2'), /incompleta/); s.close(); fs.rmSync(pasta, { recursive: true });
});
// zip mínimo com um arquivo, para testar o leitor
function zipar(nome, d, met) { const c = met ? zlib.deflateRawSync(d) : d, n = Buffer.from(nome), l = Buffer.alloc(30), k = Buffer.alloc(46), e = Buffer.alloc(22); l.writeUInt32LE(0x04034b50); l.writeUInt16LE(met, 8); l.writeUInt16LE(n.length, 26); k.writeUInt32LE(0x02014b50); k.writeUInt16LE(met, 10); k.writeUInt32LE(c.length, 20); k.writeUInt16LE(n.length, 28); e.writeUInt32LE(0x06054b50); e.writeUInt16LE(1, 10); e.writeUInt32LE(30 + n.length + c.length, 16); return Buffer.concat([l, n, c, k, n, e]); }
test('versão nova: acha no GitHub, baixa e abre o zip', async () => {
  const d = Buffer.from('conteúdo da atualização'); let base; const s = await servir((q, a) => { if (q.url.includes('/releases?')) return a.end(JSON.stringify([['v0.1.9', false], ['v0.10.0', false], ['v0.11.0', true]].map(([t, pre]) => ({ tag_name: t, prerelease: pre, published_at: '2026-12-31T00:00:00Z', assets: [{ name: `Atualizacao-katarina.gg-${t.slice(1)}.zip`, browser_download_url: base + '/zip', size: 9 }, { name: 'x.dmg' }] })))); if (q.url.endsWith('CHANGELOG.md')) return a.end('# M\n\n## 0.10.0: Nome\n\n- um\n- dois\n\n## 0.1.9: Antes\n\n- três\n'); a.end(zipar('katarina.gg-0.10.0.lolcoach', d, 8)); });
  base = 'http://127.0.0.1:' + s.address().port; const V = novo('../src/versoes', 'LOLCOACH_GITHUB', base); const r = await V.verificar('0.2.0'); ok.equal(r.nova.versao, '0.10.0'); ok.deepEqual(r.lista[0].itens, ['um', 'dois']); ok.equal(r.lista[1].titulo, 'Antes'); ok.equal((await V.verificar('0.10.0')).nova, null);
  process.env.LOLCOACH_GITHUB = base; const f = await V.baixar(r.nova, () => {}); delete process.env.LOLCOACH_GITHUB; ok.ok(fs.readFileSync(f).equals(d)); await ok.rejects(V.baixar({ versao: '9.9.9', url: 'https://exemplo.com/x.zip' }, () => {}), /inesperado/); ok.ok(V.abrirZip(zipar('a.lolcoach', d, 0)).equals(d)); s.close();
});
test('camada do jogo: acha a janela maior e conta os painéis atrás dela', () => {
  const { situar } = require('../src/camada'), b = (w, h) => ({ X: 0, Y: 0, Width: w, Height: h }); const l = [{ o: 0, d: 'League Of Legends', p: 5, c: 1001, b: b(1512, 982) }, { o: 1, d: 'katarina.gg', p: 9, c: 1000, b: b(360, 200) }, { o: 2, d: 'LeagueClientUx', p: 6, c: 0, b: b(1280, 720) }]; const s = situar(l, 9); ok.equal(s.jogo.c, 1001); ok.equal(s.atras, 1); ok.equal(situar(l.slice(1), 9), null); ok.equal(situar([{ ...l[0], d: 'Outro nome' }, { ...l[0], d: 'Dock', o: 3 }], 9).jogo.d, 'Outro nome');
});

test('palpite de objetivo: só com sinais fortes, com o objetivo vivo, e sem repetir', () => {
  const roda = (mortos, ate = 480, cs = () => 60) => { const c = new Coach(m, { tom: 'serio', voz: 'dora', modulos: {} }), f = []; for (let t = 1; t <= ate; t++) { const g = jogo(t); g.aliados.push({ ...g.aliados[0], nome: 'Selva', apelidos: ['Selva'], campeao: 'LeeSin', posicao: 'JUNGLE' }, { ...g.aliados[0], nome: 'Tiro', apelidos: ['Tiro'], campeao: 'Jinx', posicao: 'BOTTOM' }); g.inimigos.push({ ...g.inimigos[0], nome: 'A', apelidos: ['A'], posicao: 'TOP' }, { ...g.inimigos[0], nome: 'B', apelidos: ['B'], posicao: 'BOTTOM' }); g.inimigos.find((x) => x.posicao === 'JUNGLE').cs = cs(t); for (const j of g.aliados) j.morto = mortos.includes(j.nome) && t >= 330 && t < 460; f.push(...c.passo(g).falas); } return f.filter((x) => x.tipo === 'palpite'); };
  const l = roda(['Selva', 'Tiro']); ok.equal(l.length >= 1 && l.length <= 2, true, 'vezes ' + l.length); ok.match(l[0].texto, /^Palpite meu: eles podem estar no dragão/); ok.ok(l[0].seg >= 330 && l[0].seg < 350); ok.equal(roda([]).length, 0); ok.equal(roda(['Amigo'], 480, (t) => t).length, 0); ok.equal(roda(['Selva', 'Tiro'], 299).length, 0);
});
test('Pool Lab: estilo, sugestões e roteiro com dados de verdade do patch', () => {
  const { analisar } = require('../src/laboratorio'), { Meta } = require('../src/meta'), elos = require('../dados/elos.json'), M = new Meta({ builds: m.builds, motor: m, dados: require('../dados/forca.json'), mudou() {}, anotar() {}, elos, elo: 'platinum' }), P = (campeao, n, v, pos = 'mid') => Array.from({ length: n }, (_, i) => ({ mapa: 11, pos, campeao, venceu: i < v, kda: [5, 3, 4], csMin: 6.5 })), dif = (id, pos) => M.dificeis(id, pos);
  const d = analisar({ partidas: [...P('Katarina', 20, 12), ...P('Ahri', 6, 3), ...P('Zed', 1, 1), ...P('LeeSin', 4, 2, 'jungle')], min: 3, lista: M.atual.lista, campeoes: m.cat.campeoes, dificeis: dif });
  ok.equal(d.pos, 'mid'); ok.equal(d.tipo, 'Especialista'); ok.deepEqual(d.pool.map((x) => x.id), ['Katarina', 'Ahri']); ok.equal(d.fora, 1); ok.equal(d.falta, 'fisico'); ok.ok(d.subir.length === 4 && d.explorar.length === 4); ok.ok(![...d.subir, ...d.explorar].some((x) => ['Katarina', 'Ahri'].includes(x.id))); ok.ok(d.guia.bans.length); ok.equal(d.guia.primeiro.id, 'Katarina'); ok.ok(Math.abs(d.estilo.reduce((s, x) => s + x.parte, 0) - 1) < .01);
  ok.deepEqual(analisar({ partidas: [], lista: {}, campeoes: m.cat.campeoes, dificeis: dif }).pool, []); ok.equal(M.atual.elo, 'platinum'); ok.ok(M.atual.lista.mid.length > 30); for (const r of Object.values(elos.elos)) ok.ok(Object.values(r).every((l) => l.length >= 15));
});

test('item comprado enquanto a fala espera: não manda fazer o que ele já tem', () => {
  const c = new Coach(m, { tom: 'serio', voz: 'dora', modulos: {} }), falas = [], tem = []; let compras = 0;
  for (let t = 1; t <= 200; t++) {
    const g = jogo(t, [], { items: tem.map((itemID, slot) => ({ itemID, slot })) }), r = c.passo(g);
    for (const f of r.falas) { falas.push(f); if (['item', 'ouro'].includes(f.tipo)) for (const id of tem) ok.ok(!f.texto.includes(`faz ${m.item(id).nome}`) && !f.texto.includes(`fechar ${m.item(id).nome}`), `${t}s: ${f.texto}`); }
    if (t >= 100 && t % 2 === 0 && compras < 4 && r.rec && r.rec.proximo) { tem.push(r.rec.proximo.id); compras++; }
  }
  ok.equal(compras, 4); const itens = falas.filter((f) => f.tipo === 'item'); ok.ok(itens.length >= 1); ok.ok(itens.at(-1).texto.includes(`faz ${c.rec.proximo.nome}`), itens.at(-1).texto);
});
test('abate: as frases se revezam, mesmo com abates que o coach não comenta', () => {
  let k = 0; const l = rodar(900, [], (t) => { if (t >= 60 && t % 12 === 0) k++; return { scores: { kills: k, deaths: 0, assists: 0, creepScore: 60, wardScore: 3 } }; }).filter((f) => f.tipo === 'abate').map((f) => f.texto);
  ok.ok(l.length >= 6, 'vezes: ' + l.length); ok.ok(l.every((x, i) => !i || x !== l[i - 1]), l.join(' | ')); ok.equal(new Set(l).size, 4);
});
const placar = (kills, deaths = 0) => ({ kills, deaths, assists: 0, creepScore: 60, wardScore: 3 });
test('três abates seguidos: comemora na hora, com o número certo', () => {
  const l = rodar(200, [], (t) => ({ scores: placar(t >= 108 ? 3 : t >= 104 ? 2 : t >= 100 ? 1 : 0) })).filter((f) => f.tipo === 'multi'); ok.ok(l.length >= 1); ok.match(l.at(-1).texto, /Três/); ok.ok(l.at(-1).seg <= 114, 'demorou: ' + l.at(-1).seg); ok.ok(l.every((f) => f.fura));
  const p = rodar(200, [], (t) => ({ scores: placar(t >= 100 ? 5 : 0) })).filter((f) => f.tipo === 'multi'); ok.match(p[0].texto, /Penta/); ok.ok(p[0].seg <= 103);
});
test('abates espaçados sem morrer: no terceiro, comemora a sequência', () => {
  const l = rodar(400, [], (t) => ({ scores: placar(t >= 300 ? 3 : t >= 200 ? 2 : t >= 100 ? 1 : 0) })); ok.equal(l.filter((f) => f.tipo === 'multi').length, 1); ok.equal(l.find((f) => f.tipo === 'multi').seg >= 300, true);
});
test('na morte, acalma e manda focar no farm até fechar o item', () => {
  const l = rodar(330, [], (t) => ({ isDead: t >= 300 && t < 315, scores: placar(0, t >= 300 ? 1 : 0) })).filter((f) => f.tipo === 'morte'); ok.equal(l.length, 1); ok.match(l[0].texto, /^(Calma|Respira|Tudo bem|Fica tranquilo)/); ok.match(l[0].texto, /Foca no farm: faltam \d+ de ouro para fechar /);
});
test('torre, inibidor e ace: comenta o que o seu time faz', () => {
  const l = rodar(700, [{ EventID: 0, EventName: 'TurretKilled', TurretKilled: 'Turret_T2_L_03_A', EventTime: 400, KillerName: 'Teste' }, { EventID: 1, EventName: 'InhibKilled', InhibKilled: 'Barracks_T2_L1', EventTime: 500, KillerName: 'Teste' }, { EventID: 2, EventName: 'Ace', AcingTeam: 'ORDER', EventTime: 600 }]);
  ok.ok(l.some((f) => f.tipo === 'torre_nossa')); ok.ok(l.some((f) => /Inibidor no chão/.test(f.texto))); ok.ok(l.some((f) => /^Caíram todos!/.test(f.texto))); ok.ok(!l.some((f) => /torre sua/.test(f.texto)));
});
test('o abate que fecha o ace não ganha dois elogios, e um inimigo só não é ace', () => {
  const ev = [{ EventID: 0, EventName: 'Ace', AcingTeam: 'ORDER', EventTime: 600 }], eu = (t) => ({ scores: placar(t >= 600 ? 1 : 0) }); const l = rodar(660, ev, eu).filter((f) => ['ace', 'abate'].includes(f.tipo)); ok.deepEqual(l.map((f) => f.tipo), ['ace']);
  const c = new Coach(m, { tom: 'serio', voz: 'dora', modulos: {} }), f = []; for (let t = 1; t <= 660; t++) { const d = jogo(t, ev.filter((e) => e.EventTime <= t), eu(t)); d.inimigos.length = 1; f.push(...c.passo(d).falas); } ok.deepEqual(f.filter((x) => ['ace', 'abate'].includes(x.tipo)).map((x) => x.tipo), ['abate']);
});
const com = (t, ev, mortos, eu) => { const d = jogo(t, ev, eu); d.inimigos.forEach((j) => { j.morto = mortos.includes(j.campeao); }); return d; };
test('rival caiu, vários caídos e ultimate: chama a jogada uma vez', () => {
  const c = new Coach(m, { tom: 'serio', voz: 'dora', modulos: {} }), f = []; for (let t = 1; t <= 700; t++) { const d = com(t, [], t >= 600 && t < 620 ? ['Zed'] : []); d.eu.hab = { Q: 1, W: 1, E: 1, R: t >= 400 ? 1 : 0 }; f.push(...c.passo(d).falas); }
  const r = f.filter((x) => x.tipo === 'rival'); ok.equal(r.length, 1); ok.match(r[0].texto, /^Zed caiu!/); ok.equal(f.filter((x) => x.tipo === 'ult').length, 1);
  const c2 = new Coach(m, { tom: 'serio', voz: 'dora', modulos: {} }), g = []; for (let t = 1; t <= 700; t++) { const d = com(t, [], t >= 600 && t < 620 ? ['Zed', 'Lux', 'Vi'] : []); d.inimigos.push({ ...d.inimigos[0], nome: 'Outro', posicao: 'TOP', morto: false }); g.push(...c2.passo(d).falas); }
  const v = g.filter((x) => x.tipo === 'vantagem'); ok.equal(v.length, 1); ok.match(v[0].texto, /^Três deles caídos! .*!$/);
});
test('objetivo tem segunda chamada e o fim do jogo só tem a despedida', () => {
  const l = rodar(640, [{ EventID: 0, EventName: 'GameEnd', Result: 'Win', EventTime: 600 }]); ok.equal(l.filter((f) => f.tipo === 'obj2dragao').length, 1); const d = l.filter((f) => f.seg >= 600); ok.equal(d.length, 1); ok.equal(d[0].tipo, 'fim'); ok.match(d[0].texto, /Vitória|GG/);
});
test('duas vozes: quem usava uma voz que saiu fica com uma do mesmo gênero', () => { const { VOZES, ANTIGAS, jeito } = require('../src/vozes'); ok.deepEqual(Object.values(VOZES).map((v) => v.grupo), ['Feminina', 'Masculina']); ok.ok(Object.values(ANTIGAS).every((x) => VOZES[x].grupo === 'Masculina')); ok.ok(jeito('multi')[0] > 1 && jeito('morte')[0] < 1); ok.deepEqual(jeito('x'), [1, 1]); });
test('anticura: aviso de uma vez por partida é mesmo falado', () => { const c = new Coach(m, { tom: 'serio', voz: 'dora', modulos: {} }), f = [], r = m.recomendar.bind(m); m.recomendar = (...a) => { const x = r(...a); if (x) x.anticura = { nome: 'Orbe do Oblívio', motivo: 'eles curam muito' }; return x; }; try { for (let t = 1; t <= 700; t++) f.push(...c.passo(jogo(t)).falas); } finally { delete m.recomendar; } const l = f.filter((x) => x.tipo === 'anticura'); ok.equal(l.length, 1); ok.match(l[0].texto, /Orbe do Oblívio. Eles curam muito/); });
