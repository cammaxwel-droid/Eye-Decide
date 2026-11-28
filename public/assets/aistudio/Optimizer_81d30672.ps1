# NPM Optimizer: presentation and explicitly approved management operations.
function Write-OptimizerText {
    param(
        [string]$Text,
        [ValidateSet('Title','Normal','Muted','Warning','Success','Error','Menu','Review','Input','Output','Result')]
        [string]$Style='Normal'
    )
    if ($env:NO_COLOR -or [Console]::IsOutputRedirected) { Write-Output $Text; return }
    $foreground=@{
        Title='Cyan'; Normal='White'; Muted='Gray'; Warning='Yellow'; Success='Green'; Error='Red'
        Menu='White'; Review='Black'; Input='White'; Output='Black'; Result='White'
    }
    $background=@{Menu='DarkCyan'; Review='Yellow'; Input='DarkBlue'; Output='Gray'; Result='DarkMagenta'}
    $colours=@{ForegroundColor=$foreground[$Style]}
    if ($background.ContainsKey($Style)) { $colours.BackgroundColor=$background[$Style] }
    Write-Host $Text @colours
}
function Show-OptimizerHeader {
    param(
        [string]$Title,
        [ValidateSet('MENU','DASHBOARD','TOOL','REVIEW','OUTPUT','RESULT')][string]$Section='MENU',
        [switch]$HideProject
    )
    $style=if ($Section -in @('DASHBOARD','TOOL')) { 'Menu' } else { $Section }
    Write-OptimizerText ''
    Write-OptimizerText "  $Section | $Title  " $style
    if (-not $HideProject) { Write-OptimizerText "  Project  $script:ToolkitPath" }
    Write-OptimizerText '  ========================================================' Muted
}
function Read-OptimizerInput {
    param([string]$Prompt,[switch]$Confirm)
    $label=if ($Confirm) { 'CONFIRM' } else { 'INPUT' }
    Write-OptimizerText "`n  $label | $Prompt  " Input | ForEach-Object { Write-Host $_ }
    Read-Host '  Answer'
}
function Confirm-OptimizerChange {
    param([string]$Title,[string]$Details)
    Show-OptimizerHeader $Title -Section REVIEW | ForEach-Object { Write-Host $_ }
    Write-OptimizerText $Details Warning | ForEach-Object { Write-Host $_ }
    $approved=(Read-OptimizerInput 'Type YES to proceed (anything else cancels)' -Confirm) -ceq 'YES'
    if (-not $approved) { Set-OptimizerLastResult $Title 'Cancelled' }
    return $approved
}
function Get-OptimizerDataPath { Join-Path (Split-Path -Parent (Get-ToolkitSettingsPath)) 'optimizer' }
function Get-OptimizerFileHash {
    param([string]$Path)
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return '(absent)' }
    (Get-FileHash -LiteralPath $Path -Algorithm SHA256 -ErrorAction Stop).Hash
}
function Write-OptimizerFile {
    param([string]$Path,[byte[]]$Bytes,[string]$ExpectedHash,[string]$Summary)
    if ((Get-OptimizerFileHash $Path) -ne $ExpectedHash) { throw 'The file changed since preview. Nothing was written; review it again.' }
    $id=[guid]::NewGuid().ToString('N')
    $recordFolder=Join-Path (Get-OptimizerDataPath) "backups\$id"
    [IO.Directory]::CreateDirectory($recordFolder) | Out-Null
    $existed=Test-Path -LiteralPath $Path -PathType Leaf
    $backup=Join-Path $recordFolder 'original.bin'
    if ($existed) { [IO.File]::Copy($Path,$backup,$false) }
    $record=[ordered]@{id=$id;target=$Path;existed=$existed;beforeHash=$ExpectedHash;afterHash=$null;summary=$Summary;utc=[DateTime]::UtcNow.ToString('o');status='prepared'}
    $recordPath=Join-Path $recordFolder 'change.json'
    [IO.File]::WriteAllText($recordPath,($record | ConvertTo-Json),[Text.UTF8Encoding]::new($false))
    $temporary=Join-Path (Split-Path -Parent $Path) ('.npm-optimizer-'+$id+'.tmp')
    try {
        [IO.File]::WriteAllBytes($temporary,$Bytes)
        if ((Get-OptimizerFileHash $Path) -ne $ExpectedHash) { throw 'The file changed while preparing the edit. Nothing was written.' }
        if ($existed) { [IO.File]::Replace($temporary,$Path,[NullString]::Value) }
        else { [IO.File]::Move($temporary,$Path) }
        $expectedNew=[BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($Bytes)).Replace('-','')
        $record.afterHash=Get-OptimizerFileHash $Path
        if ($record.afterHash -ne $expectedNew) { throw 'Post-write verification failed. Inspect the file and retained backup.' }
        $record.status='applied'
        [IO.File]::WriteAllText($recordPath,($record | ConvertTo-Json),[Text.UTF8Encoding]::new($false))
        Write-OptimizerText 'Change applied and file contents verified.' Success
        Set-OptimizerLastResult $Summary 'Success' 0 "File contents verified. Backup: $recordPath"
        Write-Output "Backup record: $recordPath"
    } finally {
        if (Test-Path -LiteralPath $temporary -PathType Leaf) { Remove-Item -LiteralPath $temporary -ErrorAction SilentlyContinue }
    }
}

