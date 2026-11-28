#requires -Version 5.1
$ErrorActionPreference = 'Stop'
$fixture = Join-Path (Split-Path $PSScriptRoot -Parent) ('work\actions-' + [guid]::NewGuid().ToString('N'))
$other = Join-Path $fixture 'project [two] with spaces'
New-Item -ItemType Directory -Path $other -Force | Out-Null
[IO.File]::WriteAllText((Join-Path $other 'package.json'), '{"name":"second","scripts":{"test":"echo SECOND","pretest":"echo PRE"},"dependencies":{"sample":"^1.0.0"}}')
[IO.File]::WriteAllText((Join-Path $other 'package-lock.json'), '{"name":"second","lockfileVersion":3,"packages":{}}')
. "$PSScriptRoot\NpmToolkit.ps1" -ProjectPath $fixture -NoMenu
$script:Passed = 0
$script:Calls = [Collections.Generic.List[object]]::new()
$script:Answers = [Collections.Generic.Queue[string]]::new()
$script:ViewFailure = $false
$script:AuditFailure = $false
$script:RunFailure = $false
function Read-Host { param($Prompt) if (-not $script:Answers.Count) { throw "Unexpected prompt: $Prompt" }; $script:Answers.Dequeue() }
function Show-ToolkitFolderPicker { if ($script:PickerFailure) { throw 'Simulated dialog failure' }; return $script:Answers.Dequeue() }
function Get-ToolkitSettingsPath { Join-Path $fixture 'settings.json' }
function Get-ToolkitNpxRuntime { return @{Node='node.exe';Cli='npm-cli.js'} }
function Invoke-ToolkitNpxProcess {
    param($Plan)
    $tokens = ConvertFrom-ToolkitArguments $Plan.CommandLine
    $script:Calls.Add(@{ Args=$tokens[1..($tokens.Count-1)]; Folder=$Plan.Folder; Live=$true })
    return 0
}
function Answers { param([string[]]$Values) $script:Answers.Clear(); foreach ($value in $Values) { $script:Answers.Enqueue($value) } }
function Check { param($Condition,$Label) if (-not $Condition) { throw "FAIL: $Label" }; $script:Passed++; Write-Output "PASS: $Label" }
function Invoke-ToolkitCommand {
    param($Name,$Arguments,[switch]$Live)
    $script:Calls.Add(@{ Args=$Arguments; Folder=(Get-Location).Path; Live=[bool]$Live })
    $body = '{}'; $code = 0
    switch ($Arguments[0]) {
        'view' {
            if ($script:ViewFailure) { $code=1; $body='{"error":{"code":"E404"}}' }
            else { $body='{"name":"sample","version":"1.2.3","description":"An example tool","bin":{"sample-tool":"bin.js"}}' }
        }
        'ls' { $code=1; $body='{"problems":["missing: sample@^1.0.0","invalid: another@2.0.0"],"error":{"code":"ELSPROBLEMS"}}' }
        'audit' {
            if ($script:AuditFailure) { $code=1; $body='{"error":{"code":"ENOTFOUND"}}' }
            else { $code=1; $body='{"metadata":{"vulnerabilities":{"total":1,"critical":0,"high":1,"moderate":0,"low":0,"info":0}},"vulnerabilities":{"sample":{"severity":"high","range":"<2"}}}' }
        }
        default { if ($script:RunFailure) { $code=1; $body='npm ERR! ERESOLVE conflict' } }
    }
    return @{Missing=$false;Code=$code;Text=$body}
}
Answers @(''); $null = Select-ToolkitFolder
Check ($script:ToolkitPath -eq $fixture) 'picker cancellation preserves folder'
$script:PickerFailure = $true; $null = Select-ToolkitFolder
Check ($script:ToolkitPath -eq $fixture) 'picker failure preserves folder'
$script:PickerFailure = $false
Answers @('Z:\no-such-folder-for-toolkit'); $null = Select-ToolkitFolder
Check ($script:ToolkitPath -eq $fixture) 'invalid path preserves folder'
Answers @((Join-Path $other 'package.json')); $null = Select-ToolkitFolder
Check ($script:ToolkitPath -eq $fixture) 'file path rejected'
Answers @($other); $null = Select-ToolkitFolder
Check ($script:ToolkitPath -eq $other) 'picked path with spaces and brackets selected literally'
Check ((Show-ToolkitProject) -match 'Name: second') 'inspection follows selected folder'
$before = @(Get-ChildItem -LiteralPath $other -File | Get-FileHash | ForEach-Object { $_.Hash }) -join ','
foreach ($response in @('','no','yes')) {
    $script:Calls.Clear(); Answers @('sample',$response)
    $output = (Install-ToolkitPackage *>&1) -join "`n"
    Check ($script:Calls.Count -eq 1 -and $script:Calls[0].Args[0] -eq 'view') "install cancelled for '$response'"
    Check ($output -match 'An example tool' -and $output -match 'Exact command: npm.cmd install .*sample@1.2.3') 'package details and exact command precede approval'
}
$script:Calls.Clear(); Answers @('sample','YES'); $output = (Install-ToolkitPackage *>&1) -join "`n"
Check ($script:Calls.Count -eq 2 -and $script:Calls[1].Args[-1] -eq 'sample@1.2.3' -and $script:Calls[1].Live) 'approved install pins reviewed version'
Check ($script:Calls[1].Folder -eq $other) 'install runs in selected project'
$script:Calls.Clear(); Answers @('sample & whoami'); $null = Install-ToolkitPackage *>&1
Check ($script:Calls.Count -eq 0) 'shell syntax rejected before lookup'
$script:ViewFailure=$true; $script:Calls.Clear(); Answers @('sample'); $output=(Install-ToolkitPackage *>&1) -join "`n"
Check ($script:Calls.Count -eq 1 -and $output -match 'Nothing will be installed') 'failed metadata blocks installation'
$script:ViewFailure=$false
$script:Calls.Clear(); Answers @('1','YES'); $output=(Start-ToolkitScript *>&1) -join "`n"
Check ($script:Calls.Count -eq 1 -and $script:Calls[0].Args[0] -eq 'run-script' -and $script:Calls[0].Args[-1] -eq 'test') 'selected script only dispatched after approval'
Check ($output -match 'echo SECOND' -and $output -match 'echo PRE') 'script body and hooks previewed'
$script:Calls.Clear(); Answers @('1',''); $null=Start-ToolkitScript *>&1
Check ($script:Calls.Count -eq 0) 'script cancellation does not execute'
$script:Calls.Clear(); Answers @('999'); $null=Start-ToolkitScript *>&1
Check ($script:Calls.Count -eq 0) 'invalid script selection does not execute'
$script:Calls.Clear(); Answers @('1','YES'); $null=Update-ToolkitPackage *>&1
Check ($script:Calls.Count -eq 1 -and $script:Calls[0].Args[0] -eq 'update' -and $script:Calls[0].Args[-1] -eq 'sample') 'only selected update dispatched'
$script:Calls.Clear(); Answers @('1','no'); $null=Update-ToolkitPackage *>&1
Check ($script:Calls.Count -eq 0) 'update cancellation does not execute'
$script:Calls.Clear(); Answers @('sample','1','','YES'); $output=(Start-ToolkitNpx *>&1) -join "`n"
Check ($script:Calls.Count -eq 2 -and ($script:Calls[1].Args -join ' ') -eq 'exec --yes --global=false --workspaces=false --package=sample@1.2.3 -- sample-tool') 'NPX dispatch matches reviewed version and executable'
$script:Calls.Clear(); Answers @('sample','1','',''); $null=Start-ToolkitNpx *>&1
Check ($script:Calls.Count -eq 1) 'NPX cancellation only allows metadata lookup'
$script:Calls.Clear(); $output=(Show-ToolkitHealth) -join "`n"
Check ($output -match 'Missing dependency' -and $output -match 'does not meet requirements') 'missing and invalid dependencies explained'
Check ($output -match 'Known vulnerable packages: 1' -and $output -match 'sample: high') 'vulnerability findings explained'
Check (($script:Calls | Where-Object { $_.Args[0] -notin @('ls','audit') }).Count -eq 0) 'health checks never dispatch fixes'
$script:AuditFailure=$true; $output=(Show-ToolkitHealth) -join "`n"
Check ($output -match 'Vulnerability check was incomplete' -and $output -notmatch 'Known vulnerable packages: 0') 'audit failure never reports clean'
$script:AuditFailure=$false
$script:RunFailure=$true; Answers @('1','YES'); $output=(Update-ToolkitPackage *>&1) -join "`n"
Check ($output -match 'incompatible dependency versions' -and $output -match 'partial changes') 'failed action explained without retry or rollback'
$script:RunFailure=$false
Check (((Show-ToolkitDiagnostics @{Missing=$false;Code=0;Text='npm WARN deprecated old-package'}) -join ' ') -match 'marked.*deprecated') 'deprecation warning translated'
Check (((Show-ToolkitDiagnostics @{Missing=$false;Code=0;Text='npm WARN unfamiliar'}) -join ' ') -match 'no specific translation') 'unknown warning acknowledged'
$script:Calls.Clear(); Answers @('2','1',$fixture,'0','7','2','0','0'); $output=(Start-ToolkitMenu *>&1) -join "`n"
Check ($script:ToolkitPath -eq $fixture -and $output -match 'Only exact uppercase YES') 'folder selection and help wired into menu'
$after = @(Get-ChildItem -LiteralPath $other -File | Get-FileHash | ForEach-Object { $_.Hash }) -join ','
Check ($before -eq $after -and @(Get-ChildItem -LiteralPath $other -Force).Count -eq 2) 'fixture files unchanged by mocked action tests'
Write-Output "$script:Passed checks passed. Mutating commands were mocked; no real installs, updates, scripts or NPX tools were run."
