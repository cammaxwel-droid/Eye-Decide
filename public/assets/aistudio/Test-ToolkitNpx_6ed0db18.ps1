$ErrorActionPreference = 'Stop'
$fixture = Join-Path (Split-Path $PSScriptRoot -Parent) ('work\npx-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $fixture | Out-Null
. "$PSScriptRoot\NpmToolkit.ps1" -ProjectPath $fixture -NoMenu
$script:Passed=0
function Check($Condition,$Label) { if (-not $Condition) { throw "FAIL: $Label" }; $script:Passed++; Write-Output "PASS: $Label" }
$parsed = ConvertFrom-ToolkitArguments '--output "my folder" --label=''hello world'' "" C:\path\'
Check ($parsed.Count -eq 5 -and $parsed[1] -eq 'my folder' -and $parsed[2] -eq '--label=hello world' -and $parsed[3] -eq '' -and $parsed[4] -eq 'C:\path\') 'quoted, empty, combined and Windows path arguments parsed'
Check ((ConvertFrom-ToolkitArguments '').Count -eq 0) 'empty argument line accepted'
$rejected=$false; try { $null=ConvertFrom-ToolkitArguments '"unclosed' } catch { $rejected=$true }
Check $rejected 'unmatched quote rejected'
# Real local process round trip, using only a self-authored fixture. No npm downloads or third-party tools.
$runtime = Get-ToolkitNpxRuntime
$echoScript = Join-Path $fixture 'echo-arguments.js'
$record = Join-Path $fixture 'arguments.json'
[IO.File]::WriteAllText($echoScript, 'require("fs").writeFileSync(process.argv[2], JSON.stringify(process.argv.slice(3)));')
$expected = @('--help','two words','','C:\folder with spaces\','a"b','&','|','>','%PATH%','$(whoami)','semi;colon')
$line = (@($echoScript,$record) + $expected | ForEach-Object { ConvertTo-ToolkitNativeArgument $_ }) -join ' '
$code = Invoke-ToolkitNpxProcess @{Node=$runtime.Node;CommandLine=$line;Folder=$fixture}
$actual = Get-Content -LiteralPath $record -Raw | ConvertFrom-Json
Check ($code -eq 0 -and ($actual | ConvertTo-Json -Compress) -ceq ($expected | ConvertTo-Json -Compress)) 'real Node process preserves spaces, quotes, empty values, backslashes and shell characters'
$script:Queue=[Collections.Generic.Queue[string]]::new()
function Read-Host { param($Prompt) if (-not $script:Queue.Count) { throw "Unexpected prompt: $Prompt" }; return $script:Queue.Dequeue() }
function Answers([string[]]$Values) { $script:Queue.Clear(); foreach($v in $Values) { $script:Queue.Enqueue($v) } }
function Read-ToolkitPackageDetails { param($Name) return [pscustomobject]@{name=$Name;version='1.2.3';bin=[pscustomobject]@{tool='cli.js'}} }
function Invoke-ToolkitNpxProcess { param($Plan) $script:Invocations++; $script:LastPlan=$Plan; return $script:ExitCode }
$script:ExitCode=0
$script:Invocations=0
Answers @('sample','1','--output "my folder" --help','YES')
$output=(Start-ToolkitNpx *>&1) -join "`n"
Check ($script:Invocations -eq 1 -and $script:LastPlan.CommandLine.EndsWith('"--output" "my folder" "--help"')) 'approved tool receives entered arguments after executable'
Check ($output -match 'Exact process command:' -and $output -match 'WARNING: This may download' -and $output -match [regex]::Escape($script:LastPlan.CommandLine)) 'preview includes exact execution arguments and download/code warning'
Check ($script:LastPlan.Folder -eq $fixture) 'tool runs in selected project'
foreach ($answer in @('','no','yes')) {
    $script:Invocations=0; Answers @('sample','1','--help',$answer)
    $null=Start-ToolkitNpx *>&1
    Check ($script:Invocations -eq 0) "approval '$answer' cancels execution"
}
$script:Invocations=0; Answers @('sample','1','"unclosed')
$output=(Start-ToolkitNpx *>&1) -join "`n"
Check ($script:Invocations -eq 0 -and $output -match 'quote was left open') 'malformed arguments never reach execution'
$script:ExitCode=7; Answers @('sample','1','--help','YES')
$output=(Start-ToolkitNpx *>&1) -join "`n"
Check ($output -match 'exited with code 7') 'nonzero tool exit reported'
Write-Output "$script:Passed NPX checks passed. No packages were installed or downloaded and no third-party tools were executed."
