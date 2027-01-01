'use strict';
/* Versões novas: olha os lançamentos no GitHub, baixa o arquivo de atualização e entrega para o instalador do app,
 * que só aceita arquivo assinado com a nossa chave. */
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const REPO = 'victormatheuspereira/lol-coach', API = process.env.LOLCOACH_GITHUB || 'https://api.github.com', CRU = process.env.LOLCOACH_GITHUB || 'https://raw.githubusercontent.com';
/* O repositório agora se chama katarina.gg, e o GitHub aceita o nome com letra maiúscula ou minúscula. O GitHub encaminha o endereço antigo para o novo, então o app segue o encaminhamento, mas só entre estes dois. */
const WEB = process.env.LOLCOACH_GITHUB || 'https://github.com', NOVO = 'victormatheuspereira/katarina.gg', NOSSOS = [REPO, NOVO], nosso = (u) => u.origin === new URL(WEB).origin && NOSSOS.some((n) => u.pathname.toLowerCase().startsWith(`/${n}/releases/`));
async function espiar(caminho) {
  let u = new URL(`${WEB}/${REPO}/releases/${caminho}`), r, para = null; for (let k = 0; k < 3; k++) { r = await fetch(u, { method: 'HEAD', redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(10000) }); const l = r.headers.get('location'); para = l ? new URL(l, u) : null; if (!para || !nosso(para) || !para.pathname.endsWith('/releases/' + caminho)) break; u = para; } return { r, para, url: u.href };
}
const num = (v) => { const m = /^(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/.exec(v || ''); return m ? +m[1] * 1e8 + +m[2] * 1e4 + +m[3] : -1; };
const lerMudancas = (md) => [...String(md).matchAll(/^## (\S+): (.*)\n([\s\S]*?)(?=^## |$(?![\s\S]))/gm)].map((m) => ({ versao: m[1], titulo: m[2].trim(), itens: m[3].split('\n').filter((x) => x.startsWith('- ')).map((x) => x.slice(2)) }));
// Tira o único arquivo .lolcoach de dentro do zip.
function abrirZip(b) {
  let f = b.length - 22; while (f >= 0 && b.readUInt32LE(f) !== 0x06054b50) f--; if (f < 0) throw new Error('O arquivo baixado veio incompleto.'); let c = b.readUInt32LE(f + 16); const n = b.readUInt16LE(f + 10);
  for (let k = 0; k < n; k++) { if (b.readUInt32LE(c) !== 0x02014b50) break; const met = b.readUInt16LE(c + 10), tam = b.readUInt32LE(c + 20), ln = b.readUInt16LE(c + 28), le = b.readUInt16LE(c + 30), lc = b.readUInt16LE(c + 32), de = b.readUInt32LE(c + 42), nome = b.toString('utf8', c + 46, c + 46 + ln); if (nome.endsWith('.lolcoach') && !nome.startsWith('__MACOSX')) { const i = de + 30 + b.readUInt16LE(de + 26) + b.readUInt16LE(de + 28), d = b.subarray(i, i + tam); if (met === 0) return d; if (met === 8) return zlib.inflateRawSync(d, { maxOutputLength: 60e6 }); } c += 46 + ln + le + lc; }
  throw new Error('Não achei a atualização dentro do arquivo.');
}
// Olhada leve, de minuto em minuto: só o endereço da última versão, que não gasta o limite de consultas da API do GitHub.
async function ultima() {
  const { para } = await espiar('latest'), v = (/\/releases\/tag\/v([\d.]+)$/.exec(para ? para.pathname : '') || [])[1]; return num(v) >= 0 ? v : null;
}
// O arquivo da versão pode chegar ao lançamento alguns segundos depois dele. O nome é sempre o mesmo, então dá para conferir sem a API, que guarda a lista antiga por até um minuto e tem limite de consultas.
async function direta(v) {
  const { r, url } = await espiar(`download/v${v}/Atualizacao-katarina.gg-${v}.zip`);
  return r.status === 200 || r.status === 302 ? { versao: v, url, tam: 0 } : null;
}
async function verificar(atual) {
  const h = { 'user-agent': 'katarina.gg', accept: 'application/vnd.github+json' }, o = { headers: h, signal: AbortSignal.timeout(15000) }, r = await fetch(`${API}/repos/${REPO}/releases?per_page=60`, o); if (!r.ok) throw new Error('GitHub ' + r.status);
  const l = (await r.json()).filter((x) => !x.draft && !x.prerelease && num(String(x.tag_name).slice(1)) >= 0).map((x) => { const a = (x.assets || []).find((y) => /^Atualizacao-.*\.zip$/.test(y.name)); return { versao: x.tag_name.slice(1), data: x.published_at, url: a && a.browser_download_url, tam: a && a.size }; }).sort((a, b) => num(b.versao) - num(a.versao));
  let md = ''; for (const n of NOSSOS) if (!md) md = await fetch(`${CRU}/${n}/main/CHANGELOG.md`, { signal: AbortSignal.timeout(15000) }).then((x) => (x.ok ? x.text() : '')).catch(() => ''); const t = Object.fromEntries(lerMudancas(md).map((x) => [x.versao, x])); const nova = l.find((x) => x.url && num(x.versao) > num(atual)) || null; return { nova, lista: l.map((x) => ({ versao: x.versao, data: x.data, titulo: (t[x.versao] || {}).titulo || '', itens: (t[x.versao] || {}).itens || [] })) };
}
// Atualiza sozinho só quando não atrapalha: fora de partida e de seleção, e com o app recém-aberto ou sem ninguém usando a janela.
// Cada versão é tentada uma vez: se ela não abrir e o app voltar para a anterior, não fica repetindo.
const podeSozinho = ({ ligado, nova, fase, jogando, aberto, foco, tentou }) => ligado !== false && !!nova && nova.estado === 'nova' && tentou !== nova.versao && !jogando && ['esperando', 'travado'].includes(fase) && (aberto < 90000 || !foco);
async function baixar(nova, andou) {
  const u = new URL(nova.url); if (!process.env.LOLCOACH_GITHUB && (u.protocol !== 'https:' || !nosso(u) || !u.pathname.includes('/releases/download/'))) throw new Error('Endereço de atualização inesperado.');
  const r = await fetch(u, { signal: AbortSignal.timeout(300000) }); if (!r.ok) throw new Error('O download falhou. Tente de novo.'); const total = Number(r.headers.get('content-length')) || nova.tam || 1, p = []; let n = 0; for await (const c of r.body) { n += c.length; if (n > 60e6) throw new Error('O arquivo veio maior que o esperado.'); p.push(c); andou(Math.min(100, Math.round(n / total * 100))); }
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'katarina-')), `katarina.gg-${nova.versao}.lolcoach`); fs.writeFileSync(f, abrirZip(Buffer.concat(p))); return f;
}
module.exports = { podeSozinho, verificar, ultima, direta, baixar, abrirZip, lerMudancas, num };
