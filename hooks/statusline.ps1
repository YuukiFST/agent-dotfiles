# Statusline: uso da janela de contexto.
# Fonte oficial dos numeros: campo context_window do JSON que o Claude Code manda
# no stdin da statusLine (docs: code.claude.com/docs/en/statusline.md).
# Fallback: o transcript JSONL, cujo formato e interno e pode quebrar entre versoes.

$ErrorActionPreference = 'SilentlyContinue'
# Formatacao numerica sempre com ponto decimal, independente do locale do Windows.
[System.Threading.Thread]::CurrentThread.CurrentCulture = [System.Globalization.CultureInfo]::InvariantCulture
$Esc = [char]27
$Raw = [Console]::In.ReadToEnd()
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$ClaudeDir = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $HOME ".claude" }

$In = $null
try { $In = $Raw | ConvertFrom-Json } catch {}

function Write-Seg([string]$Text, [int]$Color) {
    [Console]::Write(" ${Esc}[38;5;${Color}m${Text}${Esc}[0m")
}

if (-not $In) { exit 0 }

# Uso por sessao para o painel do Herdr (mods/agents-edited): em state\ctx, <terminal>.json e
# <terminal>.tally.json, a soma do transcript desde o offset lido. Transcript novo (/clear,
# /resume) zera a soma. Conta mensagens do transcript principal; subagentes tem o proprio.
$Utf8 = New-Object System.Text.UTF8Encoding($false)
$CtxBase = if ($env:HC_TERMINAL_ID -and $In.transcript_path) { Join-Path $ClaudeDir "state\ctx\$($env:HC_TERMINAL_ID)" }

function New-SessionTally([string]$Transcript) {
    [pscustomobject][ordered]@{ transcript = $Transcript; offset = [long]0; last_id = ''; input = [long]0; cache_write = [long]0; cache_read = [long]0; output = [long]0; background = @() }
}

# Tarefas em background da sessao: a tool_result anuncia o id, <task-notification> ou TaskStop o encerra.
# Texto comum pode citar essas frases, entao so vale o comeco do conteudo de um registro real.
function Update-BackgroundTasks($Tally, $O) {
    if ($O.isSidechain -eq $true) { return }
    $Content = $O.message.content
    $Notice = if ($O.attachment.prompt) { [string]$O.attachment.prompt } elseif ($Content -is [string]) { $Content }
    if ($Notice -and $Notice -match '^<task-notification>\s*<task-id>(\w+)</task-id>') {
        $Done = $Matches[1]
        $Tally.background = @($Tally.background | Where-Object { $_ -ne $Done })
        return
    }
    if ($O.type -ne 'user' -or $Content -is [string]) { return }
    $BackgroundTaskId = [string]$O.toolUseResult.backgroundTaskId
    if ($BackgroundTaskId -and @($Tally.background) -notcontains $BackgroundTaskId) { $Tally.background = @($Tally.background) + $BackgroundTaskId }
    foreach ($Part in @($Content)) {
        if ($Part.type -ne 'tool_result') { continue }
        $Text = if ($Part.content -is [string]) { $Part.content } else { [string](@($Part.content)[0].text) }
        $Started = $null
        if ($Text -match '^Command running in background with ID: (\w+)') { $Started = $Matches[1] }
        elseif ($Text -match '^Command did not complete within its \d+s timeout and was moved to the background \(ID: (\w+)\)') { $Started = $Matches[1] }
        elseif ($Text -match '^Async agent launched successfully[\s\S]*?agentId: (\w+)') { $Started = $Matches[1] }
        elseif ($Text -match '^\{"message":"Successfully stopped task: (\w+)') {
            $Done = $Matches[1]
            $Tally.background = @($Tally.background | Where-Object { $_ -ne $Done })
        }
        if ($Started -and @($Tally.background) -notcontains $Started) { $Tally.background = @($Tally.background) + $Started }
    }
}

function Read-NewTranscriptBytes([string]$Transcript, $Tally) {
    $Stream = [System.IO.File]::Open($Transcript, 'Open', 'Read', 'ReadWrite, Delete')
    try {
        $Stream.Position = $Tally.offset
        $Bytes = New-Object byte[] ($Stream.Length - $Tally.offset)
        $Read = 0
        while ($Read -lt $Bytes.Length) {
            $Got = $Stream.Read($Bytes, $Read, $Bytes.Length - $Read)
            if ($Got -le 0) { break }
            $Read += $Got
        }
        return ,$Bytes
    } finally { $Stream.Dispose() }
}

