[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

$repositoryRoot = Split-Path -Parent $PSScriptRoot
$extensionDirectories = Get-ChildItem `
    -LiteralPath (Join-Path $repositoryRoot 'extensions') `
    -Directory

foreach ($extensionDirectory in $extensionDirectories) {
    $packagePath = Join-Path $extensionDirectory.FullName 'package.json'
    $package = Get-Content -LiteralPath $packagePath -Raw | ConvertFrom-Json

    Write-Output "Checking $($package.publisher).$($package.name)@$($package.version)"
    & node --check (Join-Path $extensionDirectory.FullName 'extension.js')

    if ($LASTEXITCODE -ne 0) {
        throw "JavaScript syntax validation failed for $($extensionDirectory.Name)"
    }

    Get-ChildItem `
        -LiteralPath (Join-Path $extensionDirectory.FullName 'test') `
        -Filter '*.test.js' `
        -File | ForEach-Object {
            & node $_.FullName

            if ($LASTEXITCODE -ne 0) {
                throw "Test failed: $($_.FullName)"
            }
        }
}

$temporaryDirectory = Join-Path `
    ([IO.Path]::GetTempPath()) `
    "vscode-organizer-test-$([guid]::NewGuid())"
$temporaryKeybindings = Join-Path $temporaryDirectory 'keybindings.json'

try {
    New-Item -ItemType Directory -Path $temporaryDirectory | Out-Null
@'
// Preserve JSONC comments in real VS Code keybinding files.
[
  {
    "key": "ctrl+shift+x",
    "command": "example.command"
  },
  {
    "key": "ctrl+alt+d a",
    "command": "editor.action.insertSnippet",
    "when": "editorTextFocus",
    "args": {
      "snippet": "- AWAIT @($CURRENT_YEAR-$CURRENT_MONTH-$CURRENT_DATE $CURRENT_HOUR:$CURRENT_MINUTE:$CURRENT_SECOND):"
    }
  }
]
'@ | Set-Content -LiteralPath $temporaryKeybindings -Encoding utf8

    & (Join-Path $PSScriptRoot 'Install-Keybindings.ps1') `
        -KeybindingsPath $temporaryKeybindings
    & (Join-Path $PSScriptRoot 'Install-Keybindings.ps1') `
        -KeybindingsPath $temporaryKeybindings

    $mergedText = Get-Content `
        -LiteralPath $temporaryKeybindings `
        -Raw
    $mergedBindings = ($mergedText -replace '(?m)^\s*//.*$', '') |
        ConvertFrom-Json

    if ($mergedBindings.Count -ne 7) {
        throw "Expected 7 merged keybindings, found $($mergedBindings.Count)"
    }

    $awaitBindings = @(
        $mergedBindings | Where-Object {
            $_.key -eq 'ctrl+alt+d a' -and
            $_.command -eq 'editor.action.insertSnippet'
        }
    )

    if (
        $awaitBindings.Count -ne 1 -or
        -not $awaitBindings[0].args.snippet.StartsWith('[ ] AWAIT @(')
    ) {
        throw 'Expected the legacy AWAIT shortcut to be migrated in place.'
    }
}
finally {
    if (Test-Path -LiteralPath $temporaryDirectory) {
        $resolvedTemporaryDirectory = (
            Resolve-Path -LiteralPath $temporaryDirectory
        ).Path
        $resolvedTempRoot = (Resolve-Path -LiteralPath ([IO.Path]::GetTempPath())).Path

        if ($resolvedTemporaryDirectory.StartsWith($resolvedTempRoot)) {
            Remove-Item -LiteralPath $resolvedTemporaryDirectory -Recurse -Force
        }
    }
}

Write-Output 'All tests passed.'
