# Explicitly loaded drawers; catalogue files are data, never executable command text.
$script:ToolboxRoot=Join-Path $PSScriptRoot 'tools'
foreach ($drawerFile in @('learning\tasks.ps1','fun\tasks.ps1','repair\tasks.ps1','windows-apps\tasks.ps1','python\tasks.ps1')) {
    if (-not (Test-Path -LiteralPath (Join-Path $script:ToolboxRoot $drawerFile) -PathType Leaf)) { throw "Toolbox drawer file missing: $drawerFile. Keep the full tools folder with the launcher." }
    . (Join-Path $script:ToolboxRoot $drawerFile)
}
function Get-ToolboxHandlers {
    @{
        guide={Show-ToolkitBeginnerGuide}; overview={Show-ToolkitFolderOverview}; versions={Show-ToolkitVersions}
        picker={Select-ToolkitFolder}; recent={Select-ToolkitRecentProject}; inspect={Show-ToolkitProject}
        scripts={Show-ToolkitScripts}; runscript={Start-ToolkitScript}; outdated={Show-ToolkitOutdated}
        install={Install-ToolkitPackage}; update={Update-ToolkitPackage}; pin={Set-OptimizerPackageVersion}; remove={Remove-OptimizerPackage}
        npx={Start-ToolkitNpx}; npxguide={Show-ToolkitNpxGuide}; health={Show-ToolkitHealth}; settings={Show-ToolkitSettings}; help={Show-ToolkitHelp}
        nodesetup={Show-OptimizerNodeSetup}; nodemanage={Manage-OptimizerNode}; projectedit={Edit-OptimizerProject}
        npmedit={Edit-OptimizerNpmSetting}; restore={Restore-OptimizerBackup}
        quiz={Start-ToolboxQuiz}; playground={New-ToolboxPlayground}; cowsay={Start-ToolboxCow}; dice={Start-ToolboxDice}
        diagnosis={Start-ToolboxDiagnosis}; ping={Test-ToolboxRegistry}; cache={Repair-ToolboxCache}; dependencies={Repair-ToolboxDependencies}; cleaninstall={Repair-ToolboxCleanInstall}
        git={Install-ToolboxGit}; winget={Install-ToolboxWinget}; legacyplayer={Install-ToolboxLegacyPlayer}
        pythonsetup={Show-OptimizerPythonSetup}; pythonselect={Select-OptimizerPython}; pythonvenv={New-OptimizerPythonEnvironment}
        pythonpackages={Show-OptimizerPythonPackages}; pythonhealth={Test-OptimizerPythonHealth}
        pythoninstall={Edit-OptimizerPythonPackage -Operation Install}; pythonupdate={Edit-OptimizerPythonPackage -Operation Update}
        pythonremove={Edit-OptimizerPythonPackage -Operation Remove}; pythonscript={Start-OptimizerPythonScript}
    }
}
function Get-ToolboxCatalogue {
    $handlers=Get-ToolboxHandlers
    $ids=[Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    foreach($drawer in @('learning','fun','repair','windows-apps','projects','packages','node','configuration','python')) {
        $directory=Join-Path $script:ToolboxRoot $drawer
        if (-not (Test-Path -LiteralPath $directory -PathType Container)) { continue }
        if ((Get-Item -LiteralPath $directory).Attributes -band [IO.FileAttributes]::ReparsePoint) { Write-Host "Skipped linked drawer: $drawer"; continue }
        foreach($file in @(Get-ChildItem -LiteralPath $directory -Filter '*.json' -File | Sort-Object Name)) {
            try {
                if ($file.Length -gt 16384 -or ($file.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Invalid tool file' }
                $task=Get-Content -LiteralPath $file.FullName -Raw | ConvertFrom-Json -ErrorAction Stop
                if ($task.id -notmatch '^[a-z0-9-]+\z' -or -not $handlers.ContainsKey([string]$task.handler) -or $task.name -isnot [string] -or $task.description -isnot [string] -or $task.risk -notin @('CHECK','LOCAL','CHANGE','RUN','ADMIN')) { throw 'Invalid task definition' }
                if ($task.name.Length -gt 100 -or $task.description.Length -gt 1000 -or "$($task.name)$($task.description)" -match '[\x00-\x1f\x7f]') { throw 'Invalid task text' }
                if (-not $ids.Add($task.id)) { throw 'Duplicate task id' }
                $task | Add-Member -NotePropertyName drawer -NotePropertyValue $drawer -Force
                $task | Add-Member -NotePropertyName source -NotePropertyValue $file.FullName -Force
                Write-Output $task
            } catch { Write-Host "Skipped invalid tool definition: $($file.Name)" }
        }
    }
}
function Invoke-ToolboxTask {
    param($Task)
    if ($script:ToolboxBusy) { Write-Output 'A toolbox task is already running. Wait for it to finish.'; return }
    $handlers=Get-ToolboxHandlers
    if (-not $handlers.ContainsKey([string]$Task.handler)) { Write-Output 'This tool has no supported handler. Nothing ran.'; return }
    $script:ToolboxBusy=$true
    try {
        Show-OptimizerHeader "$($Task.name)" -Section TOOL -HideProject
        $style=if ($Task.risk -in @('CHANGE','RUN','ADMIN')) { 'Warning' } else { 'Normal' }
        Write-OptimizerText "[$($Task.risk)] $($Task.description)" $style
        Invoke-OptimizerMenuAction $handlers[$Task.handler] $Task.name
    } finally {
        $script:ToolboxBusy=$false
    }
}

function Show-ToolboxTaskList {
    param([object[]]$Tasks,[string]$Title)
    if (-not $Tasks.Count) { Write-Output 'No matching tools.'; return }
    while ($true) {
        Show-OptimizerHeader $Title
        for($i=0;$i -lt $Tasks.Count;$i++) {
            Write-OptimizerText (" {0}. [{1}] {2}" -f ($i+1),$Tasks[$i].risk,$Tasks[$i].name) $(if ($Tasks[$i].risk -in @('CHANGE','RUN','ADMIN')) {'Warning'} else {'Normal'})
        }
        Write-OptimizerText '  B. Back    D. Dashboard    T. Saved tasks    L. Last result' Title
        $answer=Read-OptimizerInput 'Choose a tool or shortcut'
        if ($answer -in @('0','B')) { return }
        if ($answer -eq 'D') { Show-OptimizerDashboard; continue }
        if ($answer -eq 'T') { Show-OptimizerSavedTasks; continue }
        if ($answer -eq 'L') { Show-OptimizerLastResult -Wait; continue }
        $index=0
        if (-not [int]::TryParse($answer,[ref]$index) -or $index -lt 1 -or $index -gt $Tasks.Count) { Write-Output 'Choose a tool number or a displayed shortcut.'; continue }
        Invoke-ToolboxTask $Tasks[$index-1]
    }
}
function Start-OptimizerToolbox {
    $tasks=@(Get-ToolboxCatalogue)
    $drawers=@('learning','fun','repair','windows-apps','projects','packages','node','configuration','python')
    while($true) {
        Show-OptimizerHeader 'TOOLBOX | choose a drawer'
        for($i=0;$i -lt $drawers.Count;$i++) {
            $drawer=$drawers[$i]; $count=@($tasks | Where-Object {$_.drawer -eq $drawer}).Count
            Write-OptimizerText (" {0}. {1} ({2} tools)" -f ($i+1),$drawer,$count)
        }
        Write-OptimizerText '  F. Find a tool    B. Back' Title
        Write-OptimizerText '  D. Dashboard     T. Saved tasks    L. Last result' Title
        $answer=Read-OptimizerInput 'Open a drawer or choose a shortcut'
        if ($answer -in @('0','B')) { return }
        if ($answer -eq 'D') { Show-OptimizerDashboard; continue }
        if ($answer -eq 'T') { Show-OptimizerSavedTasks; continue }
        if ($answer -eq 'L') { Show-OptimizerLastResult -Wait; continue }
        if ($answer -ieq 'F') {
            $query=(Read-OptimizerInput 'Search words (Enter cancels)').Trim()
            if ($query) { $found=@($tasks | Where-Object { "$($_.name) $($_.description)".IndexOf($query,[StringComparison]::OrdinalIgnoreCase) -ge 0 }); Show-ToolboxTaskList $found 'TOOLBOX | search results' }
            continue
        }
        $index=0
        if (-not [int]::TryParse($answer,[ref]$index) -or $index -lt 1 -or $index -gt $drawers.Count) { Write-Output 'Choose a drawer number or a displayed shortcut.'; continue }
        $drawer=$drawers[$index-1]
        Show-ToolboxTaskList @($tasks | Where-Object {$_.drawer -eq $drawer}) "TOOLBOX > $drawer"
    }
}
