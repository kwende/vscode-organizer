[CmdletBinding()]
param(
    [string]$KeybindingsPath = (Join-Path $env:APPDATA 'Code\User\keybindings.json')
)

$ErrorActionPreference = 'Stop'

$repositoryRoot = Split-Path -Parent $PSScriptRoot
$sourcePath = Join-Path $repositoryRoot 'config\keybindings.json'
$sourceBindings = Get-Content -LiteralPath $sourcePath -Raw | ConvertFrom-Json
$targetDirectory = Split-Path -Parent $KeybindingsPath

if (-not (Test-Path -LiteralPath $targetDirectory)) {
    New-Item -ItemType Directory -Path $targetDirectory -Force | Out-Null
}

if (-not (Test-Path -LiteralPath $KeybindingsPath)) {
    Copy-Item -LiteralPath $sourcePath -Destination $KeybindingsPath
    Write-Output "Created VS Code keybindings: $KeybindingsPath"
    return
}

$targetText = [IO.File]::ReadAllText($KeybindingsPath)
$originalTargetText = $targetText
$legacyAwaitSnippet = '- AWAIT @($CURRENT_YEAR-$CURRENT_MONTH-$CURRENT_DATE $CURRENT_HOUR:$CURRENT_MINUTE:$CURRENT_SECOND):'
$currentAwaitSnippet = '[ ] AWAIT @($CURRENT_YEAR-$CURRENT_MONTH-$CURRENT_DATE $CURRENT_HOUR:$CURRENT_MINUTE:$CURRENT_SECOND):'
$targetText = $targetText.Replace($legacyAwaitSnippet, $currentAwaitSnippet)
$parseableTargetText = $targetText -replace '(?m)^\s*//.*$', ''
$targetBindings = $parseableTargetText | ConvertFrom-Json
$missingBindings = @(
    $sourceBindings | Where-Object {
        $sourceBinding = $_
        -not @(
            $targetBindings | Where-Object {
                $_.key -eq $sourceBinding.key -and
                $_.command -eq $sourceBinding.command -and
                $_.args.snippet -eq $sourceBinding.args.snippet
            }
        )
    }
)

if (
    $missingBindings.Count -eq 0 -and
    $targetText -ceq $originalTargetText
) {
    Write-Output 'Organizer keybindings are already present.'
    return
}

$updatedText = $targetText

if ($missingBindings.Count -gt 0) {
    $closingBracketIndex = $targetText.LastIndexOf(']')

    if ($closingBracketIndex -lt 0) {
        throw "Could not locate the closing array bracket in $KeybindingsPath"
    }

    $beforeClosingBracket = $targetText.Substring(0, $closingBracketIndex).TrimEnd()
    $afterClosingBracket = $targetText.Substring($closingBracketIndex)
    $serializedBindings = @(
        $missingBindings | ForEach-Object {
            $json = $_ | ConvertTo-Json -Depth 10
            (($json -split "\r?\n") | ForEach-Object { "  $_" }) -join "`r`n"
        }
    )

    $separator = if ($beforeClosingBracket -match '\}') { ',' } else { '' }
    $updatedText = (
        $beforeClosingBracket +
        $separator +
        "`r`n" +
        ($serializedBindings -join ",`r`n") +
        "`r`n" +
        $afterClosingBracket
    )
}

$backupTimestamp = Get-Date -Format 'yyyyMMdd-HHmmssfff'
$backupPath = "$KeybindingsPath.$backupTimestamp.bak"
Copy-Item -LiteralPath $KeybindingsPath -Destination $backupPath

$utf8WithoutBom = New-Object System.Text.UTF8Encoding($false)
[IO.File]::WriteAllText($KeybindingsPath, $updatedText, $utf8WithoutBom)

if ($targetText -cne $originalTargetText) {
    Write-Output 'Updated the AWAIT organizer keybinding to insert [ ] AWAIT.'
}
if ($missingBindings.Count -gt 0) {
    Write-Output "Added $($missingBindings.Count) organizer keybinding(s)."
}
Write-Output "Backup: $backupPath"
