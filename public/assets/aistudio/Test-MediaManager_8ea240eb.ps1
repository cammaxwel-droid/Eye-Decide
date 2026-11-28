$ErrorActionPreference='Stop'
$path=Join-Path $PSScriptRoot 'tools\windows-apps\media-player.ps1'
$cases=@(
    @{name='installed';code=0;adds=0},@{name='approve';code=0;adds=1},@{name='cancel';code=2;adds=0},
    @{name='unavailable';code=1;adds=0},@{name='failure';code=1;adds=1},@{name='pending';code=1;adds=1}
)
foreach($case in $cases) {
    $runner=[PowerShell]::Create()
    try {
        $program={
            param($Path,$Scenario)
            $global:Scenario=$Scenario; $global:Adds=0
            function Get-WindowsCapability {
                param([switch]$Online,$Name)
                if ($global:Scenario -eq 'unavailable') { return }
                $state=if ($global:Scenario -eq 'installed' -or ($global:Adds -gt 0 -and $global:Scenario -ne 'pending')) {'Installed'} else {'NotPresent'}
                [pscustomobject]@{Name='Media.WindowsMediaPlayer~~~~0.0.12.0';State=$state}
            }
            function Add-WindowsCapability {
                param([switch]$Online,$Name)
                $global:Adds++
                if ($global:Scenario -eq 'failure') { throw 'Simulated servicing failure' }
                [pscustomobject]@{RestartNeeded=$false}
            }
            function Read-Host { param($Prompt) if ($Prompt -like 'Type YES*' -and $global:Scenario -ne 'cancel') {'YES'} else {''} }
            function Write-Host { param($Object,$ForegroundColor) }
            & $Path
            [pscustomobject]@{Code=$LASTEXITCODE;Adds=$global:Adds}
        }
        [void]$runner.AddScript($program.ToString()).AddArgument($path).AddArgument($case.name)
        $result=@($runner.Invoke())
        if ($runner.Streams.Error.Count -or $result.Count -ne 1 -or $result[0].Code -ne $case.code -or $result[0].Adds -ne $case.adds) { Write-Output ($result | ConvertTo-Json -Compress); Write-Output $runner.Streams.Error; throw "Media manager case failed: $($case.name)" }
        Write-Output "PASS: Media Player $($case.name) path (mocked Windows servicing)"
    } finally { $runner.Dispose() }
}
Write-Output '6 Media Player manager checks passed. No Windows capability cmdlets or elevated processes were executed.'
