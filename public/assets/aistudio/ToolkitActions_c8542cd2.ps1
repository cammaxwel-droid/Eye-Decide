# Loaded by NpmToolkit.ps1. No commands run merely by loading this file.
function Get-ToolkitSettingsPath {
    Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'NpmToolkit\settings.json'
}

function Read-ToolkitSavedFolder {
    try {
        $settingsPath = Get-ToolkitSettingsPath
        if (-not (Test-Path -LiteralPath $settingsPath -PathType Leaf)) { return }
        $settings = [IO.File]::ReadAllText($settingsPath) | ConvertFrom-Json -ErrorAction Stop
        if ($settings.projectPath -isnot [string] -or [string]::IsNullOrWhiteSpace($settings.projectPath)) { throw 'Invalid saved path' }
        $savedFolder = Get-Item -LiteralPath $settings.projectPath -ErrorAction Stop
        if (-not $savedFolder.PSIsContainer -or $savedFolder.PSProvider.Name -ne 'FileSystem') { throw 'Unavailable folder' }
        return $savedFolder.FullName
    } catch { Write-Host 'The saved project folder is unavailable or its setting cannot be read. Using the current folder.' }
}

function Resolve-ToolkitStartupFolder {
    param([string]$RequestedPath, [bool]$ExplicitPath)
    if (-not $ExplicitPath) {
        $saved = Read-ToolkitSavedFolder
        if ($saved) { return $saved }
    }
    return $RequestedPath
}