function Edit-OptimizerProject {
    $path=Join-Path $script:ToolkitPath 'package.json'
    $hash=Get-OptimizerFileHash $path
    $project=Read-ToolkitProject
    if ($project -is [string]) { Write-Output $project; return }
    $field=Select-ToolkitItem @('description','private','engines.node','scripts (add or edit)','scripts (remove)')
    if (-not $field) { return }
    $remove=$false; $container=$project; $key=$field
    switch ($field) {
        'description' { Write-Output 'Description is a short explanation of your project.' }
        'private' { Write-Output 'private=true prevents accidental npm publication. This does not control file permissions.' }
        'engines.node' {
            Write-Output 'This declares a Node version requirement; it does not install or switch Node. Supported forms: 22.0.0, >=22.0.0, ^22.0.0, ~22.0.0.'
            if ($project.engines -and $project.engines -isnot [pscustomobject]) { Write-Output 'engines must be an object; no edit made.'; return }
            if (-not $project.engines) { $project | Add-Member -NotePropertyName engines -NotePropertyValue ([pscustomobject]@{}) -Force }
            $container=$project.engines; $key='node'
        }
        { $_ -like 'scripts*' } {
            if ($project.scripts -and $project.scripts -isnot [pscustomobject]) { Write-Output 'scripts must be an object; no edit made.'; return }
            if (-not $project.scripts) { $project | Add-Member -NotePropertyName scripts -NotePropertyValue ([pscustomobject]@{}) -Force }
            $container=$project.scripts
            if ($field -eq 'scripts (remove)') {
                $names=@($container.PSObject.Properties | ForEach-Object {$_.Name})
                if (-not $names.Count) { Write-Output 'No scripts to remove.'; return }
                $key=Select-ToolkitItem $names; $remove=$true
            } else { $key=(Read-OptimizerInput 'Script name (Enter cancels)').Trim() }
            if (-not $key) { return }
            if ($key -notmatch '^[a-zA-Z0-9_][a-zA-Z0-9_:@./-]*\z') { Write-Output 'Unsupported script name. Nothing changed.'; return }
            Write-Output 'Editing a script does not run it. It will execute code when you later approve running that script.'
        }
    }
    $old=if ($null -ne $container.PSObject.Properties[$key]) { $container.$key | ConvertTo-Json -Compress -Depth 50 } else { '(not set)' }
    if (-not $remove) {
        $value=Read-OptimizerInput 'New value (Enter cancels)'
        if ([string]::IsNullOrEmpty($value)) { return }
        if ($value -match '[\x00-\x1f\x7f]') { Write-Output 'Use a single-line value without control characters.'; return }
        if ($field -eq 'private') {
            if ($value -notin @('true','false')) { Write-Output 'Enter true or false. Nothing changed.'; return }
            $value=$value -eq 'true'
        }
        if ($field -eq 'engines.node' -and $value -notmatch '^(>=|\^|~)?\d+\.\d+\.\d+\z') { Write-Output 'Use a supported version form. Nothing changed.'; return }
        $container | Add-Member -NotePropertyName $key -NotePropertyValue $value -Force
        $new=$value | ConvertTo-Json -Compress
    } else { $container.PSObject.Properties.Remove($key); $new='(removed)' }
    $json=($project | ConvertTo-Json -Depth 100)+[Environment]::NewLine
    $summary="Edit $field ($key)"
    if (-not (Confirm-OptimizerChange 'Preview project edit' "File: $path`nField: $field / $key`nBefore: $old`nAfter: $new`nJSON indentation will be normalized; other properties are retained. A byte-for-byte backup is saved before writing. No script will run.")) { Write-Output 'Cancelled. Nothing changed.'; return }
    try { Write-OptimizerFile $path ([Text.UTF8Encoding]::new($false).GetBytes($json)) $hash $summary }
    catch { Write-OptimizerText $_.Exception.Message Error }
}

