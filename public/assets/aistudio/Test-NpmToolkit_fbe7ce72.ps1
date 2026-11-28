#requires -Version 5.1
$ErrorActionPreference = 'Stop'
$fixture = Join-Path (Split-Path $PSScriptRoot -Parent) ('work\test-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $fixture -Force | Out-Null
. "$PSScriptRoot\NpmToolkit.ps1" -ProjectPath $fixture -NoMenu
$script:Passed = 0
function Assert-Text($Text, $Pattern, $Label) {
    if (($Text -join "`n") -notmatch $Pattern) { throw "FAIL: $Label`n$Text" }
    $script:Passed++
    Write-Output "PASS: $Label"
}
Assert-Text (Show-ToolkitProject) 'No package.json' 'missing manifest'
[IO.File]::WriteAllText((Join-Path $fixture 'package.json'), '{bad json')
Assert-Text (Show-ToolkitScripts) 'could not be read' 'malformed manifest'
[IO.File]::WriteAllText((Join-Path $fixture 'package.json'), '{"name":"fixture","version":"1.0.0","scripts":{"test":"echo DO-NOT-RUN"},"dependencies":{"is-number":"1.0.0"}}')
Assert-Text (Show-ToolkitProject) 'dependencies: 1 declared' 'dependency counts'
Assert-Text (Show-ToolkitScripts) 'test: echo DO-NOT-RUN' 'scripts listed as text'
$native = ${function:Invoke-ToolkitCommand}
function Invoke-ToolkitCommand { param($Name, $Arguments) return $script:FakeResult }
$script:FakeResult = @{ Missing=$true; Code=-1; Text='' }
Assert-Text (Show-ToolkitVersions) 'not found on PATH' 'missing executables'
Assert-Text (Show-ToolkitOutdated) 'could not run' 'missing npm registry check'
$script:FakeResult = @{ Missing=$false; Code=0; Text='{}' }
Assert-Text (Show-ToolkitOutdated) 'no outdated direct packages' 'empty successful registry result'
$script:FakeResult = @{ Missing=$false; Code=1; Text='{"sample":{"current":"1.0.0","wanted":"1.1.0","latest":"2.0.0"}}' }
Assert-Text (Show-ToolkitOutdated) 'installed=1.0.0; wanted=1.1.0; latest=2.0.0' 'exit 1 with outdated packages is success'
$script:FakeResult = @{ Missing=$false; Code=1; Text='{"sample":{"wanted":"1.0.0","latest":"2.0.0"}}' }
Assert-Text (Show-ToolkitOutdated) 'not installed / unknown' 'missing installed dependency'
foreach ($bad in @(@{Code=1;Text='{}'}, @{Code=1;Text='{"error":{"code":"E401"}}'}, @{Code=0;Text='not json'}, @{Code=2;Text='{}'})) {
    $script:FakeResult = @{Missing=$false;Code=$bad.Code;Text=$bad.Text}
    Assert-Text (Show-ToolkitOutdated) 'no up-to-date conclusion' "failed or malformed response ($($bad.Code), $($bad.Text))"
}
$script:Choices = [Collections.Generic.Queue[string]]::new()
foreach ($choice in @('wrong','3','1','0','0')) { $script:Choices.Enqueue($choice) }
function Read-Host { param($Prompt) return $script:Choices.Dequeue() }
$menu = Start-ToolkitMenu
Assert-Text $menu 'Please enter a number from 0 to 11' 'invalid menu input'
Assert-Text $menu 'DO-NOT-RUN' 'menu dispatch and exit'
Remove-Item Function:\Read-Host
Set-Item Function:\Invoke-ToolkitCommand $native
$before = (Get-FileHash -LiteralPath (Join-Path $fixture 'package.json')).Hash
Assert-Text (Show-ToolkitVersions) 'Node.js: v\d+' 'real Node version'
Assert-Text (Show-ToolkitVersions) 'npm: \d+' 'real npm version'
$live = Show-ToolkitOutdated
$live | Write-Output
Assert-Text $live 'is-number: installed=.*wanted=1.0.0; latest=' 'live registry outdated check'
$after = (Get-FileHash -LiteralPath (Join-Path $fixture 'package.json')).Hash
if ($before -ne $after -or @(Get-ChildItem -LiteralPath $fixture -Force).Count -ne 1) { throw 'Project files changed' }
$script:Passed++
Write-Output "PASS: project file hash and directory contents unchanged"
Write-Output "$script:Passed checks passed. Fixture retained: $fixture"
