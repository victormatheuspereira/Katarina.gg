'use strict'; // Um ${...} dentro de aspas simples aparece escrito na tela em vez de virar conteúdo.
const { test } = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), path = require('path'), ui = path.join(__dirname, '../ui');
function soltos(js) { // percorre o código e guarda o que está em aspas simples ou duplas
  const l = [], pilha = []; let i = 0;
  while (i < js.length) {
    const c = js[i], topo = pilha.at(-1);
    if (topo === '`') { if (c === '\\') i += 2; else if (c === '`') { pilha.pop(); i++; } else if (c === '$' && js[i + 1] === '{') { pilha.push('{'); i += 2; } else i++; continue; }
    if (c === '/' && js[i + 1] === '/') { while (i < js.length && js[i] !== '\n') i++; continue; } if (c === '/' && js[i + 1] === '*') { i = js.indexOf('*/', i) + 2; continue; }
    if (c === '/' && /[(,=:[!&|?{};\n]\s*$/.test(js.slice(Math.max(0, i - 12), i))) { let k = false; for (i++; js[i] !== '/' || k; i++) { if (js[i] === '\\') i++; else if (js[i] === '[') k = true; else if (js[i] === ']') k = false; } i++; continue; }
    if (c === "'" || c === '"') { let f = i + 1; while (js[f] !== c) f += js[f] === '\\' ? 2 : 1; if (js.slice(i, f).includes('${')) l.push(js.slice(i, f + 1)); i = f + 1; continue; }
    if (c === '`') pilha.push('`'); else if (c === '{') pilha.push('{'); else if (c === '}') pilha.pop(); i++;
  } return l;
}
test('a conferência acha o erro', () => { ok.equal(soltos("const a = `x ${b ? 'y ${c}' : ''}`;").length, 1); ok.equal(soltos('const a = `x ${b ? `y ${c}` : ""}`;').length, 0); });
for (const f of fs.readdirSync(ui).filter((x) => x.endsWith('.js'))) test('sem código escrito na tela: ' + f, () => ok.deepEqual(soltos(fs.readFileSync(path.join(ui, f), 'utf8')), []));
