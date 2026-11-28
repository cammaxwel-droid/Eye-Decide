$ErrorActionPreference='Stop'
$fixture=Join-Path (Split-Path $PSScriptRoot -Parent) ('work\toolbox-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $fixture | Out-Null
. "$PSScriptRoot\NpmToolkit.ps1" -ProjectPath $fixture -NoMenu
function Get-ToolkitSettingsPath { Join-Path $fixture 'preferences\settings.json' }
$script:Passed=0
function Check($Condition,$Label) { if (-not $Condition) { throw "FAIL: $Label" }; $script:Passed++; Write-Output "PASS: $Label" }
$script:Queue=[Collections.Generic.Queue[string]]::new()
function Answers([string[]]$Values) { $script:Queue.Clear(); foreach($v in $Values) {$script:Queue.Enqueue($v)} }
function Read-Host { param($Prompt) if (-not $script:Queue.Count) { throw "Unexpected prompt: $Prompt" }; $script:Queue.Dequeue() }
$tasks=@(Get-ToolboxCatalogue)
Check ($tasks.Count -eq 44 -and @($tasks.drawer | Sort-Object -Unique).Count -eq 9) '44 tool files loaded across nine drawers'
$handlers=Get-ToolboxHandlers
Check (@($handlers.Keys | Where-Object {$_ -notin $tasks.handler}).Count -eq 0) 'every supported tool has a drawer definition'
Answers @('1','2','2'); $out=(Start-ToolboxQuiz) -join ' '
Check ($out -match '3 of 3') 'learning show runs and explains answers'
Answers @('0'); $out=(Start-ToolboxQuiz) -join ' '
Check ($out -match 'Lesson ended') 'lesson cancellation'
Answers @('6'); $out=(Start-ToolboxDice) -join ' '
Check ($out -match 'rolled [1-6] on a 6-sided') 'local dice task runs without downloads'
Answers @('no'); $null=New-ToolboxPlayground *>&1
Check (-not (Test-Path -LiteralPath (Join-Path $fixture 'preferences'))) 'declined playground creates no files'
Answers @('YES'); $null=New-ToolboxPlayground *>&1
Check ((Test-Path -LiteralPath (Join-Path $script:ToolkitPath 'hello.js')) -and (Get-Content (Join-Path $script:ToolkitPath 'package.json') -Raw | ConvertFrom-Json).private) 'approved playground created separately and selected'
$native=Invoke-ToolkitCommand 'node.exe' @((Join-Path $script:ToolkitPath 'hello.js'))
Check ($native.Code -eq 0 -and $native.Text -match 'Hello from your NPM Optimizer practice project') 'real Node executes self-authored learning sample'
$nativeWatch=[Diagnostics.Stopwatch]::StartNew()
for($i=0;$i -lt 20;$i++) {
    $expectedCode=if ($i % 5 -eq 0) {7} else {0}
    $native=Invoke-ToolkitCommand 'node.exe' @('-e',"process.exit($expectedCode)")
    if ($native.Missing -or $native.Code -ne $expectedCode) { throw "Native runner lost exit status on iteration $i" }
}
$nativeWatch.Stop()
Check $true 'stress: 20 sequential real Node commands preserve success and failure exit codes'
Write-Output ("Native-runner stress duration: {0:N2}s. No downloads, project scripts or installers." -f $nativeWatch.Elapsed.TotalSeconds)
$script:Calls=[Collections.Generic.List[object]]::new()
function Invoke-ToolkitCommand {
    param($Name,$Arguments,[switch]$Live)
    $script:Calls.Add(@{Name=$Name;Args=$Arguments;Live=[bool]$Live})
    $text=if ($Arguments[0] -eq 'list') { 'Git.Git Microsoft.AppInstaller' } else { '' }
    return @{Code=0;Text=$text;Missing=$false}
}
Answers @('no'); $null=Repair-ToolboxDependencies *>&1
Check ($script:Calls.Count -eq 0) 'dependency repair declined before dispatch'
Answers @('YES'); $null=Repair-ToolboxDependencies *>&1
Check ($script:Calls.Count -eq 1 -and $script:Calls[0].Args[0] -eq 'install') 'approved dependency repair uses npm install'
$script:Calls.Clear(); $out=(Repair-ToolboxCleanInstall) -join ' '
Check ($script:Calls.Count -eq 0 -and $out -match 'requires an existing npm lockfile') 'clean install refuses missing lockfile'
[IO.File]::WriteAllText((Join-Path $script:ToolkitPath 'package-lock.json'),'{}')
Answers @('YES'); $out=(Repair-ToolboxCleanInstall *>&1) -join ' '
Check ($script:Calls.Count -eq 1 -and $script:Calls[0].Args[0] -eq 'ci' -and $out -match 'removes the existing node_modules') 'clean reinstall previews destructive scope before dispatch'
$script:Calls.Clear(); Answers @('no'); $null=Repair-ToolboxCache *>&1
Check ($script:Calls.Count -eq 0) 'cache repair cancellation'
Answers @('YES'); $null=Repair-ToolboxCache *>&1
Check (($script:Calls[0].Args -join ' ') -eq 'cache verify') 'cache kit uses verify, never force clean'
$script:Calls.Clear(); Answers @('no'); $null=Install-ToolboxGit *>&1
Check ($script:Calls.Count -eq 0) 'Git installer cancellation'
Answers @('YES'); $out=(Install-ToolboxGit *>&1) -join ' '
Check ($script:Calls.Count -eq 2 -and $script:Calls[0].Args -contains 'Git.Git' -and $script:Calls[1].Args[0] -eq 'list') 'approved Git installer and installed-package check'
$script:Calls.Clear(); Answers @('YES'); $null=Install-ToolboxWinget *>&1
Check ($script:Calls[0].Args[0] -eq 'upgrade' -and $script:Calls[0].Args -contains 'Microsoft.AppInstaller') 'existing winget setup updates App Installer'
$script:Elevations=0
function Start-ToolboxMediaManager { param($ScriptPath) $script:Elevations++; return 2 }
Answers @('no'); $null=Install-ToolboxLegacyPlayer *>&1
Check ($script:Elevations -eq 0) 'Media Player cancellation never opens elevated process'
Answers @('YES'); $out=(Install-ToolboxLegacyPlayer *>&1) -join ' '
Check ($script:Elevations -eq 1 -and $out -match 'was cancelled') 'elevated manager cancellation not reported as installed'
# Test missing-winget branch without touching the Store.
$script:StoreOpens=0
function Get-Command { param($Name,$CommandType,$ErrorAction) if ($Name -eq 'winget.exe') { return }; Microsoft.PowerShell.Core\Get-Command $Name -ErrorAction SilentlyContinue }
function Open-ToolboxAppInstallerStore { $script:StoreOpens++ }
Answers @('no'); $null=Install-ToolboxWinget *>&1
Check ($script:StoreOpens -eq 0) 'missing winget Store handoff requires approval'
Answers @('YES'); $out=(Install-ToolboxWinget *>&1) -join ' '
Check ($script:StoreOpens -eq 1 -and $out -match 'Installation is not yet verified') 'Store handoff does not claim installation'
Remove-Item Function:\Get-Command
# Catalogue parser rejects unknown handlers instead of evaluating supplied strings.
$realRoot=$script:ToolboxRoot
$script:ToolboxRoot=Join-Path $fixture 'invalid-catalogue'
New-Item -ItemType Directory -Path (Join-Path $script:ToolboxRoot 'learning') -Force | Out-Null
[IO.File]::WriteAllText((Join-Path $script:ToolboxRoot 'learning\bad.json'),'{"id":"bad","name":"Bad","description":"Bad","risk":"RUN","handler":"Invoke-Expression"}')
$bad=@(Get-ToolboxCatalogue)
Check ($bad.Count -eq 0) 'unknown catalogue handler rejected'
$script:ToolboxRoot=$realRoot
$script:Calls.Clear()
$watch=[Diagnostics.Stopwatch]::StartNew()
$memoryBefore=[GC]::GetTotalMemory($true)
# 900 drawer visits, 100 searches, 100 invalid inputs, no actual tool execution.
$script:Queue.Clear()
for($round=0;$round -lt 100;$round++) {
    foreach($drawer in 1..9) { $script:Queue.Enqueue([string]$drawer); $script:Queue.Enqueue('0') }
    foreach($entry in @('F','no-such-task','invalid')) { $script:Queue.Enqueue($entry) }
}
$script:Queue.Enqueue('0')
Start-OptimizerToolbox | Out-Null
Check ($script:Queue.Count -eq 0 -and $script:Calls.Count -eq 0) 'stress: 1100 navigation/search/invalid-input cycles dispatch no commands'
function Get-ToolboxHandlers { @{fault={throw 'simulated tool failure'};cancel={Repair-ToolboxCache}} }
for($i=0;$i -lt 100;$i++) {
    Invoke-ToolboxTask ([pscustomobject]@{handler='fault';drawer='test';name='Fault';risk='CHECK';description='Test'}) | Out-Null
    Answers @('no'); Invoke-ToolboxTask ([pscustomobject]@{handler='cancel';drawer='test';name='Cancel';risk='CHANGE';description='Test'}) *> $null
}
Check (-not $script:ToolboxBusy -and $script:Calls.Count -eq 0) 'stress: 100 failures and 100 cancellations release busy state without execution'
$script:ToolboxBusy=$true
$out=(Invoke-ToolboxTask ([pscustomobject]@{handler='fault'})) -join ' '
Check ($out -match 'already running') 'reentrant dispatch blocked'
$script:ToolboxBusy=$false
$watch.Stop(); $growth=[GC]::GetTotalMemory($true)-$memoryBefore
Check ($growth -lt 128MB) 'stress: managed-memory growth stays below 128 MB'
Write-Output ("Stress duration: {0:N2}s; managed-memory change: {1:N2} MB. Serial bounded stress, not a destructive system load test." -f $watch.Elapsed.TotalSeconds,($growth/1MB))
Write-Output "$script:Passed toolbox checks passed. App installers, repairs and elevation were mocked; only self-authored local Node test code was executed."