function Edit-OptimizerNpmSetting {
    $scope=Select-ToolkitItem @('Project: this folder only','User: all your npm projects')
    if (-not $scope) { return }
    if ($scope.StartsWith('Project')) { $path=Join-Path $script:ToolkitPath '.npmrc' }
    else {
        $result=Invoke-ToolkitCommand 'npm.cmd' @('config','get','userconfig','--loglevel=silent')
        if ($result.Missing -or $result.Code -ne 0 -or -not [IO.Path]::IsPathRooted($result.Text.Trim())) { Write-Output 'Could not determine the active user npm configuration file. Nothing changed.'; return }
        $path=$result.Text.Trim()
    }
    $descriptions=[ordered]@{
        'save-exact'='true saves exact dependency versions; false allows the normal save prefix.'
        'fund'='false hides funding messages; true shows them.'
        'audit'='true requests vulnerability checks during installs; false disables those automatic requests.'
        'ignore-scripts'='true prevents automatic package lifecycle scripts during installs; some packages then need additional setup.'
        'loglevel'='Controls npm output: silent, error, warn, notice, http, info, verbose or silly.'
        'registry'='The HTTPS server used to look up/download packages. Changing it can affect access to your dependencies.'
        'cache'='Where npm stores downloaded cache files. Changing this does not move or delete the old cache.'
    }
    $key=Select-ToolkitItem @($descriptions.Keys)
    if (-not $key) { return }
    Write-Output $descriptions[$key]
    $hash=Get-OptimizerFileHash $path
    $text=if ($hash -ne '(absent)') { [IO.File]::ReadAllText($path) } else { '' }
    $pattern='(?im)^\s*'+[regex]::Escape($key)+'\s*=.*$'
    $settingMatches=[regex]::Matches($text,$pattern)
    $old=if ($settingMatches.Count) { 'Set in this file (value hidden to avoid exposing embedded credentials).' } else { '(not set here; npm inherits another scope or its default)' }
    if ($settingMatches.Count -and $key -notin @('registry','cache')) { $old=($settingMatches[$settingMatches.Count-1].Value -split '=',2)[1].Trim() }
    Write-Output "Scope: $scope`nFile: $path`nBefore: $old"
    $value=Read-OptimizerInput 'New value, or RESET to remove this file override (Enter cancels)'
    if ([string]::IsNullOrEmpty($value)) { return }
    $reset=$value -ceq 'RESET'
    if (-not $reset) {
        $valid=$value -notmatch '[\x00-\x1f\x7f;#]' -and $value -notmatch '\$\{'
        if ($key -in @('save-exact','fund','audit','ignore-scripts')) { $valid=$value -cin @('true','false') }
        if ($key -eq 'loglevel') { $valid=$value -cin @('silent','error','warn','notice','http','info','verbose','silly') }
        if ($key -eq 'registry') {
            $uri=$null
            $valid=$valid -and [Uri]::TryCreate($value,[UriKind]::Absolute,[ref]$uri)
            $valid=$valid -and $uri.Scheme -eq 'https' -and -not $uri.UserInfo -and -not $uri.Query -and -not $uri.Fragment
        }
        if ($key -eq 'cache') { $valid=$valid -and [IO.Path]::IsPathRooted($value) -and $value -notmatch '["<>|*?]' }
        if (-not $valid) { Write-Output 'That value is not supported for this setting. Nothing changed.'; return }
    }
    $updated=[regex]::Replace($text,$pattern,'')
    if (-not $reset) {
        if ($updated.Length -and -not $updated.EndsWith("`n")) { $updated += [Environment]::NewLine }
        $updated += "$key=$value"+[Environment]::NewLine
    }
    if ($reset -and -not $settingMatches.Count) { Write-Output 'No override exists here. Nothing changed.'; return }
    $after=if ($reset) { '(override removed; inherited/default value applies)' } else { $value }
    if (-not (Confirm-OptimizerChange 'Preview npm setting' "Scope: $scope`nFile: $path`nSetting: $key`nBefore: $old`nAfter: $after`nOther settings and comments are retained. A backup is saved. Environment variables/CLI flags can override this file.")) { Write-Output 'Cancelled. Nothing changed.'; return }
    try { Write-OptimizerFile $path ([Text.UTF8Encoding]::new($false).GetBytes($updated)) $hash "Set npm $key ($scope)" }
    catch { Write-OptimizerText $_.Exception.Message Error }
}