function Update-SessionTally([string]$TallyPath, [string]$Transcript) {
    $Tally = $null
    if (Test-Path -LiteralPath $TallyPath) { try { $Tally = [System.IO.File]::ReadAllText($TallyPath) | ConvertFrom-Json } catch {} }
    $Size = if (Test-Path -LiteralPath $Transcript) { (Get-Item -LiteralPath $Transcript).Length } else { 0 }
    if ($Tally -and $null -eq $Tally.background) { $Tally | Add-Member -NotePropertyName background -NotePropertyValue @() }
    if (-not $Tally -or $Tally.transcript -ne $Transcript -or $Tally.offset -gt $Size) {
        $Tally = New-SessionTally $Transcript
        [System.IO.File]::WriteAllText($TallyPath, ($Tally | ConvertTo-Json -Compress), $Utf8)
    }
    if ($Size -le $Tally.offset) { return $Tally }

    $Bytes = Read-NewTranscriptBytes $Transcript $Tally
    # Linha ainda sendo escrita fica para a proxima leitura.
    $End = [array]::LastIndexOf($Bytes, [byte]10)
    if ($End -lt 0) { return $Tally }
    foreach ($Line in $Utf8.GetString($Bytes, 0, $End).Split("`n")) {
        $IsBackground = $Line -match 'backgroundTaskId|in background with ID|moved to the background|Async agent launched|<task-notification>|Successfully stopped task'
        $IsUsage = $Line -match '"usage"' -and $Line -match '"assistant"'
        if (-not $IsBackground -and -not $IsUsage) { continue }
        try { $O = $Line | ConvertFrom-Json } catch { continue }
        if ($IsBackground) { Update-BackgroundTasks $Tally $O }
        if (-not $IsUsage) { continue }
        if (-not $O -or $O.isSidechain -eq $true) { continue }
        $U = $O.message.usage
        $Id = $O.message.id
        # Uma mensagem ocupa varias linhas seguidas, todas com o mesmo usage.
        if (-not $U -or -not $Id -or $Id -eq $Tally.last_id) { continue }
        $Tally.last_id = $Id
        $Tally.input += [long]$U.input_tokens
        $Tally.cache_write += [long]$U.cache_creation_input_tokens
        $Tally.cache_read += [long]$U.cache_read_input_tokens
        $Tally.output += [long]$U.output_tokens
    }
    $Tally.offset += $End + 1
    [System.IO.File]::WriteAllText($TallyPath, ($Tally | ConvertTo-Json -Compress), $Utf8)
    return $Tally
}

function Write-ContextState([string]$Zone, [int]$SoftTokens, [int]$CapTokens, [double]$CapPct, [int]$TotalTokens, [int]$WindowTokens) {
    if (-not $CtxBase) { return }
    try {
        [void](New-Item -ItemType Directory -Force -Path (Split-Path $CtxBase))
        $Tally = Update-SessionTally "$CtxBase.tally.json" $In.transcript_path
        $State = [ordered]@{
            zone = $Zone; soft = $SoftTokens; cap = $CapTokens; pct_cap = $CapPct; total = $TotalTokens; window = $WindowTokens
            background = @($Tally.background).Count
            session = [ordered]@{ input = $Tally.input; cache_write = $Tally.cache_write; cache_read = $Tally.cache_read; output = $Tally.output; cost_usd = [double]$In.cost.total_cost_usd }
            at = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
        }
        [System.IO.File]::WriteAllText("$CtxBase.json", ($State | ConvertTo-Json -Compress), $Utf8)
    } catch {}
}

# Segmento modelo + effort. Campos do JSON da statusLine (claude 2.1.259):
# model.display_name, effort.level (so aparece em modelo que suporta) e fast_mode.
$ModelName = $In.model.display_name
if (-not $ModelName) { $ModelName = $In.model.id }
# display_name vem como "Opus 5 (1M context)". Mantem o tamanho da janela, corta
# a palavra "context" e os parenteses: "Opus 5 1M".
$ModelName = $ModelName -replace '\s*\((\S+)\s+context\)', ' $1'
$ModelName = $ModelName -replace '\s*\(.*\)', ''
if ($ModelName) {
    $Effort = $In.effort.level
    $Label = $ModelName
    if ($Effort) { $Label = "$ModelName/$Effort" }
    if ($In.fast_mode) { $Label = "$Label fast" }
    Write-Seg $Label 111
}

$Used = 0; $Window = 0; $Out = 0
$Cw = $In.context_window
if ($Cw) {
    $Used   = [int]$Cw.total_input_tokens
    $Out    = [int]$Cw.total_output_tokens
    $Window = [int]$Cw.context_window_size
}

if ($Used -le 0 -and $In.transcript_path -and (Test-Path -LiteralPath $In.transcript_path)) {
    $Lines = Get-Content -LiteralPath $In.transcript_path
    for ($i = $Lines.Count - 1; $i -ge 0; $i--) {
        if ($Lines[$i] -notmatch '"usage"') { continue }
        try { $O = $Lines[$i] | ConvertFrom-Json } catch { continue }
        if ($O.isSidechain -eq $true) { continue }
        $U = $O.message.usage
        if (-not $U) { continue }
        $Used = [int]$U.input_tokens + [int]$U.cache_creation_input_tokens + [int]$U.cache_read_input_tokens
        $Out  = [int]$U.output_tokens
        break
    }
}
if ($Used -le 0) {
    Write-ContextState 'SMART' 0 0 0 0 0
    exit 0
}

if ($Window -le 0) { $Window = 200000 }
if ($env:CLAUDE_CONTEXT_WINDOW) { $Window = [int]$env:CLAUDE_CONTEXT_WINDOW }
if ($Used -gt $Window) { $Window = 1000000 }

