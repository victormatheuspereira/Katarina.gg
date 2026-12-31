'use strict'; // node_modules/.bin/electron ferramentas/icone-windows.js : ui/icone.png vira recursos/icone-adaga.ico
const { app, nativeImage } = require('electron'), fs = require('fs'), path = require('path');
app.whenReady().then(() => {
  const o = nativeImage.createFromPath(path.join(__dirname, '../ui/icone.png')), l = [16, 24, 32, 48, 64, 128, 256].map((n) => [n, o.resize({ width: n, height: n, quality: 'best' }).toPNG()]); let em = 6 + 16 * l.length; const c = Buffer.alloc(em); c.writeUInt16LE(1, 2); c.writeUInt16LE(l.length, 4);
  l.forEach(([n, b], i) => { const p = 6 + 16 * i; c[p] = c[p + 1] = n % 256; c.writeUInt16LE(1, p + 4); c.writeUInt16LE(32, p + 6); c.writeUInt32LE(b.length, p + 8); c.writeUInt32LE(em, p + 12); em += b.length; }); fs.writeFileSync(path.join(__dirname, '../recursos/icone-adaga.ico'), Buffer.concat([c, ...l.map((x) => x[1])])); app.quit();
});