function Restore-OptimizerBackup {
    $root=Join-Path (Get-OptimizerDataPath) 'backups'
    if (-not (Test-Path -LiteralPath $root)) { Write-Output 'No configuration backups yet.'; return }
    $records=@(Get-ChildItem -LiteralPath $root -Filter change.json -Recurse -File | ForEach-Object {
        try { $r=Get-Content -LiteralPath $_.FullName -Raw | ConvertFrom-Json; if ($r.status -eq 'applied') { $r | Add-Member recordFolder $_.DirectoryName -PassThru } } catch { }
    } | Sort-Object utc -Descending)
    if (-not $records.Count) { Write-Output 'No completed configuration edits to restore.'; return }
    $labels=@($records | ForEach-Object { "$($_.utc) | $($_.summary) | $($_.target)" })
    $selected=Select-ToolkitItem $labels
    if (-not $selected) { return }
    $record=$records[[Array]::IndexOf($labels,$selected)]
    if ((Get-OptimizerFileHash $record.target) -ne $record.afterHash) { Write-Output 'This file has changed since that edit. Restore blocked to preserve newer work.'; return }
    if (-not $record.existed) {
        Write-Output 'This edit created a new configuration file. Use RESET in the npm settings editor to remove its setting; automatic file deletion is not provided.'; return
    }
    $backup=Join-Path $record.recordFolder 'original.bin'
    if ((Get-OptimizerFileHash $backup) -ne $record.beforeHash) { Write-Output 'Backup is missing or changed. Restore blocked.'; return }
    if (-not (Confirm-OptimizerChange 'Restore configuration backup' "File: $($record.target)`nBefore: current saved edit $($record.afterHash)`nAfter: exact original backup $($record.beforeHash)`nOnly this configuration file is restored. A backup of its current bytes is kept; packages and script side effects are not rolled back.")) { Write-Output 'Cancelled. Nothing changed.'; return }
    try { Write-OptimizerFile $record.target ([IO.File]::ReadAllBytes($backup)) $record.afterHash 'Restore configuration backup' }
    catch { Write-OptimizerText $_.Exception.Message Error }
}

function Select-OptimizerDeclaredPackage {
    $project=Read-ToolkitProject
    if ($project -is [string]) { Write-Host $project; return }
    $names=@(foreach($kind in @('dependencies','devDependencies','optionalDependencies','peerDependencies')) {
        $project.$kind.PSObject.Properties | Where-Object {$_.MemberType -eq 'NoteProperty'} | ForEach-Object {$_.Name}
    }) | Sort-Object -Unique
    if (-not $names) { Write-Host 'No declared packages.'; return }
    Select-ToolkitItem @($names)
}
function Remove-OptimizerPackage {
    $name=Select-OptimizerDeclaredPackage
    if (-not $name -or -not (Test-ToolkitPackageName $name)) { return }
    Invoke-ToolkitApproved @('uninstall','--global=false','--workspaces=false','--',$name) "Remove declared package: $name`nThis can change package.json, lockfiles and node_modules. Related installed packages may change. No full dependency rollback is provided."
}
function Set-OptimizerPackageVersion {
    $name=Select-OptimizerDeclaredPackage
    if (-not $name -or -not (Test-ToolkitPackageName $name)) { return }
    $version=(Read-OptimizerInput 'Exact version, such as 1.2.3 (Enter cancels)').Trim()
    if (-not $version) { return }
    if ($version -notmatch '^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?\z') { Write-Output 'Enter a complete numeric version, optionally with a prerelease suffix.'; return }
    $result=Invoke-ToolkitRead @('view',"$name@$version",'version')
    try { $resolved=ConvertFrom-Json $result.Text -ErrorAction Stop } catch { $resolved=$null }
    if ($result.Missing -or $result.Code -ne 0 -or $resolved -cne $version) { Show-ToolkitDiagnostics $result; Write-Output 'That exact registry version could not be verified. Nothing changed.'; return }
    Invoke-ToolkitApproved @('install','--save-exact','--global=false','--workspaces=false','--',"$name@$version") "Set $name to exact version $version.`nThis can upgrade OR downgrade the package, change the manifest/lockfile, and run lifecycle scripts. Related dependencies can change. Review compatibility before approving."
}