$Total = $Used + $Out

# Dois limites, severidades diferentes (decisao do usuario, 2026-09-04):
#  - cap  = 40% da janela: limite duro, nunca ultrapassar.
#  - soft = 120k tokens: alvo de sessao de planejamento; tarefa de codigo pode
#    passar, entao estourar o soft avisa mas nao alarma.
$Cap  = [int](0.40 * $Window)
$Soft = 120000
if ($env:CLAUDE_HARD_CAP)    { $Cap  = [int]$env:CLAUDE_HARD_CAP }
if ($env:CLAUDE_SOFT_TARGET) { $Soft = [int]$env:CLAUDE_SOFT_TARGET }
$HasSoft = $Soft -lt $Cap

$PctCap  = [math]::Round(100.0 * $Total / $Cap, 1)

if ($Total -ge $Cap) {
    $Zone = 'DUMB'
} elseif ($PctCap -ge 85) {
    $Zone = 'EDGE'
} elseif ($HasSoft -and $Total -ge $Soft) {
    $Zone = 'CODE'
} else {
    $Zone = 'SMART'
}

Write-ContextState $Zone $Soft $Cap $PctCap $Total $Window

# Medidores no visual da faixa do mod skins (svg-usage.ts usageLine): 8 blocos de 12.5%,
# percentual em destaque e rotulo apagado, nas cores da skin graphite.
$Accent = '236;233;226'; $Fg = '216;213;206'; $Muted = '143;141;134'; $Warn = '184;181;175'; $Err = '196;95;87'
function Write-Meter([double]$Percent, [string]$Label, [string]$BarRgb) {
    $P = [int][math]::Round([math]::Max(0, [math]::Min(100, $Percent)))
    $Filled = [int][math]::Round($P / 12.5)
    $Bar = ([string][char]0x25B0 * $Filled) + ([string][char]0x25B1 * (8 - $Filled))
    [Console]::Write("  ${Esc}[38;2;${BarRgb}m${Bar}${Esc}[0m ${Esc}[1;38;2;${Fg}m${P}%${Esc}[0m ${Esc}[38;2;${Muted}m${Label}${Esc}[0m")
}
function Get-LimitRgb([double]$Percent) {
    if ($Percent -ge 95) { return $Err }
    if ($Percent -ge 80) { return $Warn }
    return $Accent
}
# Tempo ate o reset no formato do mod skins (countdownOf): 3d4h, 1h05, 12m, now.
function Format-Countdown($ResetsAt) {
    if ($null -eq $ResetsAt) { return '' }
    $Minutes = [int][math]::Ceiling(([double]$ResetsAt - [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()) / 60)
    if ($Minutes -le 0) { return 'now' }
    $Days = [math]::Floor($Minutes / 1440); $Hours = [math]::Floor(($Minutes % 1440) / 60); $Rest = $Minutes % 60
    if ($Days -gt 0) { return "${Days}d${Hours}h" }
    if ($Hours -gt 0) { return ('{0}h{1:00}' -f $Hours, $Rest) }
    return "${Rest}m"
}

# Contexto contra o cap; as zonas viram cor: alvo de 120k passado avisa, 85% do cap alarma.
$CtxRgb = switch ($Zone) { 'DUMB' { $Err } 'EDGE' { $Err } 'CODE' { $Warn } default { $Accent } }
Write-Meter $PctCap 'context' $CtxRgb
# Rotulo como o limitLabel do mod skins: five_hour -> 5h, seven_day -> 7d, e o resto do nome
# segue (um seven_day_fable futuro vira "7d fable"). spend_limit so existe atras de um Claude
# apps gateway; e o unico limite documentado que pode ser mensal.
function Get-LimitLabel([string]$Kind, $Limit) {
    if ($Kind -eq 'spend_limit') {
        switch ([string]$Limit.period) { 'daily' { return 'dia' } 'weekly' { return 'semana' } 'monthly' { return "m$([char]0xEA)s" } default { return 'gasto' } }
    }
    $Name = $Kind -replace '^five_hour', '5h' -replace '^seven_day', '7d'
    return ($Name -replace '_', ' ').Trim()
}
# Ordem documentada primeiro; qualquer janela nova que o Claude Code mandar vem depois.
$Kinds = @('five_hour', 'seven_day', 'spend_limit')
if ($In.rate_limits) { $Kinds += @($In.rate_limits.PSObject.Properties.Name | Where-Object { $Kinds -notcontains $_ }) }
foreach ($Kind in $Kinds) {
    $Limit = $In.rate_limits.$Kind
    if ($null -eq $Limit -or $null -eq $Limit.used_percentage) { continue }
    $Label = Get-LimitLabel $Kind $Limit
    $Resets = Format-Countdown $Limit.resets_at
    if ($Resets) { $Label = "$Label $([char]0xB7) $Resets" }
    Write-Meter ([double]$Limit.used_percentage) $Label (Get-LimitRgb ([double]$Limit.used_percentage))
}
if ($Zone -eq 'DUMB') { [Console]::Write("  ${Esc}[38;2;${Err}m-> /compact or /clear${Esc}[0m") }
