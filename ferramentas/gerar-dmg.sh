#!/bin/bash
# gerar-dmg.sh <arm64|x64> <zips> <rcodesign> <dmg> <libs de voz do Mac>
set -euo pipefail; cd "$(dirname "$0")/.."; A=$1; P="build/saida/DIANA-darwin-$A"; T=build/tmp-$A; N=$([ $A = arm64 ] && echo Apple-Silicon || echo Intel)
node ferramentas/empacotar.js $A "$2" "$5"; find "$P/DIANA.app/Contents/Resources/app.asar.unpacked" \( -name "*.dylib" -o -name "*.node" \) -exec "$3" sign {} \; > build/sign-lib-$A.log 2>&1; "$3" sign "$P/DIANA.app" > build/sign-$A.log 2>&1
rm -rf $T; mkdir -p $T entrega; cp -a "$P/DIANA.app" $T/; ln -s /Applications $T/Applications
xorrisofs -quiet -D -l -V "DIANA" -no-pad -r -dir-mode 0755 -o build/$A.iso $T
"$4" build/$A.iso "entrega/DIANA-$N.dmg" > /dev/null; rm -rf $T build/$A.iso; ls -la "entrega/DIANA-$N.dmg"
