#requires -Version 5.1
[CmdletBinding()]
param(
    [string]$ProjectPath = (Get-Location).Path,
    [ValidateSet('Menu','Versions','Project','Scripts','Outdated')]
    [string]$Action = 'Menu',
    [switch]$NoMenu
)

function Invoke-ToolkitCommand {
    param([string]$Name, [string[]]$Arguments, [switch]$Live)
    $command = Get-Command $Name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $command) { Set-OptimizerLastResult $Name 'Failed' -1 'Executable not found on PATH.'; return @{ Code = -1; Text = ''; Missing = $true } }
    # Windows PowerShell can turn native stderr into error records. Capture both streams.
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        if ($Live) {
            $lines = @(& $command.Source @Arguments 2>&1 | ForEach-Object {
                Write-Host "$_"
                if ("$_" -match '(?i)warn|err|deprecated|vulnerabilit') { "$_" }
            } | Select-Object -Last 200)
        } else { $lines = @(& $command.Source @Arguments 2>&1) }
        $code = $LASTEXITCODE
        Set-OptimizerLastResult "$Name $($Arguments[0])" $(if($code -eq 0){'Success'}else{'Nonzero exit'}) $code (($lines | ForEach-Object {"$_"}) -join "`n")
        return @{ Code = $code; Text = ($lines | ForEach-Object { "$_" }) -join "`n"; Missing = $false }
    } finally { $ErrorActionPreference = $previous }
}

function Read-ToolkitProject {
    $file = Join-Path $script:ToolkitPath 'package.json'
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
        Write-Output 'No package.json in this folder. Choose the project folder containing that file.'
        return
    }
    try {
        $raw = [IO.File]::ReadAllText($file)
        if (-not $raw.TrimStart().StartsWith('{')) { throw 'Not an object' }
        $data = ConvertFrom-Json -InputObject $raw -ErrorAction Stop
        if ($null -eq $data) { throw 'Empty manifest' }
        return ,$data
    } catch { Write-Output 'package.json could not be read as a JSON object. It has not been changed.' }
}

function Show-ToolkitVersions {
    foreach ($entry in @(@('node.exe','Node.js'), @('npm.cmd','npm'))) {
        $result = Invoke-ToolkitCommand $entry[0] @('--version')
        if ($result.Missing) { Write-Output "$($entry[1]): not found on PATH. It may be missing or this terminal may need reopening." }
        elseif ($result.Code -ne 0) { Write-Output "$($entry[1]): found, but its version command failed (exit $($result.Code))." }
        else { Write-Output "$($entry[1]): $($result.Text.Trim())" }
    }
    Write-Output 'Node.js runs JavaScript; npm manages project packages. These are installed versions, not an update or compatibility check.'
}

function Show-ToolkitProject {
    Write-Output "Folder: $script:ToolkitPath"
    $project = Read-ToolkitProject
    if ($project -is [string]) { Write-Output $project; return }
    Write-Output "Name: $(if ($project.name) { $project.name } else { '(not set)' })"
    Write-Output "Version: $(if ($project.version) { $project.version } else { '(not set)' })"
    foreach ($kind in @('dependencies','devDependencies','peerDependencies','optionalDependencies')) {
        $count = @($project.$kind.PSObject.Properties | Where-Object { $_.MemberType -eq 'NoteProperty' }).Count
        Write-Output "${kind}: $count declared entries"
    }
    foreach ($name in @('package-lock.json','npm-shrinkwrap.json','node_modules')) {
        Write-Output "${name}: $(if (Test-Path -LiteralPath (Join-Path $script:ToolkitPath $name)) { 'present' } else { 'absent' })"
    }
    if ($project.engines) { Write-Output "Requested runtimes: $($project.engines | ConvertTo-Json -Compress)" }
    if ($project.workspaces) { Write-Output 'Workspaces are declared. This toolkit checks this folder only; select a workspace folder to inspect it separately.' }
    Write-Output 'Declared counts are not proof that packages are installed. A lockfile records resolved versions; node_modules usually holds installed packages.'
}

function Show-ToolkitScripts {
    $project = Read-ToolkitProject
    if ($project -is [string]) { Write-Output $project; return }
    $scripts = @($project.scripts.PSObject.Properties | Where-Object { $_.MemberType -eq 'NoteProperty' })
    if ($scripts.Count -eq 0) { Write-Output 'No npm scripts are declared in this package.json.'; return }
    Write-Output 'Scripts are named commands defined by this project. Listed only; none are executed.'
    foreach ($item in $scripts) { Write-Output ("  {0}: {1}" -f $item.Name, $item.Value) }
}

