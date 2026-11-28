$ErrorActionPreference='Stop'
$fixture=Join-Path (Split-Path $PSScriptRoot -Parent) ('work\python-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $fixture | Out-Null
. "$PSScriptRoot\NpmToolkit.ps1" -ProjectPath $fixture -NoMenu
function Get-ToolkitSettingsPath { Join-Path $fixture 'prefs\settings.json' }
$script:Passed=0
function Check($Condition,$Label) { if (-not $Condition) { throw "FAIL: $Label" }; $script:Passed++; Write-Output "PASS: $Label" }
$base=Get-OptimizerPython -Base
$r=Invoke-OptimizerPythonProcess $base @('-I','-B','--version')
Check ($r.Code -eq 0 -and $r.Text -match 'Python 3\.') 'existing Python launches without installs'
$argsExpected=@('two words','','C:\folder\','a"b','&','%PATH%')
$r=Invoke-OptimizerPythonProcess $base (@('-I','-B','-c','import json,sys; print(json.dumps(sys.argv[1:]))')+$argsExpected)
$received=ConvertFrom-Json $r.Text
Check (($received | ConvertTo-Json -Compress) -ceq ($argsExpected | ConvertTo-Json -Compress)) 'real Python argument boundaries and literals preserved'
$oldTarget=$env:PIP_TARGET; $oldConfig=$env:PIP_CONFIG_FILE
try {
    $env:PIP_TARGET='do-not-touch'; $env:PIP_CONFIG_FILE='do-not-read'
    $r=Invoke-OptimizerPythonProcess $base @('-I','-B','-c','import os; print(os.environ.get("PIP_TARGET", "missing")); print(os.environ.get("PIP_CONFIG_FILE"))') -Pip
    Check ($r.Text -match 'missing\s+nul' -and $env:PIP_TARGET -eq 'do-not-touch' -and $env:PIP_CONFIG_FILE -eq 'do-not-read') 'pip child environment isolated without changing parent settings'
} finally { $env:PIP_TARGET=$oldTarget; $env:PIP_CONFIG_FILE=$oldConfig }
$r=Invoke-OptimizerPythonProcess $base @('-I','-B','-m','pip','--version') -Pip
Check ($r.Code -eq 0 -and $r.Text -match '^pip ') 'existing pip usable with no bootstrap or download'
$script:Queue=[Collections.Generic.Queue[string]]::new()
function Read-Host { param($Prompt) if (-not $script:Queue.Count) { throw "Unexpected prompt: $Prompt" }; $script:Queue.Dequeue() }
function Answers([string[]]$Values) { $script:Queue.Clear(); foreach($v in $Values) {$script:Queue.Enqueue($v)} }
$script:Calls=[Collections.Generic.List[object]]::new()
function Invoke-OptimizerPythonProcess {
    param($Executable,$Arguments,[switch]$Live,[switch]$Pip)
    $script:Calls.Add(@{Exe=$Executable;Args=$Arguments;Live=[bool]$Live;Pip=[bool]$Pip})
    $text=if ($Arguments -contains '--version') {'Python 3.10.11'} elseif ($Arguments -contains '-c') {"$(Join-Path $fixture '.venv')`n$base"} else {''}
    if ($script:BadPrefix) { $text="$base`n$base" }
    return @{Code=0;Text=$text;Missing=$false}
}
Answers @('no'); $null=New-OptimizerPythonEnvironment *>&1
Check ($script:Calls.Count -eq 0 -and -not (Test-Path (Join-Path $fixture '.venv'))) 'declined environment creation runs nothing'
Answers @('YES'); $out=(New-OptimizerPythonEnvironment *>&1) -join ' '
Check ($script:Calls.Count -eq 1 -and $script:Calls[0].Args -contains 'venv' -and $out -match 'Exact command:') 'approved environment command previews exact base interpreter and folder'
$script:Calls.Clear(); $out=(Edit-OptimizerPythonPackage -Operation Install) -join ' '
Check ($script:Calls.Count -eq 0 -and $out -match 'Create a project .venv first') 'package changes refuse shared Python'
$envDir=Join-Path $fixture '.venv'
New-Item -ItemType Directory -Path (Join-Path $envDir 'Scripts') -Force | Out-Null
[IO.File]::WriteAllText((Join-Path $envDir 'Scripts\python.exe'),'mock only')
[IO.File]::WriteAllText((Join-Path $envDir 'pyvenv.cfg'),'mock only')
Check ((Get-OptimizerPython) -eq (Join-Path $envDir 'Scripts\python.exe')) 'project environment takes precedence over base Python'
$script:Calls.Clear(); $out=(New-OptimizerPythonEnvironment) -join ' '
Check ($script:Calls.Count -eq 0 -and $out -match 'will not be overwritten') 'existing environment never overwritten'
$script:Calls.Clear(); Answers @('requests','no'); $null=Edit-OptimizerPythonPackage -Operation Install *>&1
Check ($script:Calls.Count -eq 1 -and -not $script:Calls[0].Live) 'cancelled install only performs scope probe'
foreach($operation in @('Install','Update','Remove')) {
    $script:Calls.Clear(); Answers @('requests','YES'); $null=Edit-OptimizerPythonPackage -Operation $operation *>&1
    $last=$script:Calls[$script:Calls.Count-1]
    Check ($script:Calls.Count -eq 2 -and $last.Live -and $last.Pip -and $last.Exe -eq (Join-Path $envDir 'Scripts\python.exe')) "$operation executes only approved project environment command"
    if ($operation -ne 'Remove') { Check ($last.Args -contains '--only-binary=:all:' -and $last.Args -contains '--no-user' -and $last.Args -contains $envDir) "$operation prevents source builds and targets environment prefix" }
}
$script:BadPrefix=$true; $script:Calls.Clear(); $out=(Edit-OptimizerPythonPackage) -join ' '
Check ($script:Calls.Count -eq 1 -and $out -match 'does not verify') 'misdirected environment interpreter blocked'
$script:BadPrefix=$false
$script:Calls.Clear(); Answers @('--target=elsewhere'); $null=Edit-OptimizerPythonPackage *>&1
Check ($script:Calls.Count -eq 1) 'package input cannot inject pip flags'
[IO.File]::WriteAllText((Join-Path $fixture 'example.py'),'print("fixture")')
$script:Calls.Clear(); Answers @('1','--output "two words"','no'); $null=Start-OptimizerPythonScript *>&1
Check ($script:Calls.Count -eq 0) 'Python script cancellation executes nothing'
Answers @('1','--output "two words"','YES'); $null=Start-OptimizerPythonScript *>&1
Check ($script:Calls.Count -eq 1 -and $script:Calls[0].Args[-1] -eq 'two words') 'script execution preserves quoted arguments after approval'
$pathsBefore=$env:PATH
Answers @('1','YES'); $null=Select-OptimizerPython *>&1
Check ($env:PATH -ceq $pathsBefore -and $script:SelectedPython) 'base selection leaves Windows PATH unchanged'
$tasks=@(Get-ToolboxCatalogue)
Check (@($tasks | Where-Object {$_.drawer -eq 'python'}).Count -eq 9) 'all nine Python tools available in toolbox'
$script:Calls.Clear(); Answers @('11','0','0'); Start-ToolkitMenu | Out-Null
Check ($script:Queue.Count -eq 0 -and $script:Calls.Count -eq 0) 'shared launcher Python menu opens and backs out without execution'
Write-Output "$script:Passed Python checks passed. Real Python/pip read-only probes used existing installations; environments and package mutations were mocked."
