[CmdletBinding()]
param(
    [switch]$SkipKeybindings,
    [switch]$SkipTests
)

$ErrorActionPreference = 'Stop'

$repositoryRoot = Split-Path -Parent $PSScriptRoot
$artifactsDirectory = Join-Path $repositoryRoot '.artifacts'

if (-not (Get-Command code -ErrorAction SilentlyContinue)) {
    throw 'The VS Code command-line tool "code" is not available on PATH.'
}

if (-not (Get-Command npx -ErrorAction SilentlyContinue)) {
    throw 'The Node.js command-line tool "npx" is not available on PATH.'
}

if (-not $SkipTests) {
    & (Join-Path $PSScriptRoot 'Test.ps1')
}

New-Item -ItemType Directory -Path $artifactsDirectory -Force | Out-Null

$extensionDirectories = Get-ChildItem `
    -LiteralPath (Join-Path $repositoryRoot 'extensions') `
    -Directory

foreach ($extensionDirectory in $extensionDirectories) {
    $packagePath = Join-Path $extensionDirectory.FullName 'package.json'
    $package = Get-Content -LiteralPath $packagePath -Raw | ConvertFrom-Json
    $artifactName = (
        "$($package.publisher).$($package.name)-$($package.version).vsix"
    )
    $artifactPath = Join-Path $artifactsDirectory $artifactName

    Push-Location $extensionDirectory.FullName

    try {
        & npx --yes '@vscode/vsce' package `
            --allow-missing-repository `
            --out $artifactPath

        if ($LASTEXITCODE -ne 0) {
            throw "Packaging failed for $($extensionDirectory.Name)"
        }
    }
    finally {
        Pop-Location
    }

    & code --install-extension $artifactPath --force

    if ($LASTEXITCODE -ne 0) {
        throw "VS Code installation failed for $artifactName"
    }
}

if (-not $SkipKeybindings) {
    & (Join-Path $PSScriptRoot 'Install-Keybindings.ps1')
}

Write-Output ''
Write-Output 'Installed organizer extensions:'
& code --list-extensions --show-versions |
    Select-String -Pattern '^brush\.(codex-deeplinks|progress-await-highlighter)@'
Write-Output ''
Write-Output 'Run "Developer: Reload Window" in VS Code to activate updates.'