function Show-ToolkitOutdated {
    $project = Read-ToolkitProject
    if ($project -is [string]) { Write-Output $project; return }
    Write-Output 'Checking direct packages in this folder against the configured registry. Please wait...'
    Write-Output 'No packages or project files will be changed. npm may cache registry data in your temporary folder.'
    $cache = Join-Path ([IO.Path]::GetTempPath()) 'NpmToolkit-cache'
    Push-Location -LiteralPath $script:ToolkitPath
    try {
        $result = Invoke-ToolkitCommand 'npm.cmd' @('outdated','--json','--depth=0','--global=false','--workspaces=false','--ignore-scripts','--package-lock=false','--update-notifier=false','--logs-max=0',"--cache=$cache",'--fetch-retries=0','--fetch-timeout=15000','--color=false','--loglevel=silent')
    } finally { Pop-Location }
    if ($result.Missing) { Write-Output 'npm was not found on PATH. The registry check could not run.'; return }
    try {
        if (-not $result.Text.TrimStart().StartsWith('{')) { throw 'Invalid output' }
        $data = ConvertFrom-Json -InputObject $result.Text -ErrorAction Stop
        if ($data.error -or $result.Code -notin @(0,1)) { throw 'npm failure' }
        $entries = @($data.PSObject.Properties | Where-Object { $_.MemberType -eq 'NoteProperty' })
        if ($result.Code -eq 1 -and $entries.Count -eq 0) { throw 'Unexplained failure' }
        foreach ($entry in $entries) {
            if (-not $entry.Value.wanted -or -not $entry.Value.latest) { throw 'Unexpected row' }
        }
    } catch {
        Show-ToolkitDiagnostics $result
        Write-Output "The registry check did not complete successfully (exit $($result.Code)). Check your connection, registry access, and npm configuration; no up-to-date conclusion can be drawn."
        return
    }
    if ($entries.Count -eq 0) {
        Write-Output 'npm reported no outdated direct packages for this folder. This is not a security audit or a guarantee that all dependencies are installed.'
        return
    }
    foreach ($entry in $entries) {
        $row = $entry.Value
        $current = if ($row.current) { $row.current } else { 'not installed / unknown' }
        Write-Output "$($entry.Name): installed=$current; wanted=$($row.wanted); latest=$($row.latest)"
    }
    Write-Output 'Installed is the local version. Wanted is the highest version allowed by package.json. Latest is the registry latest tag and may require changing the allowed range.'
    Write-Output 'An outdated result is information, not a failed check. No updates were made; compatibility has not been tested.'
}

. (Join-Path $PSScriptRoot 'ToolkitActions.ps1')
. (Join-Path $PSScriptRoot 'Optimizer.ps1')
. (Join-Path $PSScriptRoot 'Toolbox.ps1')
. (Join-Path $PSScriptRoot 'WorkspaceUI.ps1')

