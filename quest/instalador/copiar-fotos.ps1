# Copia as fotos do PC para o Quest ligado por cabo USB. Aberto por "Copiar fotos para o Quest.cmd".
# Só acrescenta fotos em Pictures/Quadros no Quest. Não apaga nada, nem no Quest nem no PC.
param([string]$Adb = "$PSScriptRoot\adb.exe", [string]$Pasta = (Join-Path (Split-Path $PSScriptRoot) 'Fotos para o Quest'), [int]$Espera = 600, [switch]$Teste)
$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$Host.UI.RawUI.WindowTitle = 'Copiar fotos para o Quest'
$destino = '/sdcard/Pictures/Quadros'
function Show-Text($t, $cor = 'White') { Write-Host "  $t" -ForegroundColor $cor }
function Invoke-Adb { $r = & $Adb @args 2>$null; return ($r | Out-String).Trim() }
function Exit-Copia($codigo) {
    if (-not $jaLigado) { Invoke-Adb kill-server | Out-Null }
    if (-not $Teste) { Write-Host ''; Read-Host '  Aperte Enter para fechar' | Out-Null }
    exit $codigo
}
function Get-Fotos { @(Get-ChildItem -LiteralPath $Pasta -Recurse -File | Where-Object { $_.Extension -match '^\.(jpe?g|png|webp|gif|bmp)$' }) }
$jaLigado = [bool](Get-Process adb -ErrorAction SilentlyContinue)
Write-Host ''
Show-Text 'Copiar fotos para o Quest 3' Yellow
Write-Host ''
if (-not (Test-Path -LiteralPath $Adb)) { Show-Text 'Falta o arquivo adb.exe na pasta "Quadros no Quest". Peça ao Claude para montar de novo.' Red; Exit-Copia 2 }
if (-not (Test-Path -LiteralPath $Pasta)) { New-Item -ItemType Directory -Path $Pasta | Out-Null }
$fotos = Get-Fotos
if (-not $fotos.Count -and -not $Teste) {
    Show-Text 'A pasta "Fotos para o Quest" ainda não tem fotos. Vou abrir para você.' Cyan
    Show-Text 'Copie as fotos para dentro dela e volte aqui.'
    Invoke-Item -LiteralPath $Pasta
    Read-Host '  Quando terminar, aperte Enter' | Out-Null
    Write-Host ''
    $fotos = Get-Fotos
}
$heic = @(Get-ChildItem -LiteralPath $Pasta -Recurse -File | Where-Object { $_.Extension -match '^\.hei[cf]$' }).Count
if ($heic) { Show-Text "$heic foto(s) HEIC, do iPhone, ficam de fora: o navegador do Quest não abre esse formato. Salve como JPG." Yellow; Write-Host '' }
if (-not $fotos.Count) { Show-Text 'Não achei fotos JPG, PNG, WEBP, GIF ou BMP na pasta.' Red; Exit-Copia 3 }
Show-Text "$($fotos.Count) foto(s) na pasta."
Invoke-Adb start-server | Out-Null

$dito = ''; $quest = $null; $fim = (Get-Date).AddSeconds($Espera)
while (-not $quest) {
    $estado = 'nada'
    foreach ($l in (Invoke-Adb devices -l) -split "`r?`n") {
        if ($l -match '^(\S+)\s+(device|unauthorized|offline)\b') {
            $serie = $Matches[1]; $como = $Matches[2]
            if ($como -eq 'device') {
                if ((Invoke-Adb -s $serie shell getprop ro.product.manufacturer) -match 'Oculus|Meta') { $quest = $serie; break }
                if ($estado -eq 'nada') { $estado = 'outro' }
            } else { $estado = 'permissao' }
        }
    }
    if ($quest) { break }
    if ($estado -ne $dito) {
        $dito = $estado
        if ($estado -eq 'permissao') {
            Show-Text 'Encontrei um aparelho, mas falta a sua permissão.' Cyan
            Show-Text 'Coloque os óculos e aceite "Permitir depuração USB", marcando para permitir sempre.'
        } elseif ($estado -eq 'outro') {
            Show-Text 'Há outro aparelho Android ligado, e não vou mexer nele. Ligue o Quest.' Cyan
        } else {
            Show-Text 'Ligue o Quest ao PC com o cabo USB e deixe os óculos ligados. Estou esperando.' Cyan
            Show-Text 'Se não aparecer: troque o cabo ou a porta (alguns cabos só carregam) e confira o Modo de desenvolvedor.'
        }
        Write-Host ''
    }
    if ((Get-Date) -gt $fim) { Show-Text 'O Quest não apareceu. Feche esta janela e tente de novo quando puder.' Red; Exit-Copia 1 }
    Start-Sleep -Seconds 1
}
Show-Text 'Quest encontrado. Copiando...' Green
$raiz = (Get-Item -LiteralPath $Pasta).FullName; $feitas = 0; $erro = ''
foreach ($grupo in ($fotos | Group-Object DirectoryName)) {
    $resto = $grupo.Name.Substring($raiz.Length).Replace('\', '/').Trim('/')
    $la = if ($resto) { "$destino/$resto" } else { $destino }
    Invoke-Adb -s $quest shell "mkdir -p '$($la.Replace("'", "'\''"))'" | Out-Null
    $nomes = @($grupo.Group | ForEach-Object { $_.FullName })
    for ($i = 0; $i -lt $nomes.Count; $i += 20) {   # as que já estão lá, iguais, não são enviadas de novo
        $parte = @($nomes[$i..([Math]::Min($i + 19, $nomes.Count - 1))])
        $r = (& $Adb -s $quest push --sync @parte "$la/" 2>&1 | ForEach-Object { "$_" } | Out-String).Trim()
        if ($LASTEXITCODE -ne 0) { $erro = $r; break }
        $feitas += $parte.Count
        Show-Text "$feitas de $($fotos.Count)"
    }
    if ($erro) { break }
}
# avisa a galeria do Quest que há fotos novas
Invoke-Adb -s $quest shell content call --method scan_volume --uri content://media --arg external_primary | Out-Null
Write-Host ''
if ($erro) {
    Show-Text "Parei depois de $feitas foto(s). Mande esta mensagem para o Claude:" Red
    Show-Text $erro
    Exit-Copia 1
}
Show-Text "Pronto! $feitas foto(s) estão no Quest." Green
Show-Text 'No aplicativo Quadros na parede, aperte Escolher uma pasta e vá em Pictures, Quadros.'
Exit-Copia 0
