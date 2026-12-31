'use strict'; /* Junta as páginas de runas de cada campeão e rota (OP.GG) em dados/paginas.json, para sempre haver três boas opções.
 * Em quem joga de AP e de AD, descobre qual runa anda com qual build: compara, rival a rival, a fatia de cada runa com a fatia de itens AP. */
const fs = require('fs'), path = require('path'); const { Builds, porNome } = require('../src/builds'), { Pagina } = require('../src/runas'), { estilosPorRuna } = require('../src/tres'), { resumirItens } = require('../src/padrao');
const cat = require('../dados/catalogo.json'), pag = new Pagina(require('../dados/runas.json').estilos), base = require('../dados/builds.json').builds, saida = path.join(__dirname, '../dados/paginas.json');
const tipo = (id) => { const s = (cat.itens[id] || {}).stats || {}; return (s.ap > 0) === (s.ad > 0) ? null : s.ap > 0 ? 'AP' : 'AD'; };
(async () => {
  const b = new Builds(), id = porNome(cat.campeoes); await b.ligar(); const out = {}, erros = []; let n = 0;
  const guia = async (...a) => { for (let k = 0; ; k++) try { n++; return await b.guia(...a); } catch (e) { if (k > 1) { erros.push(a.join('/') + ': ' + e.message.slice(0, 80)); return null; } await new Promise((r) => setTimeout(r, 1500 * (k + 1))); } };
  const comum = { top: 'Aatrox', jungle: 'LeeSin', mid: 'Ahri', adc: 'Jinx', support: 'Nautilus' }, fila = Object.entries(base).flatMap(([c, x]) => Object.keys(x.rotas).map((p) => [c, p]));
  const um = async ([c, p]) => {
    const d0 = await guia(c, p, comum[p] === c ? 'Lux' : comum[p]); if (!d0) return; const rivais = (d0.counters || []).sort((x, y) => y.play - x.play).map((x) => id(x.champion_name)).filter((x) => x && x !== c), ds = [];
    const pegar = async (l) => { for (const r of l) { const d = await guia(c, p, r); if (d) ds.push(d); } }; await pegar(rivais.slice(0, 4));
    const medir = (d) => { const s = { AP: 0, AD: 0 }; for (const x of ((d.single_items || []).find((y) => y.depth === 1) || { items: [] }).items) { const t = tipo(x.ids[0]); if (t) s[t] += x.play; } const k = {}; let tot = 0; for (const r of d.rune_pages || []) { k[r.id] = (k[r.id] || 0) + r.play; tot += r.play; } for (const q in k) k[q] /= tot || 1; return { ap: s.AP / (s.AP + s.AD || 1), n: s.AP + s.AD, k }; };
    const m0 = ds.map(medir), itens = m0.reduce((s, x) => s + x.n, 0), ap = m0.reduce((s, x) => s + x.ap * x.n, 0) / (itens || 1), misto = itens > 100 && ap > .1 && ap < .9; if (misto) await pegar(rivais.slice(4, 20));
    const pgs = {}, cores = {}; for (const d of ds) { for (const x of d.runes || []) { const g = pag.certa({ p: x.primary_page_id, pr: x.primary_rune_ids, s: x.secondary_page_id, sr: x.secondary_rune_ids, mod: x.stat_mod_ids }); if (!g) continue; const k = JSON.stringify(g); (pgs[k] = pgs[k] || { pag: g, jogos: 0, ganhas: 0 }); pgs[k].jogos += x.play; pgs[k].ganhas += x.win; }
      if (misto) for (const x of d.core_items || []) { const l = x.ids.filter((i) => cat.itens[i] && cat.itens[i].final), t = tipo(l[0]); if (!t || l.length !== 3) continue; const o = (cores[t] = cores[t] || {}), k = l.join(); (o[k] = o[k] || { ids: l, jogos: 0, ganhas: 0 }); o[k].jogos += x.play; o[k].ganhas += x.win; } }
    const x = { paginas: Object.values(pgs).sort((a, z) => z.jogos - a.jogos).slice(0, 10) }; if (misto) { x.ap = +ap.toFixed(2); x.estilos = estilosPorRuna(ds.map(medir)); x.cores = Object.fromEntries(Object.entries(cores).map(([t, o]) => [t, Object.values(o).sort((a, z) => z.jogos - a.jogos)[0]])); } const it = resumirItens(ds, (i) => cat.itens[i]).itens; x.itens = misto ? { AP: it.AP, AD: it.AD } : { G: it.G }; if (x.paginas.length) (out[c] = out[c] || {})[p] = x;
  };
  await Promise.all(Array.from({ length: 6 }, async () => { for (let x; (x = fila.shift());) await um(x); }));
  fs.writeFileSync(saida, JSON.stringify({ versao: cat.versao, fonte: 'OP.GG', data: new Date().toISOString().slice(0, 10), campeoes: out })); const l = Object.entries(out).flatMap(([c, r]) => Object.entries(r).filter(([, x]) => x.estilos).map(([p, x]) => `${c}/${p} ap=${x.ap} ${JSON.stringify(x.estilos)}`));
  console.log(n, 'consultas', Object.keys(out).length, 'campeões;', l.length, 'mistos\n' + l.join('\n') + '\nerros:', erros.length, erros.slice(0, 5).join(' | '));
})();
