$ErrorActionPreference='Stop'
$fixture=Join-Path (Split-Path $PSScriptRoot -Parent) ('work\workspace-ui-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $fixture | Out-Null
. "$PSScriptRoot\NpmToolkit.ps1" -ProjectPath $fixture -NoMenu
function Get-ToolkitSettingsPath { Join-Path $fixture 'prefs\settings.json' }
$script:Passed=0
function Check($Condition,$Label) { if(-not $Condition){throw "FAIL: $Label"}; $script:Passed++; "PASS: $Label" }
$script:Queue=[Collections.Generic.Queue[string]]::new()
function Read-Host { param($Prompt) if(-not $script:Queue.Count){throw "Unexpected prompt: $Prompt"}; $script:Queue.Dequeue() }
function Answers([string[]]$Values){$script:Queue.Clear();foreach($v in $Values){$script:Queue.Enqueue($v)}}
$out=(Show-OptimizerDashboard *>&1)-join ' '
Check ($out -match 'No runnable scripts' -and -not (Test-Path (Get-OptimizerSavedTaskPath))) 'empty dashboard reads only'
[IO.File]::WriteAllText((Join-Path $fixture 'package.json'),'{"name":"fixture","scripts":{"test":"echo current","pretest":"echo hook"}}')
[IO.File]::WriteAllText((Join-Path $fixture 'hello.py'),'print("hello")')
$out=(Show-OptimizerDashboard *>&1)-join ' '
Check ($out -match 'fixture' -and $out -match '1 top-level' -and $out -match 'npm scripts: test, pretest') 'mixed folder dashboard'
$manifestHash=Get-OptimizerFileHash (Join-Path $fixture 'package.json')
Answers @('1','1','"two words" &','My test','no'); $null=New-OptimizerSavedTask *>&1
Check (-not (Test-Path (Get-OptimizerSavedTaskPath))) 'declined save creates no file'
Answers @('1','1','"two words" &','My test','YES'); $null=New-OptimizerSavedTask *>&1
$tasks=@(Read-OptimizerSavedTasks)
Check ($tasks.Count -eq 1 -and $tasks[0].arguments[0] -eq 'two words' -and $tasks[0].arguments[1] -eq '&') 'saved argument boundaries round trip'
$task=$tasks[0]; $script:Calls=0
function Get-ToolkitNpxRuntime { @{Node='C:\node.exe';Cli='C:\npm-cli.js'} }
function Invoke-ToolkitNpxProcess { param($Plan) $script:Calls++; $script:Plan=$Plan; return 0 }
Answers @('no'); $null=Start-OptimizerSavedTask $task *>&1
Check ($script:Calls -eq 0 -and $script:OptimizerLastResult.Status -eq 'Cancelled') 'declined replay executes nothing'
Answers @('YES'); $out=(Start-OptimizerSavedTask $task *>&1)-join ' '
Check ($script:Calls -eq 1 -and $script:Plan.Folder -eq $fixture -and $out -match 'Exact command:' -and $out -match 'echo current' -and $out -match 'echo hook') 'approved replay previews current body hooks command and working folder'
Check ($script:Plan.CommandLine -match '"two words"' -and $script:ToolkitPath -eq $fixture) 'arguments quoted and project restored'
$hash=Get-OptimizerFileHash (Get-OptimizerSavedTaskPath)
try { Write-OptimizerSavedTasks @($task) 'stale'; throw 'expected stale rejection' } catch { Check ($_.Exception.Message -match 'changed since preview') 'stale save refused' }
Check ((Get-OptimizerFileHash (Get-OptimizerSavedTaskPath)) -eq $hash) 'stale save preserves file'
$npx=$task | ConvertTo-Json -Depth 5 | ConvertFrom-Json
$npx.id=[guid]::NewGuid().ToString('N'); $npx.kind='npx'; $npx.package='cowsay'; $npx.version='1.6.0'; $npx.target='cowsay'
Answers @('YES'); $out=(Start-OptimizerSavedTask $npx *>&1)-join ' '
Check ($script:Plan.CommandLine -match 'cowsay@1.6.0' -and $out -match 'May download') 'NPX replay pins version and warns before approval'
Answers @('2','1','','Python hello','YES'); $null=New-OptimizerSavedTask *>&1
Check (@(Read-OptimizerSavedTasks).Count -eq 2) 'saving Python task preserves npm entry'
$script:PythonCalls=0
function Get-OptimizerPython { 'C:\python.exe' }
function Invoke-OptimizerPythonApproved {
    param($Executable,$Arguments,$Impact)
    $script:PythonCalls++
    $script:PythonArgs=$Arguments
    Set-OptimizerLastResult 'Python command' 'Success' 0 'Mock Python output.'
}
$python=@(Read-OptimizerSavedTasks)[1]; $null=Start-OptimizerSavedTask $python
Check ($script:PythonCalls -eq 1 -and $script:PythonArgs[0] -eq '-B') 'Python replay uses existing approved runner'
Check ($script:OptimizerLastResult.Title -eq $python.name -and $script:OptimizerLastResult.Folder -eq $fixture) 'Python result uses its saved task name and folder'
Set-OptimizerLastResult 'long output' 'Failed' 1 ((1..90 | ForEach-Object {"line $_"}) -join "`n")
Check (($script:OptimizerLastResult.Output -split "`n").Count -eq 60) 'last result bounded to sixty lines'
Set-OptimizerLastResult 'secret' 'Failed' 1 'token=abc https://user:pass@example.test'
Check ($script:OptimizerLastResult.Output -notmatch 'abc|user:pass') 'common credentials redacted'
$null=Invoke-OptimizerMenuAction {throw 'example failure'} 'test failure' *>&1
Check ($script:OptimizerLastResult.Status -eq 'Error') 'action failure retained without crashing menu'
$null=Invoke-OptimizerMenuAction {'plain result'} 'plain check'
Check ($script:OptimizerLastResult.Status -eq 'Returned' -and $script:OptimizerLastResult.Output -eq 'plain result') 'unclassified action does not claim success'
Answers @('D','T','B','L','','Q'); $null=Start-ToolkitMenu *>&1
Check ($script:Queue.Count -eq 0) 'dashboard saved tasks last result and quit shortcuts navigate'
Answers @('B'); $null=Show-ToolkitCategory 'test' @(@{Label='test';Action={throw 'must not execute'}}) *>&1
Check ($script:Queue.Count -eq 0) 'B returns from category without execution'
Check ((Get-OptimizerFileHash (Join-Path $fixture 'package.json')) -eq $manifestHash) 'project manifest preserved'
$path=Get-OptimizerSavedTaskPath
$projectA=(New-Item -ItemType Directory -Path (Join-Path $fixture 'project-a')).FullName
[IO.File]::WriteAllText((Join-Path $projectA 'package.json'),'{"name":"fixture-a"}')
$script:ToolkitPath=$projectA
$script:ExitCode=0
$script:LaunchFailure=$false
function Invoke-ToolkitNpxProcess {
    param($Plan)
    $script:Calls++
    $script:Plan=$Plan
    if ($script:LaunchFailure) { throw 'simulated launch failure' }
    return $script:ExitCode
}
function Invoke-ReplayMenu([string[]]$Approval) {
    $script:Calls=0
    Answers (@('T','2','1')+$Approval+@('L','','D','B','Q'))
    $out=(Start-ToolkitMenu *>&1)-join "`n"
    if ($script:Queue.Count) { throw 'Menu did not use all the replay inputs.' }
    return $out
}
$folderLine='(?m)^  Folder +'+[regex]::Escape($fixture)+'\r?$'
$dashboardFolder='(?m)^  Project +'+[regex]::Escape($projectA)+'\r?$'
$out=Invoke-ReplayMenu @('YES')
$result=$script:OptimizerLastResult
Check ($script:Calls -eq 1 -and $script:Plan.Folder -eq $fixture) 'T runs approved replay exactly once in project B'
Check ($result.Folder -eq $fixture -and $result.Title -eq $task.name -and $result.Status -eq 'Success' -and $result.Code -eq 0 -and $result.Time -match '^\d{4}-\d{2}-\d{2}') 'L preserves the saved task name, project B, time and successful exit'
Check ($out -match $folderLine -and $out -match 'RESULT \| Last result' -and $out -match 'INPUT \| Press Enter to return') 'L displays the replay result from the saved-tasks menu'
Check ($script:ToolkitPath -eq $projectA -and $out -match $dashboardFolder -and $out -match 'DASHBOARD \| Project dashboard' -and $out -match 'npm project: fixture-a') 'D shows the selected project A after replay'
Check ($out -match '(?s)MENU \| NPM Optimizer.*INPUT.*MENU \| Saved tasks.*REVIEW \| My test.*CONFIRM.*OUTPUT \| My test.*RESULT \| L\. Last result.*RESULT \| Last result') 'menu input review confirmation command output and result have distinct headings in order'

$out=Invoke-ReplayMenu @('yes')
$result=$script:OptimizerLastResult
Check ($script:Calls -eq 0 -and $result.Title -eq $task.name -and $result.Folder -eq $fixture -and $result.Status -eq 'Cancelled' -and $null -eq $result.Code -and $out -match 'Cancelled\. Saved task did not run\.' -and $out -notmatch 'OUTPUT \| My test') 'declining exact YES runs nothing and L shows the cancelled task in B'

$script:ExitCode=7
$out=Invoke-ReplayMenu @('YES')
$result=$script:OptimizerLastResult
Check ($script:Calls -eq 1 -and $result.Folder -eq $fixture -and $result.Status -eq 'Failed' -and $result.Code -eq 7 -and $out -match 'Saved task failed with exit code 7') 'nonzero process exit is a failure attached to B'
$script:LaunchFailure=$true
$out=Invoke-ReplayMenu @('YES')
$result=$script:OptimizerLastResult
Check ($script:Calls -eq 1 -and $script:ToolkitPath -eq $projectA -and $result.Folder -eq $fixture -and $result.Status -eq 'Error' -and $out -match 'simulated launch failure') 'launch exception records the saved folder and restores A'

$missing=$task | ConvertTo-Json -Depth 5 | ConvertFrom-Json
$missing.project=Join-Path $fixture 'missing-folder'
Write-OptimizerSavedTasks @($missing) (Get-OptimizerFileHash $path)
$out=Invoke-ReplayMenu @()
$result=$script:OptimizerLastResult
Check ($script:Calls -eq 0 -and $result.Folder -eq $missing.project -and $result.Status -eq 'Unavailable' -and $out -match 'Saved project is unavailable' -and $out -notmatch '(?m)^  CONFIRM') 'missing saved project is visible without a prompt or dispatch'

$missing.project=$projectA
Write-OptimizerSavedTasks @($missing) (Get-OptimizerFileHash $path)
$out=Invoke-ReplayMenu @()
Check ($script:Calls -eq 0 -and $script:OptimizerLastResult.Status -eq 'Unavailable' -and $out -match 'Saved npm script is missing') 'manifest without a saved script shows unavailable'

$null=Invoke-OptimizerMenuAction {
    Set-OptimizerLastResult 'Recorded title' 'Failed' 9 'Original output.' -Folder $fixture
    $script:OptimizerLastResult.Time='2001-02-03 04:05:06'
    'Added output: token=fixture-secret'
} 'Different menu label' *>&1
$result=$script:OptimizerLastResult
Check ($result.Title -eq 'Recorded title' -and $result.Folder -eq $fixture -and $result.Time -eq '2001-02-03 04:05:06' -and $result.Status -eq 'Failed' -and $result.Code -eq 9) 'adding captured text preserves the original result metadata'
Check ($result.Output -match 'Original output\.' -and $result.Output -match 'Added output: token=\[redacted\]' -and $result.Output -notmatch 'fixture-secret') 'original and appended output are retained with credential patterns redacted'
Set-OptimizerLastResult 'long secret' 'Failed' 1 ('token=' + ('s' * 13000))
Check ($script:OptimizerLastResult.Output -eq 'token=[redacted]') 'long token is redacted before the output character limit'
Set-OptimizerLastResult 'large output' 'Success' 0 ('x' * 13000)
Check ($script:OptimizerLastResult.Output.Length -eq 12000) 'captured text is capped at 12,000 characters'
Check ((Get-OptimizerFileHash (Join-Path $fixture 'package.json')) -eq $manifestHash) 'replays preserve the saved project manifest'
[IO.File]::WriteAllText($path,(@{schema=1;tasks=@($task,$task)} | ConvertTo-Json -Depth 10))
try {$null=Read-OptimizerSavedTasks; throw 'expected duplicate rejection'} catch { Check ($_.Exception.Message -match 'Duplicate saved-task') 'duplicate task identity rejected' }
[IO.File]::WriteAllText($path,'bad json'); $hash=Get-OptimizerFileHash $path
try {$null=Read-OptimizerSavedTasks; throw 'expected invalid rejection'} catch { Check ((Get-OptimizerFileHash $path) -eq $hash) 'malformed task file preserved' }
"$script:Passed workspace UI checks passed. Replay processes mocked; no downloads or project commands executed."
