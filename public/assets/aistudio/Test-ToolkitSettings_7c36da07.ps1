$ErrorActionPreference = 'Stop'
$fixture = Join-Path (Split-Path $PSScriptRoot -Parent) ('work\settings-' + [guid]::NewGuid().ToString('N'))
$project = Join-Path $fixture 'project [one] with spaces'
New-Item -ItemType Directory -Path $project -Force | Out-Null
. "$PSScriptRoot\NpmToolkit.ps1" -ProjectPath $fixture -NoMenu
function Get-ToolkitSettingsPath { Join-Path $fixture 'preferences\settings.json' }
$script:Passed = 0
function Check($Condition,$Label) { if (-not $Condition) { throw "FAIL: $Label" }; $script:Passed++; Write-Output "PASS: $Label" }
Check ((Resolve-ToolkitStartupFolder $fixture $false) -eq $fixture) 'no setting defaults to launch folder'
$null = Save-ToolkitFolder $project
Check ((Read-ToolkitSavedFolder) -eq $project) 'saved folder round trip with spaces and brackets'
Check ((Resolve-ToolkitStartupFolder $fixture $false) -eq $project) 'startup restores saved folder'
Check ((Resolve-ToolkitStartupFolder $fixture $true) -eq $fixture) 'explicit launch path overrides saved choice'
Check ((Read-ToolkitSavedFolder) -eq $project) 'launch override does not replace saved choice'
$before = (Get-FileHash -LiteralPath (Get-ToolkitSettingsPath)).Hash
function Show-ToolkitFolderPicker { return $null }
$null = Select-ToolkitFolder
Check ((Get-FileHash -LiteralPath (Get-ToolkitSettingsPath)).Hash -eq $before) 'cancel leaves saved settings unchanged'
[IO.File]::WriteAllText((Get-ToolkitSettingsPath), '{bad')
Check ((Resolve-ToolkitStartupFolder $fixture $false) -eq $fixture) 'corrupt settings fall back safely'
$null = Save-ToolkitFolder (Join-Path $fixture 'missing')
Check ((Resolve-ToolkitStartupFolder $fixture $false) -eq $fixture) 'missing saved directory falls back safely'
$blockingFile = Join-Path $fixture 'blocking-file'
[IO.File]::WriteAllText($blockingFile, 'preserve this')
function Get-ToolkitSettingsPath { Join-Path $blockingFile 'settings.json' }
function Show-ToolkitFolderPicker { return $project }
$result = Select-ToolkitFolder
Check ($script:ToolkitPath -eq $project -and ($result -join ' ') -match 'could not be saved') 'save failure retains session selection and explains failure'
Check ([IO.File]::ReadAllText($blockingFile) -eq 'preserve this') 'save failure preserves existing file'
Check (@(Get-ChildItem -LiteralPath $project -Force).Count -eq 0) 'project folder unchanged'
Write-Output "$script:Passed settings checks passed. Only isolated fixture settings were written."
