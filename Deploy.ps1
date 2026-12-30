# Kör i PowerShell för att publicera till en befintlig Linux App Service.
[CmdletBinding(SupportsShouldProcess=$true, ConfirmImpact='High')]
param(
    [Parameter(Mandatory)][string]$ResourceGroup,
    [Parameter(Mandatory)][string]$AppName,
    [Parameter(Mandatory)][string]$Subscription
)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
$archive = Join-Path ([System.IO.Path]::GetTempPath()) ("stacking-" + [guid]::NewGuid() + ".zip")
try {
    $target = az webapp show --subscription $Subscription --resource-group $ResourceGroup --name $AppName --query '{host:defaultHostName,linux:reserved,runtime:siteConfig.linuxFxVersion}' -o json
    if ($LASTEXITCODE -ne 0) { throw 'Azure lookup failed. Check az login and subscription.' }
    $app = $target | ConvertFrom-Json
    if (-not $app.linux) { throw 'This script requires Linux App Service.' }
    Write-Host "Target: $($app.host) $($app.runtime)"
    node test.cjs
    if ($LASTEXITCODE -ne 0) { throw 'Calculation tests failed.' }
    node http-test.cjs
    if ($LASTEXITCODE -ne 0) { throw 'HTTP tests failed.' }
    if ($PSCmdlet.ShouldProcess($app.host, 'Replace deployed app with this version')) {
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        [System.IO.Compression.ZipFile]::CreateFromDirectory($PSScriptRoot, $archive)
        az webapp deploy --subscription $Subscription --resource-group $ResourceGroup --name $AppName --src-path $archive --type zip
        if ($LASTEXITCODE -ne 0) { throw 'Deployment failed.' }
        Write-Host "Verify: https://$($app.host)/health"
    }
} finally {
    if (Test-Path -LiteralPath $archive) { Remove-Item -LiteralPath $archive }
    Pop-Location
}
