#!/bin/bash
# Monta Quadros.apk e a pasta do instalador para Windows.
#   quest/montar.sh <pasta de saída> <assinatura.p12> [pasta com o SDK]
# A senha da assinatura vem de SENHA. A assinatura não fica no repositório; se ela se perder, basta criar outra e
# desinstalar o aplicativo uma vez (as fotos e as posições ficam no navegador do Quest, não no aplicativo).
set -euo pipefail
aqui=$(cd "$(dirname "$0")" && pwd); saida=$(mkdir -p "$1" && cd "$1" && pwd); chave=$(realpath "$2"); sdk=$(mkdir -p "${3:-/tmp/sdk-quest}" && cd "${3:-/tmp/sdk-quest}" && pwd)
: "${SENHA:?defina SENHA}"; export SENHA
cd "$sdk"
for f in platform-32_r01 build-tools_r34-linux platform-tools-latest-windows; do
  [ -d $f ] || { curl -sSfO "https://dl.google.com/android/repository/$f.zip"; unzip -q "$f.zip" -d $f; }
done
bt=$sdk/build-tools_r34-linux/android-14; jar=$sdk/platform-32_r01/android-12/android.jar
obra=$(mktemp -d); trap 'rm -rf "$obra"' EXIT; cd "$obra"; mkdir assets gen classes dex
cp "$aqui/../index.html" "$aqui/../three.module.min.js" assets/
"$bt/aapt2" compile --dir "$aqui/android/res" -o res.zip
"$bt/aapt2" link -I "$jar" --manifest "$aqui/android/AndroidManifest.xml" -A assets --java gen -o base.apk res.zip
javac -encoding UTF-8 --release 11 -classpath "$jar" -d classes $(find "$aqui/android/src" gen -name '*.java')
java -cp "$bt/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 29 --lib "$jar" --output dex $(find classes -name '*.class')
(cd dex && zip -q ../base.apk classes.dex)
"$bt/zipalign" -f -p 4 base.apk alinhado.apk
java -jar "$bt/lib/apksigner.jar" sign --ks "$chave" --ks-pass env:SENHA --out Quadros.apk alinhado.apk
java -jar "$bt/lib/apksigner.jar" verify --print-certs Quadros.apk | head -2
"$bt/aapt2" dump badging Quadros.apk | head -3
mkdir -p "$saida/Quadros no Quest"
cp Quadros.apk "$aqui/instalador/"{instalar,copiar-fotos}.ps1 "$saida/Quadros no Quest/"
cp "$sdk"/platform-tools-latest-windows/platform-tools/{adb.exe,AdbWinApi.dll,AdbWinUsbApi.dll,NOTICE.txt} "$saida/Quadros no Quest/"
cp "$aqui/instalador/"*.cmd "$saida/"
mkdir -p "$saida/Fotos para o Quest"; cp "$aqui/instalador/LEIA-ME.txt" "$saida/Fotos para o Quest/"
