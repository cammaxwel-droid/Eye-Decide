function Initialize-OptimizerConsole {
    if ([Console]::IsOutputRedirected) { return }
    try {
        $ui=$Host.UI.RawUI
        $ui.WindowTitle='NPM Optimizer | Python, Node.js and NPX'
        $maximum=$ui.MaxPhysicalWindowSize
        $width=[Math]::Min(110,$maximum.Width); $height=[Math]::Min(36,$maximum.Height)
        if ($width -lt 60 -or $height -lt 15) { return }
        $buffer=$ui.BufferSize
        $buffer.Width=[Math]::Max($buffer.Width,$width); $buffer.Height=[Math]::Max($buffer.Height,1000)
        $ui.BufferSize=$buffer
        $size=$ui.WindowSize; $size.Width=$width; $size.Height=$height; $ui.WindowSize=$size
        $buffer=$ui.BufferSize; $buffer.Width=$width; $ui.BufferSize=$buffer
    } catch { } # Windows Terminal may own sizing. Keep the user's host usable.
}
function Show-OptimizerDashboard {
    param([switch]$Compact)
    if (-not $Compact) { Show-OptimizerHeader 'Project dashboard' -Section DASHBOARD }
    if (-not (Test-Path -LiteralPath $script:ToolkitPath -PathType Container)) { Write-OptimizerText 'Project folder unavailable. Use My projects to select another.' Warning; return }
    $manifest=Join-Path $script:ToolkitPath 'package.json'
    $scripts=@(); $node='No package.json'
    if (Test-Path -LiteralPath $manifest -PathType Leaf) {
        $project=Read-ToolkitProject
        if ($project -is [string]) { $node='package.json unreadable - inspect before running commands' }
        else {
            $scripts=@($project.scripts.PSObject.Properties | Where-Object {$_.MemberType -eq 'NoteProperty'} | ForEach-Object {$_.Name})
            $node="npm project: $($project.name) | $($scripts.Count) script(s)"
        }
    }
    $pythonFiles=@(Get-ChildItem -LiteralPath $script:ToolkitPath -Filter '*.py' -File -ErrorAction SilentlyContinue)
    $pyconfig=(Test-Path -LiteralPath (Join-Path $script:ToolkitPath 'pyproject.toml')) -or (Test-Path -LiteralPath (Join-Path $script:ToolkitPath 'requirements.txt'))
    $venv=Test-Path -LiteralPath (Join-Path $script:ToolkitPath '.venv\Scripts\python.exe') -PathType Leaf
    Write-OptimizerText "  Node     $node"
    Write-OptimizerText "  Python   $($pythonFiles.Count) top-level script(s) | config: $pyconfig | .venv interpreter: $venv"
    if ($script:OptimizerLastResult) { Write-OptimizerText "  Last     [$($script:OptimizerLastResult.Status)] $($script:OptimizerLastResult.Title)" Muted }
    if ($Compact) { return }
    foreach($name in @('node.exe','npm.cmd','npx.cmd','python.exe')) {
        $command=Get-Command $name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        Write-Output "${name}: $(if ($command) {$command.Source} else {'not found on PATH'})"
    }
    if ($scripts.Count) { Write-Output "npm scripts: $($scripts -join ', ') | use 3 to inspect/run, or T to save a task." }
    if ($pythonFiles.Count -or $pyconfig -or $venv) { Write-Output 'Python work: use 11 for interpreter selection, environment management and script execution.' }
    if ((Test-Path -LiteralPath $manifest) -and -not (Test-Path -LiteralPath (Join-Path $script:ToolkitPath 'node_modules'))) { Write-OptimizerText 'No local node_modules. Dependencies may be missing or installed in a workspace parent; use health checks before repairing.' Warning }
    if (-not $scripts.Count -and -not $pythonFiles.Count) { Write-Output 'No runnable scripts detected here. Choose another folder, or try Toolbox > learning > practice project.' }
    Write-Output 'This dashboard reads local files only. PATH presence does not verify runtime health or compatibility. No commands were launched.'
}
function Get-OptimizerResultOutput {
    param([string]$Text)
    $tail=(@($Text -split '\r?\n' | Select-Object -Last 60) -join "`n")
    $tail=$tail -replace '(?i)(https?://)[^\s/@]+:[^\s/@]+@','$1[redacted]@'
    $tail=$tail -replace '(?i)((?:token|password|secret|api[_-]?key|authorization)\s*[:=]\s*)[^\s,;]+','$1[redacted]'
    if ($tail.Length -gt 12000) { $tail=$tail.Substring($tail.Length-12000) }
    return $tail
}
function Set-OptimizerLastResult {
    param(
        [string]$Title,
        [string]$Status,
        [object]$Code=$null,
        [string]$Output='',
        [string]$Folder=$script:ToolkitPath
    )
    $script:OptimizerLastResult=[pscustomobject]@{
        Title=$Title
        Status=$Status
        Code=$Code
        Output=(Get-OptimizerResultOutput $Output)
        Folder=$Folder
        Time=(Get-Date).ToString('yyyy-MM-dd HH:mm:ss')
    }
    $script:OptimizerResultSerial++
}
function Write-OptimizerResultStatus {
    param([string]$Status)
    $style=switch ($Status) {
        'Success' { 'Success' }
        { $_ -in @('Failed','Error','Nonzero exit') } { 'Error' }
        { $_ -in @('Cancelled','Unavailable') } { 'Warning' }
        default { 'Normal' }
    }
    Write-OptimizerText "  Status    $Status" $style
}
function Show-OptimizerLastResult {
    param([switch]$Wait)
    Show-OptimizerHeader 'Last result' -Section RESULT -HideProject
    $result=$script:OptimizerLastResult
    if ($result) {
        Write-OptimizerResultStatus $result.Status
        Write-Output "  Task      $($result.Title)"
        Write-Output "  Folder    $($result.Folder)"
        Write-Output "  Time      $($result.Time)"
        if ($null -ne $result.Code) { Write-Output "  Exit code $($result.Code)" }
        Write-OptimizerText ''
        Write-OptimizerText '  OUTPUT | Result details  ' Output
        if ($result.Output) { Write-Output $result.Output }
        else { Write-Output 'No captured text. Live command output may be in the terminal scrollback.' }
        Write-OptimizerText '  Session only | Up to 60 lines / 12,000 characters | Common credential patterns redacted' Muted
    } else {
        Write-Output 'No result recorded yet. Run a check or task first.'
    }
    if ($Wait) { [void](Read-OptimizerInput 'Press Enter to return') }
}
function Invoke-OptimizerMenuAction {
    param([scriptblock]$Action,[string]$Title,[string]$Folder=$script:ToolkitPath)
    $before=$script:OptimizerResultSerial
    $tail=[Collections.Generic.Queue[string]]::new()
    try {
        & $Action | ForEach-Object {
            $tail.Enqueue([string]$_)
            if ($tail.Count -gt 60) { [void]$tail.Dequeue() }
            Write-Output $_
        }
        $captured=$tail.ToArray() -join "`n"
        if ($script:OptimizerResultSerial -eq $before) {
            Set-OptimizerLastResult $Title 'Returned' -Output $captured -Folder $Folder
        } elseif ($captured) {
            $result=$script:OptimizerLastResult
            $details=(@($result.Output,$captured) | Where-Object { $_ } | Select-Object -Unique) -join "`n"
            $result.Output=Get-OptimizerResultOutput $details
        }
    } catch {
        Set-OptimizerLastResult $Title 'Error' -Output $_.Exception.Message -Folder $Folder
        Write-OptimizerText "Could not finish: $($script:OptimizerLastResult.Output)" Error
        Write-Output 'Review any partial changes before trying again.'
    }
    Write-OptimizerText ''
    Write-OptimizerText '  RESULT | L. Last result  ' Result
    Write-OptimizerResultStatus $script:OptimizerLastResult.Status
}
function Get-OptimizerSavedTaskPath { Join-Path (Get-OptimizerDataPath) 'saved-tasks.json' }
function Read-OptimizerSavedTasks {
    $path=Get-OptimizerSavedTaskPath
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { return }
    if ((Get-Item -LiteralPath $path).Length -gt 256KB) { throw 'Saved-task file is too large; it was not changed.' }
    $data=Get-Content -LiteralPath $path -Raw | ConvertFrom-Json -ErrorAction Stop
    if ($data.schema -ne 1 -or @($data.tasks).Count -gt 50) { throw 'Unsupported saved-task file; it was not changed.' }
    $ids=[Collections.Generic.HashSet[string]]::new()
    foreach($task in @($data.tasks)) { Test-OptimizerSavedTask $task; if(-not $ids.Add($task.id)){throw 'Duplicate saved-task identity; file was not changed.'}; Write-Output $task }
}
function Test-OptimizerSavedTask {
    param($Task)
    if ($Task.id -notmatch '^[a-f0-9]{32}\z' -or $Task.name -isnot [string] -or -not $Task.name.Trim() -or $Task.name.Length -gt 80 -or $Task.name -match '[\x00-\x1f]' -or $Task.project -isnot [string] -or -not [IO.Path]::IsPathRooted($Task.project)) { throw 'Invalid saved-task identity or folder.' }
    if ($Task.kind -notin @('npm','python','npx') -or @($Task.arguments).Count -gt 100) { throw 'Invalid saved-task type or arguments.' }
    foreach($arg in @($Task.arguments)) { if ($arg -isnot [string] -or $arg.Length -gt 4096 -or $arg -match '[\x00-\x1f\x7f]') { throw 'Invalid saved-task argument.' } }
    if ($Task.kind -eq 'npm' -and $Task.target -notmatch '^[a-zA-Z0-9_][a-zA-Z0-9_:@./-]*\z') { throw 'Invalid npm script name.' }
    if ($Task.kind -eq 'python' -and ($Task.target -notmatch '\.py\z' -or [IO.Path]::GetFileName($Task.target) -cne $Task.target)) { throw 'Invalid Python script filename.' }
    if ($Task.kind -eq 'npx' -and (-not (Test-ToolkitPackageName $Task.package) -or $Task.version -notmatch '^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?\z' -or $Task.target -notmatch '^[a-zA-Z0-9_][a-zA-Z0-9_.-]*\z')) { throw 'Invalid pinned NPX task.' }
}
function Write-OptimizerSavedTasks {
    param([object[]]$Tasks,[string]$ExpectedHash)
    foreach($task in $Tasks) { Test-OptimizerSavedTask $task }
    if ($Tasks.Count -gt 50) { throw 'At most 50 saved tasks are supported.' }
    $path=Get-OptimizerSavedTaskPath
    if ((Get-OptimizerFileHash $path) -ne $ExpectedHash) { throw 'Saved tasks changed since preview. Reopen the task menu.' }
    [IO.Directory]::CreateDirectory((Split-Path -Parent $path)) | Out-Null
    $temp=$path+'.'+[guid]::NewGuid().ToString('N')+'.tmp'
    try {
        [IO.File]::WriteAllText($temp,(@{schema=1;tasks=@($Tasks)} | ConvertTo-Json -Depth 10),[Text.UTF8Encoding]::new($false))
        if ((Get-OptimizerFileHash $path) -ne $ExpectedHash) { throw 'Saved tasks changed while preparing the edit.' }
        if (Test-Path -LiteralPath $path) { [IO.File]::Replace($temp,$path,[NullString]::Value) } else { [IO.File]::Move($temp,$path) }
    } finally { if(Test-Path -LiteralPath $temp){Remove-Item -LiteralPath $temp -ErrorAction SilentlyContinue} }
}
function New-OptimizerSavedTask {
    $hash=Get-OptimizerFileHash (Get-OptimizerSavedTaskPath)
    $existing=@(Read-OptimizerSavedTasks)
    if ($existing.Count -ge 50) { Write-Output 'Saved-task limit reached. Remove an unused entry first.'; return }
    $kind=Select-ToolkitItem @('npm project script','Python project script','Pinned NPX tool')
    if (-not $kind) { return }
    $task=[pscustomobject]@{id=[guid]::NewGuid().ToString('N');name='';project=$script:ToolkitPath;kind='';target='';package='';version='';arguments=@()}
    switch ($kind) {
        'npm project script' {
            $project=Read-ToolkitProject
            if ($project -is [string]) { Write-Output $project; return }
            $names=@($project.scripts.PSObject.Properties | Where-Object {$_.MemberType -eq 'NoteProperty'} | ForEach-Object {$_.Name})
            if(-not $names.Count){Write-Output 'No declared npm scripts.';return}
            $task.target=Select-ToolkitItem $names; $task.kind='npm'
        }
        'Python project script' {
            $files=@(Get-ChildItem -LiteralPath $script:ToolkitPath -Filter '*.py' -File | Sort-Object Name)
            if(-not $files.Count){Write-Output 'No top-level Python scripts.';return}
            $task.target=Select-ToolkitItem @($files.Name); $task.kind='python'
        }
        'Pinned NPX tool' {
            $name=(Read-OptimizerInput 'Package name (Enter cancels)').Trim(); if(-not $name){return}
            $details=Read-ToolkitPackageDetails $name; if(-not $details){return}
            $bins=if($details.bin -is [string]){@($name -replace '^@[^/]+/','')}else{@($details.bin.PSObject.Properties | Where-Object {$_.MemberType -eq 'NoteProperty'} | ForEach-Object {$_.Name})}
            if(-not $bins.Count){Write-Output 'No runnable executable in this package.';return}
            $task.target=Select-ToolkitItem $bins; $task.kind='npx'; $task.package=$name; $task.version=$details.version
        }
    }
    if(-not $task.target){return}
    $task.arguments=ConvertFrom-ToolkitArguments (Read-OptimizerInput 'Arguments (Enter means none; quotes group text)')
    $task.name=(Read-OptimizerInput 'Task label (Enter cancels)').Trim(); if(-not $task.name){return}
    Test-OptimizerSavedTask $task
    if($existing | Where-Object {$_.name -ieq $task.name}){Write-Output 'That label already exists. Choose another label or remove the old entry.';return}
    $preview=$task | Select-Object name,project,kind,target,package,version,arguments | ConvertTo-Json -Depth 5
    if(-not (Confirm-OptimizerChange 'Save task (does not execute it)' "$preview`nStored locally in plain text. Do not save passwords or access tokens as arguments. Every replay requires a fresh command preview and YES.")){Write-Output 'Cancelled. Task not saved.';return}
    Write-OptimizerSavedTasks ($existing+@($task)) $hash
    Write-OptimizerText 'Task saved. Nothing was executed.' Success
}
function Start-OptimizerSavedTask {
    param($Task)
    Test-OptimizerSavedTask $Task
    if (-not (Test-Path -LiteralPath $Task.project -PathType Container)) {
        Set-OptimizerLastResult $Task.name 'Unavailable' -Folder $Task.project
        Write-Output 'Saved project is unavailable. Nothing ran.'
        return
    }
    $previous=$script:ToolkitPath
    $script:ToolkitPath=$Task.project
    try {
        if ($Task.kind -eq 'python') {
            $file=Join-Path $Task.project $Task.target
            if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
                Set-OptimizerLastResult $Task.name 'Unavailable'
                Write-Output 'Saved Python script is missing. Nothing ran.'
                return
            }
            $python=Get-OptimizerPython
            $before=$script:OptimizerResultSerial
            Invoke-OptimizerPythonApproved $python (@('-B',$file)+@($Task.arguments)) 'Replay saved Python task. The current file will execute and can change files. The interpreter is selected for this run.'
            if ($script:OptimizerResultSerial -ne $before) { $script:OptimizerLastResult.Title=$Task.name }
            return
        }
        $preview=@()
        if ($Task.kind -eq 'npm') {
            $project=Read-ToolkitProject
            if ($project -is [string] -or -not $project.scripts -or -not $project.scripts.PSObject.Properties[$Task.target]) {
                Set-OptimizerLastResult $Task.name 'Unavailable'
                Write-Output 'Saved npm script is missing from a readable manifest. Nothing ran.'
                return
            }
            $preview+="Current script body: $($project.scripts.($Task.target))"
            foreach ($hook in @("pre$($Task.target)","post$($Task.target)")) {
                if ($project.scripts.$hook) { $preview+="$($hook): $($project.scripts.$hook)" }
            }
            $taskArguments=@('run-script','--global=false','--workspaces=false',$Task.target,'--')+@($Task.arguments)
            $impact='Runs the current project script and pre/post hooks. They may have changed since the task was saved.'
        } else {
            $taskArguments=@('exec','--yes','--global=false','--workspaces=false',"--package=$($Task.package)@$($Task.version)",'--',$Task.target)+@($Task.arguments)
            $impact='May download the pinned package and execute third-party code. It can change files.'
        }
        $runtime=Get-ToolkitNpxRuntime
        $line=(@($runtime.Cli)+$taskArguments | ForEach-Object {ConvertTo-ToolkitNativeArgument $_}) -join ' '
        $preview+=@("Exact command: $(ConvertTo-ToolkitNativeArgument $runtime.Node) $line", $impact)
        if (-not (Confirm-OptimizerChange $Task.name ($preview -join "`n"))) {
            Write-Output 'Cancelled. Saved task did not run.'
            return
        }
        Show-OptimizerHeader $Task.name -Section OUTPUT -HideProject | ForEach-Object { Write-Host $_ }
        $code=Invoke-ToolkitNpxProcess @{Node=$runtime.Node;CommandLine=$line;Folder=$Task.project}
        $status=if ($code -eq 0) { 'Success' } else { 'Failed' }
        Set-OptimizerLastResult $Task.name $status $code 'Live task output is in the terminal scrollback.'
        if ($code -eq 0) { Write-Output 'Saved task finished successfully.' }
        else { Write-Output "Saved task failed with exit code $code. Review the command output." }
    } finally {
        $script:ToolkitPath=$previous
    }
}
function Show-OptimizerSavedTasks {
    while($true) {
        Show-OptimizerHeader 'Saved tasks'
        Write-OptimizerText "  1. Save a new task`n  2. Review and run a saved task`n  3. Remove a saved task"
        Write-OptimizerText '  B. Back    D. Dashboard    L. Last result' Title
        $choice=Read-OptimizerInput 'Choose an action or shortcut'
        if ($choice -in @('0','B')) { return }
        if ($choice -eq 'D') { Show-OptimizerDashboard; continue }
        if ($choice -eq 'L') { Show-OptimizerLastResult -Wait; continue }
        try {
            if($choice -eq '1'){New-OptimizerSavedTask;continue}
            if ($choice -notin @('2','3')) { Write-OptimizerText 'Choose a displayed number or shortcut.' Warning; continue }
            $hash=Get-OptimizerFileHash (Get-OptimizerSavedTaskPath)
            $tasks=@(Read-OptimizerSavedTasks)
            if(-not $tasks.Count){Write-Output 'No saved tasks yet.';continue}
            $labels=@($tasks | ForEach-Object {"$($_.name) | $($_.kind) | $($_.project)"})
            $selected=Select-ToolkitItem $labels; if(-not $selected){continue}
            $task=$tasks[[Array]::IndexOf($labels,$selected)]
            if ($choice -eq '2') {
                Invoke-OptimizerMenuAction { Start-OptimizerSavedTask $task } $task.name -Folder $task.project
            }
            elseif(Confirm-OptimizerChange 'Remove saved task' "Remove shortcut '$($task.name)' only. Its project files remain unchanged."){
                Write-OptimizerSavedTasks @($tasks | Where-Object {$_.id -ne $task.id}) $hash
                Write-Output 'Saved entry removed; project files untouched.'
            }
        } catch { Write-OptimizerText $_.Exception.Message Error }
    }
}
