$ErrorActionPreference='Stop'
$fixture=Join-Path (Split-Path $PSScriptRoot -Parent) ('work\optimizer-'+[guid]::NewGuid().ToString('N'))
$project=Join-Path $fixture 'project'
New-Item -ItemType Directory -Path $project -Force | Out-Null
. "$PSScriptRoot\NpmToolkit.ps1" -ProjectPath $project -NoMenu
function Get-ToolkitSettingsPath { Join-Path $fixture 'preferences\settings.json' }
$script:Passed=0
function Check($Condition,$Label) { if (-not $Condition) { throw "FAIL: $Label" }; $script:Passed++; Write-Output "PASS: $Label" }
$script:Queue=[Collections.Generic.Queue[string]]::new()
function Read-Host { param($Prompt) if (-not $script:Queue.Count) { throw "Unexpected prompt: $Prompt" }; $script:Queue.Dequeue() }
function Answers([string[]]$Values) { $script:Queue.Clear(); foreach($v in $Values) {$script:Queue.Enqueue($v)} }
$path=Join-Path $project 'package.json'
$original='{"name":"fixture","description":"old","dependencies":{"sample":"^1.0.0"},"custom":{"nested":[1,2,3]},"scripts":{"test":"echo test"}}'
[IO.File]::WriteAllText($path,$original)
$before=Get-OptimizerFileHash $path
Answers @('1','new','no'); $out=(Edit-OptimizerProject *>&1) -join ' '
Check ((Get-OptimizerFileHash $path) -eq $before -and $out -match 'Before: "old"' -and $out -match 'After: "new"') 'project preview and declined confirmation leave file unchanged'
Answers @('1','new','YES'); $out=(Edit-OptimizerProject *>&1) -join ' '
$data=Get-Content -LiteralPath $path -Raw | ConvertFrom-Json
if ($data.description -ne 'new') { Write-Output $out }
Check ($data.description -eq 'new' -and $data.custom.nested.Count -eq 3 -and $data.dependencies.sample -eq '^1.0.0') 'approved project edit preserves unrelated properties'
$record=Get-ChildItem -LiteralPath (Get-OptimizerDataPath) -Filter original.bin -Recurse | Select-Object -First 1
Check ([IO.File]::ReadAllText($record.FullName) -ceq $original -and $out -match 'contents verified') 'original bytes backed up and changed contents verified'
Answers @('1','YES'); $null=Restore-OptimizerBackup *>&1
Check ([IO.File]::ReadAllText($path) -ceq $original) 'approved restore recovers exact original bytes'
Answers @('2','true','YES'); $null=Edit-OptimizerProject *>&1
Check ((Get-Content $path -Raw | ConvertFrom-Json).private -eq $true) 'private flag stored as boolean'
Answers @('3','>=22.0.0','YES'); $null=Edit-OptimizerProject *>&1
Check ((Get-Content $path -Raw | ConvertFrom-Json).engines.node -eq '>=22.0.0') 'Node engine requirement edited without installing Node'
Answers @('4','dev','echo never-executed','YES'); $null=Edit-OptimizerProject *>&1
Check ((Get-Content $path -Raw | ConvertFrom-Json).scripts.dev -eq 'echo never-executed') 'script definition saved without execution'
Answers @('5','2','YES'); $null=Edit-OptimizerProject *>&1
Check ($null -eq (Get-Content $path -Raw | ConvertFrom-Json).scripts.dev) 'selected script removed with approval'
$hash=Get-OptimizerFileHash $path
[IO.File]::AppendAllText($path,' ')
$blocked=$false; try { Write-OptimizerFile $path ([Text.Encoding]::UTF8.GetBytes('{}')) $hash 'stale write' } catch { $blocked=$true }
Check $blocked 'concurrent file changes block stale write'
Answers @('1'); $out=(Restore-OptimizerBackup *>&1) -join ' '
Check ($out -match 'changed since that edit') 'restore refuses to overwrite newer work'
$config=Join-Path $project '.npmrc'
[IO.File]::WriteAllText($config,"# Keep this comment`r`n//example.test/:_authToken=fixture-secret`r`nfund=true`r`n")
$hash=Get-OptimizerFileHash $config
Answers @('1','2','false','no'); $out=(Edit-OptimizerNpmSetting *>&1) -join ' '
Check ((Get-OptimizerFileHash $config) -eq $hash -and $out -notmatch 'fixture-secret') 'npm setting cancellation preserves file and does not expose unrelated auth'
Answers @('1','2','false','YES'); $out=(Edit-OptimizerNpmSetting *>&1) -join ' '
$text=[IO.File]::ReadAllText($config)
Check ($text -match 'fund=false' -and $text -match '# Keep this comment' -and $text -match 'fixture-secret' -and $out -notmatch 'fixture-secret') 'npm edit preserves comments and credentials without displaying them'
Answers @('1','2','RESET','YES'); $null=Edit-OptimizerNpmSetting *>&1
Check ([IO.File]::ReadAllText($config) -notmatch 'fund=') 'RESET removes only selected override'
$hash=Get-OptimizerFileHash $config
Answers @('1','6','https://name:secret@example.test'); $out=(Edit-OptimizerNpmSetting *>&1) -join ' '
Check ((Get-OptimizerFileHash $config) -eq $hash -and $out -match 'not supported') 'registry URLs with embedded credentials rejected'
Answers @('1','1','invalid'); $null=Edit-OptimizerNpmSetting *>&1
Check ((Get-OptimizerFileHash $config) -eq $hash) 'invalid boolean rejected'
function Invoke-ToolkitCommand {
    param($Name,$Arguments,[switch]$Live)
    $script:Calls.Add(@{Name=$Name;Args=$Arguments;Live=[bool]$Live})
    $body=''; $code=0
    if ($Name -eq 'winget.exe' -and $Arguments[0] -eq 'show') { $body="Versions`n22.1.0`n22.0.0" }
    elseif ($Name -eq 'winget.exe') { $script:Installed=$true }
    elseif ($Name -eq 'node.exe') { $body=if ($script:Installed) {'v22.1.0'} else {'v22.0.0'} }
    elseif ($Arguments[0] -eq 'view') { $body='"1.2.3"' }
    elseif ($Arguments[0] -eq 'config') { $body=Join-Path $fixture 'user.npmrc' }
    return @{Missing=$false;Code=$code;Text=$body}
}
$script:Calls=[Collections.Generic.List[object]]::new()
Answers @('2','1','true','YES'); $null=Edit-OptimizerNpmSetting *>&1
Check ([IO.File]::ReadAllText((Join-Path $fixture 'user.npmrc')) -match 'save-exact=true' -and (Get-OptimizerFileHash $config) -eq $hash) 'user scope writes resolved user config only'
$script:Calls.Clear(); Answers @('1','no'); $null=Remove-OptimizerPackage *>&1
Check ($script:Calls.Count -eq 0) 'declined uninstall never executes'
Answers @('1','YES'); $null=Remove-OptimizerPackage *>&1
Check ($script:Calls.Count -eq 1 -and $script:Calls[0].Args[0] -eq 'uninstall' -and $script:Calls[0].Args[-1] -eq 'sample') 'approved uninstall targets selected package'
$script:Calls.Clear(); Answers @('1','1.2.3','YES'); $null=Set-OptimizerPackageVersion *>&1
Check ($script:Calls.Count -eq 2 -and $script:Calls[1].Args -contains '--save-exact' -and $script:Calls[1].Args[-1] -eq 'sample@1.2.3') 'exact package version verified then dispatched after approval'
function Get-OptimizerNodeBlocker { return $script:NodeBlocker }
$script:NodeBlocker=$null; $script:Installed=$false; $script:Calls.Clear()
Answers @('3','22.1.0','no'); $out=(Manage-OptimizerNode *>&1) -join ' '
Check (-not ($script:Calls | Where-Object {$_.Name -eq 'winget.exe' -and $_.Args[0] -ne 'show'}) -and $out -match 'Before: v22.0.0' -and $out -match 'Requested version: 22.1.0') 'Node preview and cancellation never launch installer'
$script:Calls.Clear(); Answers @('3','22.1.0','YES'); $out=(Manage-OptimizerNode *>&1) -join ' '
$installer=@($script:Calls | Where-Object {$_.Name -eq 'winget.exe' -and $_.Args[0] -eq 'upgrade'})
Check ($installer.Count -eq 1 -and $installer[0].Args -contains '22.1.0' -and $out -match 'Verified Node.js') 'approved pinned Node update dispatch and post-check'
$script:NodeBlocker='Node processes are running.'; $script:Calls.Clear(); Answers @('2'); $out=(Manage-OptimizerNode *>&1) -join ' '
Check ($out -match 'processes are running' -and $script:Calls.Count -eq 1) 'running Node blocks installer without stopping processes'
$script:NodeBlocker=$null; $script:Calls.Clear(); Answers @('2','99.0.0'); $out=(Manage-OptimizerNode *>&1) -join ' '
Check ($out -match 'exact version shown' -and $script:Calls.Count -eq 1) 'unlisted Node version rejected'
$oldColour=$env:NO_COLOR
try { $env:NO_COLOR='1'; $plain=(Show-OptimizerHeader 'Preview') -join ' '; Check ($plain -match '====' -and $plain -match 'Preview' -and $plain -notmatch [char]27) 'plain mode retains headings and separators without escape codes' }
finally { $env:NO_COLOR=$oldColour }
Write-Output "$script:Passed optimizer checks passed. File edits used disposable fixtures; installers and package mutations were mocked."