function Save-ToolkitFolder {
    param([string]$Path)
    $temporary = $null
    try {
        $settingsPath = Get-ToolkitSettingsPath
        $settingsDirectory = Split-Path -Parent $settingsPath
        [IO.Directory]::CreateDirectory($settingsDirectory) | Out-Null
        $temporary = Join-Path $settingsDirectory ([guid]::NewGuid().ToString('N') + '.tmp')
        $recent = @($Path) + @(Read-ToolkitRecentFolders)
        $unique = [Collections.Generic.List[string]]::new()
        foreach ($entry in $recent) {
            if ($entry -is [string] -and $entry -and -not ($unique | Where-Object { $_.TrimEnd('\') -ieq $entry.TrimEnd('\') })) { $unique.Add($entry) }
            if ($unique.Count -ge 10) { break }
        }
        $settings = [pscustomobject]@{}
        if (Test-Path -LiteralPath $settingsPath -PathType Leaf) {
            try {
                $previous = [IO.File]::ReadAllText($settingsPath) | ConvertFrom-Json -ErrorAction Stop
                if ($previous -is [pscustomobject]) { $settings = $previous }
            } catch { } # A new explicit folder choice can replace unreadable toolkit settings.
        }
        $settings | Add-Member -NotePropertyName projectPath -NotePropertyValue $Path -Force
        $settings | Add-Member -NotePropertyName recentProjects -NotePropertyValue @($unique.ToArray()) -Force
        $json = $settings | ConvertTo-Json -Depth 20
        [IO.File]::WriteAllText($temporary, $json, [Text.UTF8Encoding]::new($false))
        Move-Item -LiteralPath $temporary -Destination $settingsPath -Force -ErrorAction Stop
        Write-Output 'Project folder saved for next time.'
    } catch {
        Write-Output 'This folder is selected for this session, but the setting could not be saved for next time.'
    } finally {
        if ($temporary -and (Test-Path -LiteralPath $temporary -PathType Leaf)) {
            Remove-Item -LiteralPath $temporary -ErrorAction SilentlyContinue
        }
    }
}

function Show-ToolkitFolderPicker {
    if ([Threading.Thread]::CurrentThread.GetApartmentState() -ne 'STA') {
        throw 'Open the toolkit using powershell.exe -STA to use the folder picker.'
    }
    Add-Type -AssemblyName System.Windows.Forms -ErrorAction Stop
    $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
    try {
        $dialog.Description = 'Choose your project folder (the folder containing package.json)'
        $dialog.ShowNewFolderButton = $false
        $dialog.SelectedPath = $script:ToolkitPath
        if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
            return $dialog.SelectedPath
        }
    } finally { $dialog.Dispose() }
}

function Select-ToolkitFolder {
    try { $candidate = Show-ToolkitFolderPicker }
    catch {
        Write-Output 'The Windows folder picker could not open. Folder unchanged. Try launching the toolkit with powershell.exe -STA.'
        return
    }
    if (-not $candidate) { Write-Output 'Folder unchanged.'; return }
    Set-ToolkitFolder $candidate
}

function Set-ToolkitFolder {
    param([string]$candidate)
    try {
        $folder = Get-Item -LiteralPath $candidate -ErrorAction Stop
        if (-not $folder.PSIsContainer -or $folder.PSProvider.Name -ne 'FileSystem') { throw 'Not a folder' }
        $script:ToolkitPath = $folder.FullName
        Write-Output "Selected: $script:ToolkitPath"
        Save-ToolkitFolder $script:ToolkitPath
        if (-not (Test-Path -LiteralPath (Join-Path $script:ToolkitPath 'package.json') -PathType Leaf)) {
            Write-Output 'This folder has no package.json. Package actions need a folder containing that file.'
        }
    } catch { Write-Output 'That folder could not be opened. The selected project has not changed.' }
}

function Read-ToolkitRecentFolders {
    try {
        $settingsPath = Get-ToolkitSettingsPath
        if (-not (Test-Path -LiteralPath $settingsPath -PathType Leaf)) { return }
        $settings = [IO.File]::ReadAllText($settingsPath) | ConvertFrom-Json -ErrorAction Stop
        $seen = [Collections.Generic.List[string]]::new()
        foreach ($entry in (@($settings.projectPath) + @($settings.recentProjects))) {
            if ($entry -is [string] -and -not [string]::IsNullOrWhiteSpace($entry) -and -not ($seen | Where-Object { $_.TrimEnd('\') -ieq $entry.TrimEnd('\') })) {
                $seen.Add($entry)
                Write-Output $entry
                if ($seen.Count -ge 10) { break }
            }
        }
    } catch { Write-Host 'Recent projects could not be read. Choose a folder to start a new list.' }
}

function Select-ToolkitRecentProject {
    $paths = @(Read-ToolkitRecentFolders)
    if (-not $paths.Count) { Write-Output 'No recent projects yet. Use My projects > Choose project folder.'; return }
    $labels = @($paths | ForEach-Object {
        if (Test-Path -LiteralPath $_ -PathType Container) { $_ }
        else { "$_ [unavailable]" }
    })
    $selected = Select-ToolkitItem $labels
    if (-not $selected) { Write-Output 'Project unchanged.'; return }
    Set-ToolkitFolder $paths[[Array]::IndexOf($labels,$selected)]
}

function Show-ToolkitDiagnostics {
    param($Result)
    if ($Result.Missing) { Write-Output 'npm was not found on PATH. Reopen your terminal if it was recently installed.'; return }
    $messages = [ordered]@{
        'E404|404 Not Found' = 'Package or version not found. Check the spelling and selected registry; private packages may also require access.'
        'E401|E403|ENEEDAUTH' = 'The registry refused access. Check your npm login and package permissions.'
        'ENOTFOUND|EAI_AGAIN|ECONN|ETIMEDOUT|FETCH_ERROR' = 'npm could not reach the registry. Check your connection, proxy, or registry address.'
        'CERT_|SELF_SIGNED|UNABLE_TO_VERIFY' = 'The registry certificate could not be verified. Check the configured certificate or proxy.'
        'ERESOLVE|peer dep' = 'Some packages require incompatible dependency versions. Review the conflict before changing versions.'
        'EBADENGINE|Unsupported engine' = 'A package expects a different Node.js or npm version.'
        'deprecated' = 'A maintainer has marked a package or version as deprecated. Consider its suggested replacement; this alone is not a vulnerability finding.'
        'EACCES|EPERM|EBUSY' = 'npm could not access a file. Check permissions and whether another program has it open.'
        'ENOSPC' = 'There is not enough disk space to finish.'
        'ENOLOCK' = 'The vulnerability check needs an existing npm lockfile. The toolkit will not create one automatically.'
        'ENOENT' = 'npm could not find a required file or command. Check the project path and installed dependencies.'
        'ELSPROBLEMS' = 'The installed dependency tree has missing, invalid, or extra packages.'
        'vulnerabilit' = 'npm reported security-related information. Use Project health to see the vulnerability summary.'
    }
    $matched = $false
    foreach ($pattern in $messages.Keys) {
        if ($Result.Text -match $pattern) { Write-Output $messages[$pattern]; $matched = $true }
    }
    if (-not $matched -and $Result.Text -match '(?i)warn') {
        Write-Output 'npm issued a warning that has no specific translation here. Review its output above; a warning alone does not mean the command failed.'
    } elseif (-not $matched -and $Result.Code -ne 0) {
        Write-Output "The command failed (exit $($Result.Code)). Review its output above. A script or tool may have its own error message."
    }
}

function Invoke-ToolkitRead {
    param([string[]]$Arguments)
    $cache = Join-Path ([IO.Path]::GetTempPath()) 'NpmToolkit-cache'
    # npm 11.20 ls can crash on missing dependencies with --workspaces=false.
    # Let ls use its normal workspace context; other checks target this folder only.
    $workspaceFlags = if ($Arguments[0] -eq 'ls') { @() } else { @('--workspaces=false') }
    Push-Location -LiteralPath $script:ToolkitPath
    try {
        Invoke-ToolkitCommand 'npm.cmd' ($Arguments + $workspaceFlags + @('--json','--global=false','--ignore-scripts','--update-notifier=false','--logs-max=0',"--cache=$cache",'--fetch-retries=0','--fetch-timeout=15000','--loglevel=silent'))
    } finally { Pop-Location }
}

function Test-ToolkitPackageName {
    param([string]$Name)
    # Registry names only: no URLs, paths, version expressions, flags, or shell syntax.
    return $Name -cmatch '^(?:@[a-z0-9][a-z0-9._-]*/)?[a-z0-9][a-z0-9._-]*$'
}

function Read-ToolkitPackageDetails {
    param([string]$Name)
    if (-not (Test-ToolkitPackageName $Name)) { Write-Host 'Enter a registry package name such as lodash or @scope/package.'; return }
    Write-Host "Looking up $Name in the configured registry..."
    $result = Invoke-ToolkitRead @('view',$Name)
    try {
        if ($result.Missing -or $result.Code -ne 0) { throw 'Lookup failed' }
        $data = ConvertFrom-Json $result.Text -ErrorAction Stop
        if ($data.name -cne $Name -or $data.version -notmatch '^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$') { throw 'Invalid metadata' }
    } catch {
        Show-ToolkitDiagnostics $result | ForEach-Object { Write-Host $_ }
        Write-Host 'Package details could not be verified. Nothing will be installed or run.'
        return
    }
    # Registry text is untrusted; strip terminal control characters before display.
    $description = if ($data.description) { [string]$data.description } else { 'No description supplied by the publisher.' }
    Write-Host ("Package: {0}@{1}`nPublisher description: {2}" -f $Name,$data.version,($description -replace '[\x00-\x1f\x7f-\x9f]',' '))
    if ($data.deprecated) { Write-Host 'Warning: the publisher marked this version as deprecated.' }
    return $data
}

function Invoke-ToolkitApproved {
    param([string[]]$Arguments, [string]$Impact)
    $preview="Exact command: npm.cmd $($Arguments -join ' ')`n$Impact"
    if (-not (Confirm-OptimizerChange 'npm command' $preview)) {
        Write-Output 'Cancelled. No command was run.'
        return
    }
    Show-OptimizerHeader 'npm command' -Section OUTPUT -HideProject | ForEach-Object { Write-Host $_ }
    Push-Location -LiteralPath $script:ToolkitPath
    try { $result = Invoke-ToolkitCommand 'npm.cmd' $Arguments -Live }
    finally { Pop-Location }
    Show-ToolkitDiagnostics $result
    if (-not $result.Missing -and $result.Code -eq 0) { Write-Output 'Command finished successfully.' }
    else { Write-Output 'Command did not finish successfully. It may have made partial changes; no automatic retry or rollback was attempted.' }
}

function Install-ToolkitPackage {
    $project = Read-ToolkitProject
    if ($project -is [string]) { Write-Output $project; return }
    $name = (Read-OptimizerInput 'Package name (Enter cancels)').Trim()
    if (-not $name) { return }
    $details = Read-ToolkitPackageDetails $name
    if (-not $details) { return }
    Invoke-ToolkitApproved @('install','--global=false','--workspaces=false','--',"$name@$($details.version)") 'This installs the displayed version as a project dependency. npm may modify package.json, the lockfile and node_modules, and run package lifecycle scripts.'
}

function Select-ToolkitItem {
    param([string[]]$Items)
    for ($i=0; $i -lt $Items.Count; $i++) { Write-Host ("{0}. {1}" -f ($i+1),$Items[$i]) }
    $answer = Read-OptimizerInput 'Choose a number (Enter cancels)'
    if (-not $answer) { return }
    $number = 0
    if (-not [int]::TryParse($answer,[ref]$number) -or $number -lt 1 -or $number -gt $Items.Count) { Write-Host 'Invalid selection. Nothing was run.'; return }
    return $Items[$number-1]
}

function Start-ToolkitScript {
    $project = Read-ToolkitProject
    if ($project -is [string]) { Write-Output $project; return }
    $names = @($project.scripts.PSObject.Properties | Where-Object { $_.MemberType -eq 'NoteProperty' } | ForEach-Object { $_.Name })
    if (-not $names.Count) { Write-Output 'No scripts are declared.'; return }
    $name = Select-ToolkitItem $names
    if (-not $name) { return }
    if ($name -notmatch '^[a-zA-Z0-9_:@./-]+$' -or $name.StartsWith('-')) { Write-Output 'This script name contains unsupported command characters. Nothing was run.'; return }
    Write-Host "Script body: $($project.scripts.$name)"
    foreach ($hook in @("pre$name","post$name")) { if ($project.scripts.$hook) { Write-Host "${hook}: $($project.scripts.$hook)" } }
    Invoke-ToolkitApproved @('run-script','--global=false','--workspaces=false','--',$name) 'This executes project code, including configured pre/post hooks. The script can change files or start a long-running process.'
}

function Update-ToolkitPackage {
    $project = Read-ToolkitProject
    if ($project -is [string]) { Write-Output $project; return }
    $names = @(foreach ($kind in @('dependencies','devDependencies','optionalDependencies','peerDependencies')) {
        $project.$kind.PSObject.Properties | Where-Object { $_.MemberType -eq 'NoteProperty' } | ForEach-Object { $_.Name }
    }) | Sort-Object -Unique
    if (-not $names) { Write-Output 'No declared packages to update.'; return }
    $name = Select-ToolkitItem @($names)
    if (-not $name) { return }
    if (-not (Test-ToolkitPackageName $name)) { Write-Output 'Unsupported package name. Nothing was run.'; return }
    Invoke-ToolkitApproved @('update','--global=false','--workspaces=false','--',$name) 'This updates the selected package within its declared version range. npm may change the lockfile, installed dependency tree and run lifecycle scripts. Related dependencies can also change.'
}

function Show-ToolkitHealth {
    $project = Read-ToolkitProject
    if ($project -is [string]) { Write-Output $project; return }
    Write-Output 'Checking installed direct dependencies (read-only; npm may include workspace links)...'
    $result = Invoke-ToolkitRead @('ls','--depth=0','--include=dev','--include=optional','--include=peer')
    try {
        $tree = ConvertFrom-Json $result.Text -ErrorAction Stop
        if ($result.Missing -or $result.Code -notin @(0,1) -or -not $tree -or ($tree.error -and $tree.error.code -ne 'ELSPROBLEMS')) { throw 'Failed' }
        $problems = @($tree.problems | Where-Object { $_ })
        if ($result.Code -ne 0 -and -not $problems.Count) { throw 'Failed' }
        if (-not $problems.Count) { Write-Output 'npm reported no direct dependency problems.' }
        foreach ($problem in $problems) {
            if ($problem -match '^missing:') { Write-Output "Missing dependency (declared but not installed): $($problem -replace '^missing:\s*','')" }
            elseif ($problem -match '^invalid:') { Write-Output "Installed version does not meet requirements: $($problem -replace '^invalid:\s*','')" }
            elseif ($problem -match '^extraneous:') { Write-Output "Installed but not declared here: $($problem -replace '^extraneous:\s*','')" }
            else { Write-Output "Dependency issue: $problem" }
        }
    } catch { Show-ToolkitDiagnostics $result; Write-Output 'Dependency inspection was incomplete; project health is unknown.' }
    if (-not ((Test-Path -LiteralPath (Join-Path $script:ToolkitPath 'package-lock.json')) -or (Test-Path -LiteralPath (Join-Path $script:ToolkitPath 'npm-shrinkwrap.json')))) {
        Write-Output 'Vulnerability check skipped: no npm lockfile exists. Nothing was created; vulnerability status is unknown.'; return
    }
    Write-Output 'Checking known vulnerabilities. npm sends dependency information to your configured audit registry; no fixes are applied.'
    $result = Invoke-ToolkitRead @('audit','--package-lock-only','--include=dev','--include=optional','--include=peer')
    try {
        $audit = ConvertFrom-Json $result.Text -ErrorAction Stop
        if ($result.Missing -or $result.Code -notin @(0,1) -or $audit.error -or $null -eq $audit.metadata.vulnerabilities.total) { throw 'Failed' }
        $v = $audit.metadata.vulnerabilities
        Write-Output "Known vulnerable packages: $($v.total) (critical: $($v.critical), high: $($v.high), moderate: $($v.moderate), low: $($v.low), info: $($v.info))."
        foreach ($entry in $audit.vulnerabilities.PSObject.Properties) {
            Write-Output "$($entry.Name): $($entry.Value.severity) severity; affected range: $($entry.Value.range)"
        }
        Write-Output 'This reflects known advisories for the lockfile, not a guarantee of safety or proof of exploitability. No audit fix was run.'
    } catch { Show-ToolkitDiagnostics $result; Write-Output 'Vulnerability check was incomplete. Do not treat this as a clean result.' }
}

function ConvertFrom-ToolkitArguments {
    param([string]$Text)
    if ($Text -match '[\x00-\x08\x0a-\x1f\x7f]') { throw 'Arguments must be a single line without control characters.' }
    $items = [Collections.Generic.List[string]]::new()
    $token = [Text.StringBuilder]::new()
    $quote = [char]0
    $started = $false
    foreach ($character in $Text.ToCharArray()) {
        if ($quote -ne [char]0) {
            if ($character -eq $quote) { $quote = [char]0 }
            else { [void]$token.Append($character) }
        } elseif ($character -eq '"' -or $character -eq "'") {
            $quote = $character; $started = $true
        } elseif ([char]::IsWhiteSpace($character)) {
            if ($started) { $items.Add($token.ToString()); [void]$token.Clear(); $started = $false }
        } else { [void]$token.Append($character); $started = $true }
    }
    if ($quote -ne [char]0) { throw 'A quote was left open. Close it before running the tool.' }
    if ($started) { $items.Add($token.ToString()) }
    return ,($items.ToArray())
}

function ConvertTo-ToolkitNativeArgument {
    param([AllowEmptyString()][string]$Value)
    # Windows CRT argument quoting, including embedded quotes and trailing backslashes.
    $escaped = [regex]::Replace($Value, '(\\*)"', '$1$1\"')
    $escaped = [regex]::Replace($escaped, '(\\+)\z', '$1$1')
    return '"' + $escaped + '"'
}

function Get-ToolkitNpxRuntime {
    $npm = Get-Command npm.cmd -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $npm) { throw 'npm.cmd was not found on PATH.' }
    $directory = Split-Path -Parent $npm.Source
    $cli = Join-Path $directory 'node_modules\npm\bin\npm-cli.js'
    $node = Join-Path $directory 'node.exe'
    if (-not (Test-Path -LiteralPath $node -PathType Leaf)) {
        $nodeCommand = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        if (-not $nodeCommand) { throw 'node.exe was not found on PATH.' }
        $node = $nodeCommand.Source
    }
    if (-not (Test-Path -LiteralPath $cli -PathType Leaf)) { throw 'The npm CLI could not be located beside npm.cmd. This npm installation layout is not supported by the runner.' }
    return @{ Node = $node; Cli = $cli }
}

function Invoke-ToolkitNpxProcess {
    param($Plan)
    # Direct node invocation avoids feeding user arguments through cmd.exe or PowerShell evaluation.
    $start = New-Object Diagnostics.ProcessStartInfo
    $start.FileName = $Plan.Node
    $start.Arguments = $Plan.CommandLine
    $start.WorkingDirectory = $Plan.Folder
    $start.UseShellExecute = $false
    $process = New-Object Diagnostics.Process
    $process.StartInfo = $start
    try {
        [void]$process.Start()
        $process.WaitForExit()
        Set-OptimizerLastResult 'Node / NPX task' $(if($process.ExitCode -eq 0){'Success'}else{'Failed'}) $process.ExitCode 'Interactive output remains in the terminal scrollback.'
        return $process.ExitCode
    } finally { $process.Dispose() }
}

function Start-ToolkitNpx {
    param([string]$PackageHint='', [string]$ArgumentsHint='')
    $name = if ($PackageHint) { $PackageHint } else { (Read-OptimizerInput 'Find a tool by its exact npm package name (Enter cancels)').Trim() }
    if (-not $name) { return }
    $details = Read-ToolkitPackageDetails $name
    if (-not $details) { return }
    $bins = if ($details.bin -is [string]) { @($name -replace '^@[^/]+/','') } else { @($details.bin.PSObject.Properties | Where-Object { $_.MemberType -eq 'NoteProperty' } | ForEach-Object { $_.Name }) }
    if (-not $bins.Count) { Write-Output 'This package does not publish a runnable tool.'; return }
    $bin = Select-ToolkitItem $bins
    if (-not $bin) { return }
    if ($bin -notmatch '^[a-zA-Z0-9_][a-zA-Z0-9_.-]*\z') { Write-Output 'Unsupported tool command name. Nothing was run.'; return }
    Write-Host 'Enter tool arguments, for example: --help or --output "my folder". Quotes group text; backslashes stay literal. Enter leaves arguments empty.'
    try {
        if ($ArgumentsHint) { Write-Host "Suggested arguments: $ArgumentsHint (Enter accepts; you still confirm before execution)" }
        $argumentText=Read-OptimizerInput 'Arguments'
        if (-not $argumentText -and $ArgumentsHint) { $argumentText=$ArgumentsHint }
        $toolArguments = ConvertFrom-ToolkitArguments $argumentText
        $runtime = Get-ToolkitNpxRuntime
        $arguments = @('exec','--yes','--global=false','--workspaces=false',"--package=$name@$($details.version)",'--',$bin) + $toolArguments
        $commandLine = (@($runtime.Cli) + $arguments | ForEach-Object { ConvertTo-ToolkitNativeArgument $_ }) -join ' '
        $plan = @{ Node=$runtime.Node; CommandLine=$commandLine; Folder=$script:ToolkitPath }
    } catch { Write-Output "Could not prepare the NPX command: $($_.Exception.Message) Nothing was run."; return }
    $preview=@(
        'NPX command (npm exec): npm ' + (($arguments | ForEach-Object { ConvertTo-ToolkitNativeArgument $_ }) -join ' ')
        'Exact process command: ' + (ConvertTo-ToolkitNativeArgument $plan.Node) + ' ' + $plan.CommandLine
        'WARNING: This may download the package and its dependencies into the npm cache and run third-party code. The tool can read or change files in your account. Only approve code you intend to run.'
    )
    if (-not (Confirm-OptimizerChange 'NPX tool' ($preview -join "`n"))) {
        Write-Output 'Cancelled. No tool was run.'
        return
    }
    Show-OptimizerHeader 'NPX tool' -Section OUTPUT -HideProject | ForEach-Object { Write-Host $_ }
    try {
        $code = Invoke-ToolkitNpxProcess $plan
        if ($code -eq 0) { Write-Output 'Tool finished successfully.' }
        else { Write-Output "Tool exited with code $code. Review its output above. Partial changes are possible." }
    } catch {
        Set-OptimizerLastResult 'NPX tool' 'Error' -Output $_.Exception.Message
        Write-Output "The tool could not finish: $($script:OptimizerLastResult.Output)"
    }
}

function Show-ToolkitCategory {
    param([string]$Title, [object[]]$Items)
    while ($true) {
        Show-OptimizerHeader $Title
        for ($i=0; $i -lt $Items.Count; $i++) {
            $style=if ($Items[$i].Label -match 'confirmation|preview|installer') { 'Warning' } else { 'Normal' }
            Write-OptimizerText ("  {0}. {1}" -f ($i+1),$Items[$i].Label) $style
        }
        Write-OptimizerText '  B. Back    D. Dashboard    T. Saved tasks    L. Last result' Title
        $choice = Read-OptimizerInput 'Choose a tool or shortcut'
        if ($choice -in @('0','B')) { return }
        if ($choice -eq 'D') { Show-OptimizerDashboard; continue }
        if ($choice -eq 'T') { Show-OptimizerSavedTasks; continue }
        if ($choice -eq 'L') { Show-OptimizerLastResult -Wait; continue }
        $number = 0
        if (-not [int]::TryParse($choice,[ref]$number) -or $number -lt 1 -or $number -gt $Items.Count) {
            Write-OptimizerText "Please enter 0 to $($Items.Count)." Warning; continue
        }
        $item=$Items[$number-1]
        Show-OptimizerHeader $item.Label -Section TOOL -HideProject
        Invoke-OptimizerMenuAction $item.Action $item.Label
    }
}

function Show-ToolkitBeginnerGuide {
    Write-Output @'
START HERE - npm in plain English
Node.js runs JavaScript outside a browser. npm manages reusable packages and runs project commands.
NPX runs a package's tool, downloading it to a cache if necessary. A download still runs code.
These tools are useful for websites, JavaScript apps and development utilities, not general Windows repairs.
Python is another programming language, useful for scripts, automation and data work.
Use Python management for its interpreters and pip packages. Python and npm packages are different ecosystems.
A Python .venv isolates project packages; it takes priority over the selected base interpreter.
Choosing an installed base Python does not change Windows PATH or switch an existing .venv.

package.json: the project's package list and named commands (scripts).
package-lock.json: records resolved dependency versions for repeatable installation.
node_modules: the installed packages. Its presence alone does not prove the installation is complete.

Suggested first steps:
1. Open My projects > Choose project folder, or select a recent project.
2. Read Start Here > What can I do with this folder? Nothing is installed or executed by this overview.
3. If it is an existing project, read its README and inspect its scripts under Run this project.
4. Run only a script you understand; the toolkit shows the command and asks for YES first.
5. Use Diagnose a problem for missing dependencies or failures; do not update everything as a first repair.

Common script names: dev often starts a development server; start often launches an app;
test often runs tests; build often creates output files. These names are conventions, not promises.
The command in this project's package.json determines what actually runs, including pre/post hooks.
A server may keep running until you stop it with Ctrl+C. The toolkit will not stop other tasks for you.

Installing a package adds a dependency; updating changes installed versions within the allowed range.
Those actions may change files and run lifecycle scripts. Read the preview before typing YES.
If you just want to try a standalone utility, use Tools and NPX; a project manifest is not required.
No project? You can still inspect your environment or try an NPX tool. This toolkit does not create an app automatically.
'@
}

function Show-ToolkitFolderOverview {
    Write-Output "`nWhat can I do with this folder?`nFolder: $script:ToolkitPath"
    if (-not (Test-Path -LiteralPath $script:ToolkitPath -PathType Container)) {
        Write-Output 'This folder is unavailable. Choose another under My projects.'; return
    }
    if ((Test-Path -LiteralPath (Join-Path $script:ToolkitPath 'pyproject.toml')) -or (Test-Path -LiteralPath (Join-Path $script:ToolkitPath 'requirements.txt')) -or (Get-ChildItem -LiteralPath $script:ToolkitPath -Filter '*.py' -File | Select-Object -First 1)) {
        Write-Output 'Python files or configuration are present. Use main menu 11 for Python setup, .venv packages and script running. An npm manifest is not required for Python.'
    }
    if (-not (Test-Path -LiteralPath (Join-Path $script:ToolkitPath 'package.json') -PathType Leaf)) {
        Write-Output 'No package.json here, so this is not identified as an npm project. No app type was assumed.'
        Write-Output 'You can check Node/npm under Diagnose a problem, or run a standalone utility under Tools and NPX.'
        Write-Output 'To work on an existing npm project, choose the folder containing its package.json. Nothing needs installing just to browse a folder.'
        return
    }
    $project = Read-ToolkitProject
    if ($project -is [string]) { Write-Output $project; Write-Output 'The overview cannot recommend project actions until that manifest is readable.'; return }
    Write-Output "Found an npm project: $(if ($project.name) { $project.name } else { '(unnamed)' })."
    if ($project.packageManager) { Write-Output "Declared package manager: $($project.packageManager). Follow the project's instructions; it may use a manager other than npm." }
    if (Test-Path -LiteralPath (Join-Path $script:ToolkitPath 'README.md') -PathType Leaf) { Write-Output 'README.md is present: check it for the intended setup and run commands.' }
    if ($project.engines) { Write-Output "Requested runtimes: $($project.engines | ConvertTo-Json -Compress). Use Diagnose a problem > Versions to compare; compatibility is not checked here." }
    $count = 0
    foreach ($kind in @('dependencies','devDependencies','optionalDependencies','peerDependencies')) {
        $count += @($project.$kind.PSObject.Properties | Where-Object { $_.MemberType -eq 'NoteProperty' }).Count
    }
    Write-Output "Declared dependency entries: $count (categories may overlap)."
    if ($count -gt 0 -and -not (Test-Path -LiteralPath (Join-Path $script:ToolkitPath 'node_modules') -PathType Container)) {
        Write-Output 'No local node_modules folder: dependencies may not be installed here. Workspaces or linked setups may use another location. Use Project health for a closer check.'
    } else { Write-Output 'Dependency installation is not verified by this overview. Use Diagnose a problem > Project health.' }
    $lock = (Test-Path -LiteralPath (Join-Path $script:ToolkitPath 'package-lock.json') -PathType Leaf) -or (Test-Path -LiteralPath (Join-Path $script:ToolkitPath 'npm-shrinkwrap.json') -PathType Leaf)
    if ($lock) { Write-Output 'An npm lockfile is present; the vulnerability check is available under Diagnose a problem.' }
    else { Write-Output 'No npm lockfile: the vulnerability check will be unavailable. No lockfile was created.' }
    $scripts = @($project.scripts.PSObject.Properties | Where-Object { $_.MemberType -eq 'NoteProperty' })
    if ($scripts.Count) {
        Write-Output 'Available scripts (read only; names do not guarantee behavior):'
        foreach ($script in $scripts) { Write-Output ("  {0}: {1}" -f $script.Name,$script.Value) }
        Write-Output 'Next: Run this project > Run a listed script to review one and approve it.'
    } else { Write-Output 'No scripts are declared. There is no named project command to launch from this manifest.' }
    if ($project.workspaces) { Write-Output 'Workspaces are declared. Select a child project folder for its own scripts; health checks may include workspace links.' }
    Write-Output 'This overview read local files only. It did not contact a registry, install packages, or run project code.'
}

function Show-ToolkitNpxGuide {
    Write-Output @'
NPX PRACTICE
Open Tools and NPX > Run an NPX tool with arguments.
For the cowsay example: package cowsay, executable cowsay, arguments "NPM Optimizer works".
This example prints a message in the terminal. npm may download/cache the package outside your project.
Other tools can change files. Review the selected folder, package version and exact command before typing YES.
Arguments are the tool's options or input: --help commonly requests help, but behavior belongs to the tool.
Use quotes for spaces, such as --output "my folder". Blank input supplies no arguments.
You can decline at confirmation; metadata may already have been fetched, but the tool will not run.
'@
}

function Show-ToolkitSettings {
    Write-Output "Current project: $script:ToolkitPath"
    Write-Output "Settings file: $(Get-ToolkitSettingsPath)"
    $saved = Read-ToolkitSavedFolder
    Write-Output "Saved project: $(if ($saved) { $saved } else { '(none available)' })"
    Write-Output "Recent projects: $(@(Read-ToolkitRecentFolders).Count) of up to 10. View or select them under My projects."
    Write-Output 'Choosing a folder saves it and moves it to the top of the list. Cancel changes nothing. An explicit -ProjectPath overrides the saved folder for that launch only.'
}

function Show-ToolkitHelp {
    Write-Output @'
1 Start Here: beginner guide, folder overview and runtime versions.
2 My projects: folder picker, up to 10 recent projects, folder overview and detailed inspection.
3 Run this project: list scripts or review and run a selected script with confirmation.
4 Packages and updates: outdated check, named package installation, selected package update.
5 Tools and NPX: run a tool with arguments or read the practice guide.
6 Diagnose a problem: runtime versions, folder overview, dependency and vulnerability checks.
7 Settings and help: view saved preferences and read help.
8 Node.js management: inspect your setup or review an exact Windows Package Manager LTS install/update.
9 Project and npm configuration: edit selected settings or restore a configuration backup.
10 Toolbox: nine drawers of searchable learning, fun, repair, Windows apps and management tools.
11 Python: select installed interpreters, create a project .venv, manage its pip packages and run scripts.
0 goes back in categories or exits from the main menu.
D shows the project dashboard, T opens saved tasks, L shows the last result. B goes back from categories; Q exits the main menu.
Saved tasks keep a project and arguments locally; replay always previews current code/command and asks for YES.
Last-result summaries stay in memory for this session. Interactive tool output remains in terminal scrollback.
Only exact uppercase YES approves an action; any other answer cancels. Cancellation does not undo read-only registry lookups.
Read-only checks do not change project files; npm can cache metadata outside the project. Actions marked changes files or runs code require confirmation.
The selected folder is shown above every command. Dependency health uses npm workspace context; other checks/actions exclude workspace children. No global installs, automatic retries, or automatic fixes.
Script/tool output is displayed as it arrives by line. Unknown warnings remain visible; explanations cover common npm errors.
Cyan headings separate sections; yellow marks changes and warnings; green means success; red indicates errors.
Labels carry the same meaning without colour. Set NO_COLOR=1 for plain text. No terminal background is changed.
Optimizer manages configuration; it does not promise faster performance. Node changes can affect multiple projects.
Configuration backups cover edited files only, not installs, updates or script side effects.
'@
}
