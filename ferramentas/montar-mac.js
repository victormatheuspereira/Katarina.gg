'use strict'; // node ferramentas/montar-mac.js <versão> <arm64|x64> : monta o instalador de uma versão, em um Mac
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const raiz = path.join(__dirname, '..'), [versao, arch] = process.argv.slice(2), mac = process.platform === 'darwin';
const item = require('../notas/versoes.json').find((x) => x.versao === versao); if (!item || !item.instalador || !['arm64', 'x64'].includes(arch)) throw new Error('versão ou processador inválido');
const nomeApp = item.nome || 'LOL Coach'; const roda = (c, a, o = {}) => execFileSync(c, a, { stdio: 'inherit', ...o });
(async () => {
  const { packager } = await import('@electron/packager'); const T = path.join(raiz, 'build', versao + '-' + arch), fonte = path.join(T, 'fonte'), saida = path.join(raiz, 'build/arquivos');
  fs.mkdirSync(fonte, { recursive: true }); fs.mkdirSync(saida, { recursive: true });
  const tar = path.join(T, 'fonte.tar'); roda('git', ['archive', '-o', tar, item.commit || 'HEAD', 'src', 'ui', 'dados', 'package.json'], { cwd: raiz }); roda('tar', ['-xf', tar, '-C', fonte]);
  const pacote = JSON.parse(fs.readFileSync(path.join(fonte, 'package.json'))); if (pacote.version !== versao) throw new Error('o código é da versão ' + pacote.version);
  if (!fs.existsSync(path.join(fonte, pacote.main))) { pacote.main = 'src/main.js'; fs.writeFileSync(path.join(fonte, 'package.json'), JSON.stringify(pacote, null, 2)); } // a 0.1.0 e a 0.1.2 ainda não tinham src/inicio.js
  const mods = path.join(fonte, 'node_modules'); fs.cpSync(path.join(raiz, 'node_modules/sherpa-onnx-node'), path.join(mods, 'sherpa-onnx-node'), { recursive: true });
  const nome = 'sherpa-onnx-darwin-' + arch; roda('npm', ['pack', '--silent', nome + '@' + pacote.dependencies['sherpa-onnx-node'], '--pack-destination', T]);
  fs.mkdirSync(path.join(mods, nome)); roda('tar', ['-xzf', path.join(T, fs.readdirSync(T).find((x) => x.endsWith('.tgz'))), '-C', path.join(mods, nome), '--strip-components', '1']);
  const [dir] = await packager({ dir: fonte, out: path.join(T, 'app'), overwrite: true, platform: 'darwin', arch, electronVersion: require('../node_modules/electron/package.json').version, prune: false, name: nomeApp, appBundleId: 'app.lolcoach.desktop', appCategoryType: 'public.app-category.games', icon: path.join(raiz, item.icone), asar: { unpackDir: '**/node_modules/sherpa-onnx-darwin-*' },
    extendInfo: { CFBundleDocumentTypes: [{ CFBundleTypeName: 'Atualização da ' + nomeApp, CFBundleTypeRole: 'Viewer', LSHandlerRank: 'Owner', LSItemContentTypes: ['app.lolcoach.atualizacao'], CFBundleTypeExtensions: ['lolcoach'] }], UTExportedTypeDeclarations: [{ UTTypeIdentifier: 'app.lolcoach.atualizacao', UTTypeDescription: 'Atualização da ' + nomeApp, UTTypeConformsTo: ['public.data'], UTTypeTagSpecification: { 'public.filename-extension': ['lolcoach'] } }], NSMicrophoneUsageDescription: `A ${nomeApp} usa o microfone só quando você faz uma pergunta por voz.`, CFBundleDevelopmentRegion: 'pt_BR' } });
  const app = path.join(dir, nomeApp + '.app'); if (!fs.existsSync(app)) throw new Error('o app não foi montado'); if (!mac) return console.log('montado sem assinar:', app);
  roda('codesign', ['--force', '--deep', '--sign', '-', app]); roda('codesign', ['--verify', '--deep', '--strict', app]);
  const disco = path.join(T, 'disco'); fs.mkdirSync(disco); roda('ditto', [app, path.join(disco, nomeApp + '.app')]); fs.symlinkSync('/Applications', path.join(disco, 'Applications'));
  const final = `${nomeApp.replace(/ /g, '-')}-${versao}-${arch === 'arm64' ? 'Apple-Silicon' : 'Intel'}`; const zip = item.instalador === 'zip', dmg = path.join(zip ? T : saida, final + '.dmg');
  roda('hdiutil', ['create', '-volname', nomeApp, '-srcfolder', disco, '-format', 'UDZO', '-ov', dmg]); roda('hdiutil', ['verify', dmg]); if (zip) roda('zip', ['-qj', path.join(saida, final + '.zip'), dmg]);
})().catch((e) => { console.error(e); process.exit(1); });
