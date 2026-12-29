# Instala (ou atualiza) o Quadros na parede no Quest ligado por cabo USB. Aberto por "Instalar Quadros no Quest.cmd".
# Só mexe no Quest: procura um aparelho da Meta e ignora qualquer outro que esteja ligado ao PC.
param([string]$Adb = "$PSScriptRoot\adb.exe", [int]$Espera = 600, [switch]$Teste)
$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$Host.UI.RawUI.WindowTitle = 'Instalar o Quadros na parede no Quest'
$apk = "$PSScriptRoot\Quadros.apk"
function Show-Text($t, $cor = 'White') { Write-Host "  $t" -ForegroundColor $cor }
function Invoke-Adb { $r = & $Adb @args 2>$null; return ($r | Out-String).Trim() }
function Exit-Installer($codigo) {
    if (-not $jaLigado) { Invoke-Adb kill-server | Out-Null }
    if (-not $Teste) { Write-Host ''; Read-Host '  Aperte Enter para fechar' | Out-Null }
    exit $codigo
}
$jaLigado = [bool](Get-Process adb -ErrorAction SilentlyContinue)
Write-Host ''
Show-Text 'Quadros na parede no Quest 3' Yellow
Write-Host ''
if (-not (Test-Path $Adb) -or -not (Test-Path $apk)) { Show-Text 'Falta um arquivo do instalador. Peça ao Claude para montar de novo.' Red; Exit-Installer 2 }
Invoke-Adb start-server | Out-Null

$dito = ''; $quest = $null; $fim = (Get-Date).AddSeconds($Espera); $inicio = Get-Date
while (-not $quest) {
    $estado = 'nada'
    foreach ($l in (Invoke-Adb devices -l) -split "`r?`n") {
        if ($l -match '^(\S+)\s+(device|unauthorized|offline)\b') {
            $serie = $Matches[1]; $como = $Matches[2]
            if ($como -eq 'device') {
                if ((Invoke-Adb -s $serie shell getprop ro.product.manufacturer) -match 'Oculus|Meta') { $quest = $serie; break }
                if ($estado -eq 'nada') { $estado = 'outro' }
            } else { $estado = 'permissao' }  # ainda não dá para saber que aparelho é
        }
    }
    if ($quest) { break }
    if ($estado -ne $dito) {
        $dito = $estado
        if ($estado -eq 'permissao') {
            Show-Text 'Encontrei um aparelho, mas falta a sua permissão.' Cyan
            Show-Text 'Coloque os óculos e aceite "Permitir depuração USB".'
            Show-Text 'Marque também a opção de permitir sempre deste computador.'
        } elseif ($estado -eq 'outro') {
            Show-Text 'Há outro aparelho Android ligado, e não vou mexer nele. Ligue o Quest.' Cyan
        } else {
            Show-Text 'Ligue o Quest ao PC com o cabo USB e deixe os óculos ligados.' Cyan
            Show-Text 'Estou esperando. Não precisa apertar nada.'
        }
        Write-Host ''
    }
    if ($estado -eq 'nada' -and $inicio -and ((Get-Date) - $inicio).TotalSeconds -gt 45) {
        $inicio = $null
        Show-Text 'Ainda não apareceu. Confira:' Yellow
        Show-Text '- o cabo passa dados? Alguns só carregam;'
        Show-Text '- o Modo de desenvolvedor está ligado no aplicativo Meta Horizon?'
        Show-Text '- depois de ligar esse modo, reinicie os óculos uma vez.'
        Write-Host ''
    }
    if ((Get-Date) -gt $fim) { Show-Text 'O Quest não apareceu. Feche esta janela e tente de novo quando puder.' Red; Exit-Installer 1 }
    Start-Sleep -Seconds 1
}
Show-Text 'Quest encontrado. Instalando...' Green
$r = (& $Adb -s $quest install -r $apk 2>&1 | ForEach-Object { "$_" } | Out-String).Trim()
if ($r -notmatch '(?m)^Success') {
    Show-Text 'Não consegui instalar. Mande esta mensagem para o Claude:' Red
    Show-Text $r
    Exit-Installer 1
}
Invoke-Adb -s $quest shell am start -n br.quadros/.Principal | Out-Null
Write-Host ''
Show-Text 'Pronto! O Quadros na parede está no Quest.' Green
Show-Text 'Pode tirar o cabo e colocar os óculos: o aplicativo já está abrindo.'
Show-Text 'Nas próximas vezes, procure Quadros na parede na biblioteca, em Fontes desconhecidas.'
Exit-Installer 0