function Start-ToolkitMenu {
    while ($true) {
        Show-OptimizerHeader 'NPM Optimizer'
        Show-OptimizerDashboard -Compact
        Write-OptimizerText ''
        Write-OptimizerText '  D. Dashboard    T. Saved tasks    L. Last result    H. Help' Title
        Write-OptimizerText ''
        Write-OptimizerText "  1. Start Here`n  2. My projects`n  3. Run this project`n  4. Packages and updates`n  5. Tools and NPX`n  6. Diagnose a problem`n  7. Settings and help`n  8. Node.js management`n  9. Project and npm configuration`n 10. Toolbox`n 11. Python management`n  0 / Q. Exit"
        $choice = Read-OptimizerInput 'Choose a tool or shortcut'
        switch ($choice) {
            'D' { Show-OptimizerDashboard }
            'T' { Show-OptimizerSavedTasks }
            'L' { Show-OptimizerLastResult -Wait }
            'H' { Show-OptimizerHeader 'Help' -Section OUTPUT -HideProject; Show-ToolkitHelp }
            'Q' { return }
            '1' { Show-ToolkitCategory 'Start Here' @(
                @{Label='Beginner guide [read only]'; Action={Show-ToolkitBeginnerGuide}},
                @{Label='What can I do with this folder? [read only]'; Action={Show-ToolkitFolderOverview}},
                @{Label='Check Node.js and npm versions [check only]'; Action={Show-ToolkitVersions}}
            ) }
            '2' { Show-ToolkitCategory 'My projects' @(
                @{Label='Choose project folder [saves preference]'; Action={Select-ToolkitFolder}},
                @{Label='Recent projects [saves selection]'; Action={Select-ToolkitRecentProject}},
                @{Label='What can I do with this folder? [read only]'; Action={Show-ToolkitFolderOverview}},
                @{Label='Inspect project [read only]'; Action={Show-ToolkitProject}}
            ) }
            '3' { Show-ToolkitCategory 'Run this project' @(
                @{Label='List project scripts [read only]'; Action={Show-ToolkitScripts}},
                @{Label='Run a listed script [runs code; confirmation required]'; Action={Start-ToolkitScript}},
                @{Label='What can I do with this folder? [read only]'; Action={Show-ToolkitFolderOverview}}
            ) }
            '4' { Show-ToolkitCategory 'Packages and updates' @(
                @{Label='Check outdated packages [network; check only]'; Action={Show-ToolkitOutdated}},
                @{Label='Install a named package [changes files; confirmation required]'; Action={Install-ToolkitPackage}},
                @{Label='Update a selected package [changes files; confirmation required]'; Action={Update-ToolkitPackage}},
                @{Label='Choose an exact package version [changes files; confirmation required]'; Action={Set-OptimizerPackageVersion}},
                @{Label='Remove a declared package [changes files; confirmation required]'; Action={Remove-OptimizerPackage}}
            ) }
            '5' { Show-ToolkitCategory 'Tools and NPX' @(
                @{Label='Run an NPX tool with arguments [downloads/runs code; confirmation required]'; Action={Start-ToolkitNpx}},
                @{Label='NPX practice guide [read only]'; Action={Show-ToolkitNpxGuide}}
            ) }
            '6' { Show-ToolkitCategory 'Diagnose a problem' @(
                @{Label='Check Node.js and npm versions [check only]'; Action={Show-ToolkitVersions}},
                @{Label='What can I do with this folder? [read only]'; Action={Show-ToolkitFolderOverview}},
                @{Label='Project health and vulnerabilities [network; check only]'; Action={Show-ToolkitHealth}}
            ) }
            '7' { Show-ToolkitCategory 'Settings and help' @(
                @{Label='View saved settings [read only]'; Action={Show-ToolkitSettings}},
                @{Label='Menu help [read only]'; Action={Show-ToolkitHelp}},
                @{Label='Beginner guide [read only]'; Action={Show-ToolkitBeginnerGuide}}
            ) }
            '8' { Show-ToolkitCategory 'Node.js management' @(
                @{Label='My setup: versions, executable paths and explanation [check only]'; Action={Show-OptimizerNodeSetup}},
                @{Label='Available LTS versions / install / update [preview before installer]'; Action={Manage-OptimizerNode}}
            ) }
            '9' { Show-ToolkitCategory 'Project and npm configuration' @(
                @{Label='Edit project description, private flag, Node requirement or scripts [preview + backup]'; Action={Edit-OptimizerProject}},
                @{Label='Edit project or user npm settings [preview + backup]'; Action={Edit-OptimizerNpmSetting}},
                @{Label='Restore a configuration backup [preview + confirmation]'; Action={Restore-OptimizerBackup}}
            ) }
            '0' { return }
            '10' { Start-OptimizerToolbox }
            '11' { Show-ToolkitCategory 'Python management' @(
                @{Label='Inspect installed Pythons and project setup [check only]';Action={Show-OptimizerPythonSetup}},
                @{Label='Select base Python for this session [confirmation]';Action={Select-OptimizerPython}},
                @{Label='Create a project .venv [changes files; confirmation]';Action={New-OptimizerPythonEnvironment}},
                @{Label='List Python packages [check only]';Action={Show-OptimizerPythonPackages}},
                @{Label='Check Python dependency compatibility [check only]';Action={Test-OptimizerPythonHealth}},
                @{Label='Install a package in .venv [download; confirmation]';Action={Edit-OptimizerPythonPackage -Operation Install}},
                @{Label='Update a package in .venv [download; confirmation]';Action={Edit-OptimizerPythonPackage -Operation Update}},
                @{Label='Remove a package from .venv [confirmation]';Action={Edit-OptimizerPythonPackage -Operation Remove}},
                @{Label='Run a project Python script with arguments [runs code; confirmation]';Action={Start-OptimizerPythonScript}}
            ) }
            default { Write-OptimizerText 'Please enter a number from 0 to 11 or a displayed shortcut.' Warning }
        }
    }
}

$ProjectPath = Resolve-ToolkitStartupFolder $ProjectPath ($PSBoundParameters.ContainsKey('ProjectPath'))
try {
    $folder = Get-Item -LiteralPath $ProjectPath -ErrorAction Stop
    if (-not $folder.PSIsContainer -or $folder.PSProvider.Name -ne 'FileSystem') { throw 'Not a folder' }
    $script:ToolkitPath = $folder.FullName
} catch { throw 'ProjectPath must be an existing filesystem folder. No files were changed.' }
if (-not $NoMenu) {
    switch ($Action) {
        'Menu' { Initialize-OptimizerConsole; Start-ToolkitMenu }
        'Versions' { Show-ToolkitVersions }
        'Project' { Show-ToolkitProject }
        'Scripts' { Show-ToolkitScripts }
        'Outdated' { Show-ToolkitOutdated }
    }
}
