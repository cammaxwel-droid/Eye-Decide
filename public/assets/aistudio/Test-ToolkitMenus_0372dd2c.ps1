$ErrorActionPreference='Stop'
$fixture=Join-Path (Split-Path $PSScriptRoot -Parent) ('work\menus-'+[guid]::NewGuid().ToString('N'))
$project=Join-Path $fixture 'project [one]'
New-Item -ItemType Directory -Path $project -Force | Out-Null
. "$PSScriptRoot\NpmToolkit.ps1" -ProjectPath $project -NoMenu
function Get-ToolkitSettingsPath { Join-Path $fixture 'settings.json' }
$script:Passed=0
function Check($Condition,$Label) { if (-not $Condition) { throw "FAIL: $Label" }; $script:Passed++; Write-Output "PASS: $Label" }
function Invoke-ToolkitCommand { throw 'Read-only overview unexpectedly invoked an external command' }
$text=(Show-ToolkitFolderOverview) -join "`n"
Check ($text -match 'No package.json' -and $text -match 'standalone utility') 'plain folder gets useful non-project guidance'
[IO.File]::WriteAllText((Join-Path $project 'package.json'), '{broken')
Check (((Show-ToolkitFolderOverview) -join ' ') -match 'cannot recommend') 'malformed manifest avoids recommendations'
[IO.File]::WriteAllText((Join-Path $project 'package.json'), '{"name":"example","dependencies":{"sample":"1"},"scripts":{"dev":"echo DO-NOT-RUN"},"engines":{"node":">=20"},"packageManager":"pnpm@9.0.0","workspaces":["packages/*"]}')
$before=(Get-FileHash -LiteralPath (Join-Path $project 'package.json')).Hash
$text=(Show-ToolkitFolderOverview) -join "`n"
Check ($text -match 'DO-NOT-RUN' -and $text -match 'No local node_modules' -and $text -match 'No npm lockfile') 'project scripts and prerequisite limits explained without executing'
Check ($text -match 'pnpm@9.0.0' -and $text -match 'Workspaces are declared' -and $text -match 'Requested runtimes') 'package manager, workspace and runtime declarations shown'
Check ((Get-FileHash -LiteralPath (Join-Path $project 'package.json')).Hash -eq $before -and @(Get-ChildItem -LiteralPath $project -Force).Count -eq 1) 'overview preserves project files'
[IO.File]::WriteAllText((Join-Path $project 'package.json'), '{}')
Check (((Show-ToolkitFolderOverview) -join ' ') -match 'No scripts are declared') 'project without scripts explained'
Check (((Show-ToolkitBeginnerGuide) -join ' ') -match 'conventions, not promises') 'beginner guide explains script-name limits'
Check (@(Read-ToolkitRecentFolders).Count -eq 0) 'no recent settings handled'
[IO.File]::WriteAllText((Get-ToolkitSettingsPath), (@{projectPath=$project;customPreference='keep'} | ConvertTo-Json))
Check (@(Read-ToolkitRecentFolders)[0] -eq $project) 'legacy saved-folder settings work as recent list'
$second=Join-Path $fixture 'second'
New-Item -ItemType Directory -Path $second | Out-Null
$null=Save-ToolkitFolder $second
$saved=Get-Content -LiteralPath (Get-ToolkitSettingsPath) -Raw | ConvertFrom-Json
Check ($saved.customPreference -eq 'keep' -and $saved.recentProjects[0] -eq $second -and $saved.recentProjects[1] -eq $project) 'saving preserves old choice and unrelated settings'
$null=Save-ToolkitFolder $project
$null=Save-ToolkitFolder $project.ToUpperInvariant()
Check (@(Read-ToolkitRecentFolders).Count -eq 2) 'recent projects deduplicated without case sensitivity'
$script:Queue=[Collections.Generic.Queue[string]]::new()
function Read-Host { param($Prompt) if (-not $script:Queue.Count) { throw "Unexpected prompt: $Prompt" }; $script:Queue.Dequeue() }
function Answers([string[]]$Values) { $script:Queue.Clear(); foreach ($v in $Values) { $script:Queue.Enqueue($v) } }
Answers @('2'); $null=Select-ToolkitRecentProject
Check ($script:ToolkitPath -eq $second -and @(Read-ToolkitRecentFolders)[0] -eq $second) 'recent selection switches and persists project'
$settingsHash=(Get-FileHash -LiteralPath (Get-ToolkitSettingsPath)).Hash
Answers @(''); $null=Select-ToolkitRecentProject
Check ((Get-FileHash -LiteralPath (Get-ToolkitSettingsPath)).Hash -eq $settingsHash) 'cancel preserves history'
Answers @('999'); $null=Select-ToolkitRecentProject
Check ($script:ToolkitPath -eq $second) 'invalid recent selection preserves project'
$missing=Join-Path $fixture 'missing'
$null=Save-ToolkitFolder $missing
Answers @('1'); $out=(Select-ToolkitRecentProject *>&1) -join ' '
Check ($script:ToolkitPath -eq $second -and $out -match 'unavailable' -and $out -match 'has not changed') 'unavailable recent folder labelled and rejected without changing project'
for($i=0;$i -lt 12;$i++) { $null=Save-ToolkitFolder (Join-Path $fixture "item$i") }
Check (@(Read-ToolkitRecentFolders).Count -eq 10 -and @(Read-ToolkitRecentFolders)[0] -like '*item11') 'history capped at ten most recent unique paths'
# Exercise every menu route with harmless stubs, checking that navigation alone never runs another action.
$routes=@(
    @('1','1','Show-ToolkitBeginnerGuide'),@('1','2','Show-ToolkitFolderOverview'),@('1','3','Show-ToolkitVersions'),
    @('2','1','Select-ToolkitFolder'),@('2','2','Select-ToolkitRecentProject'),@('2','3','Show-ToolkitFolderOverview'),@('2','4','Show-ToolkitProject'),
    @('3','1','Show-ToolkitScripts'),@('3','2','Start-ToolkitScript'),@('3','3','Show-ToolkitFolderOverview'),
    @('4','1','Show-ToolkitOutdated'),@('4','2','Install-ToolkitPackage'),@('4','3','Update-ToolkitPackage'),
    @('5','1','Start-ToolkitNpx'),@('5','2','Show-ToolkitNpxGuide'),
    @('6','1','Show-ToolkitVersions'),@('6','2','Show-ToolkitFolderOverview'),@('6','3','Show-ToolkitHealth'),
    @('7','1','Show-ToolkitSettings'),@('7','2','Show-ToolkitHelp'),@('7','3','Show-ToolkitBeginnerGuide'),
    @('4','4','Set-OptimizerPackageVersion'),@('4','5','Remove-OptimizerPackage'),
    @('8','1','Show-OptimizerNodeSetup'),@('8','2','Manage-OptimizerNode'),
    @('9','1','Edit-OptimizerProject'),@('9','2','Edit-OptimizerNpmSetting'),@('9','3','Restore-OptimizerBackup')
)
foreach($name in @($routes | ForEach-Object {$_[2]} | Sort-Object -Unique)) {
    Set-Item -Path "Function:\$name" -Value ([scriptblock]::Create("`$script:Hits.Add('$name')"))
}
$script:Hits=[Collections.Generic.List[string]]::new()
foreach($route in $routes) {
    $script:Hits.Clear(); Answers @($route[0],$route[1],'0','0'); $null=Start-ToolkitMenu
    Check ($script:Hits.Count -eq 1 -and $script:Hits[0] -eq $route[2] -and $script:Queue.Count -eq 0) "menu route $($route[0]) > $($route[1]) invokes $($route[2]) and Back returns"
}
$script:Hits.Clear(); Answers @('bad','1','999','0','0'); $text=(Start-ToolkitMenu) -join ' '
Check ($script:Hits.Count -eq 0 -and $text -match 'Please enter a number from 0 to 11' -and $text -match 'Please enter 0 to 3') 'invalid category and submenu choices never execute actions'
Write-Output "$script:Passed menu/recent-project checks passed. Project actions were stubbed; no packages or tools were executed."