function Show-OptimizerNodeSetup {
    Show-ToolkitVersions
    foreach($name in @('node.exe','npm.cmd','winget.exe','nvm.exe','fnm.exe','volta.exe')) {
        $command=Get-Command $name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($command) { Write-Output "$name : $($command.Source)" }
    }
    Write-Output 'Node is shared by projects using this installation. engines.node only declares a project requirement; it does not switch versions. Node installers may also replace the bundled npm.'
    Write-Output 'LTS means long-term support. Review project requirements before updating. This version supports Windows Package Manager LTS install/update, not automatic version-manager switching.'
}
function Get-OptimizerNodeBlocker {
    if ($env:NVM_HOME -or $env:FNM_DIR -or $env:VOLTA_HOME -or (Get-Command nvm.exe,fnm.exe,volta.exe -ErrorAction SilentlyContinue)) {
        return 'A Node version manager is detected. Use that manager to change Node; the Windows installer path is blocked to avoid conflicting installations.'
    }
    if (Get-Process -Name node -ErrorAction SilentlyContinue) { return 'Node processes are running. Close the tasks you choose before installing/updating Node; Optimizer will not stop them.' }
}
function Manage-OptimizerNode {
    $winget=Get-Command winget.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $winget) { Write-Output 'Windows Package Manager (winget) is unavailable. No installer was run.'; return }
    $action=Select-ToolkitItem @('Show available Node.js LTS versions','Install Node.js LTS','Update existing Node.js LTS')
    if (-not $action) { return }
    $list=Invoke-ToolkitCommand 'winget.exe' @('show','--id','OpenJS.NodeJS.LTS','--exact','--source','winget','--versions','--disable-interactivity')
    Write-Output $list.Text
    if ($list.Missing -or $list.Code -ne 0) { Write-Output 'Version lookup failed. Check winget/source setup; no installation was attempted.'; return }
    Write-Output 'This catalogue includes historical versions; availability does not mean ongoing support. Check https://nodejs.org/en/about/previous-releases and your project requirements before choosing.'
    if ($action -like 'Show*') { return }
    $blocker=Get-OptimizerNodeBlocker
    if ($blocker) { Write-OptimizerText $blocker Warning; return }
    $version=(Read-OptimizerInput 'Enter the exact version from the list (Enter cancels)').Trim()
    if (-not $version) { return }
    if ($version -notmatch '^\d+\.\d+\.\d+\z' -or $list.Text -notmatch ('(?m)^\s*'+[regex]::Escape($version)+'\s*$')) { Write-Output 'Choose an exact version shown in the list. Nothing changed.'; return }
    $verb=if ($action -like 'Install*') { 'install' } else { 'upgrade' }
    $arguments=@($verb,'--id','OpenJS.NodeJS.LTS','--exact','--source','winget','--version',$version,'--interactive')
    $current=Invoke-ToolkitCommand 'node.exe' @('--version')
    $before=if ($current.Missing) { '(not on PATH)' } else { $current.Text.Trim() }
    if (-not (Confirm-OptimizerChange 'Preview Node.js change' "Before: $before`nRequested version: $version`nCommand: winget.exe $($arguments -join ' ')`nThis downloads/runs a Windows installer and may change Node/npm for multiple projects. Windows may ask for elevation. Review installer prompts; nothing is stopped automatically.")) { Write-Output 'Cancelled. No installer was run.'; return }
    $blocker=Get-OptimizerNodeBlocker
    if ($blocker) { Write-OptimizerText $blocker Warning; return }
    $result=Invoke-ToolkitCommand 'winget.exe' $arguments -Live
    if ($result.Code -ne 0 -or $result.Missing) { Write-Output "Installer did not report success (exit $($result.Code)). Review its output; no retry or rollback was attempted."; return }
    $after=Invoke-ToolkitCommand 'node.exe' @('--version')
    if (-not $after.Missing -and $after.Code -eq 0 -and $after.Text.Trim() -eq "v$version") { Write-OptimizerText "Verified Node.js v$version on PATH." Success }
    else { Write-OptimizerText 'Installer reported success, but this terminal has not verified the requested Node version. Reopen the terminal and check My setup.' Warning }
}
