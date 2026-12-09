# ---------------------------------------------------------------------------
# Loadout runtime (static part, identical for every loadout)
# ---------------------------------------------------------------------------

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { Write-Verbose 'console encoding unchanged' }

# Captured so the script can restart itself as administrator even when it was
# started from a pasted command or a script block (LOADOUT-SELF-MARKER).
$LoadoutSelf = $MyInvocation.MyCommand.ScriptBlock

if ($env:OS -ne 'Windows_NT') {
    Write-Host $M.NOT_WINDOWS -ForegroundColor Red
    return
}

if (-not $LogPath) {
    $LogPath = Join-Path ([System.IO.Path]::GetTempPath()) ('loadout-{0}.log' -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
}

function Write-LoadoutLog {
    param([string]$Text)
    try { Add-Content -LiteralPath $LogPath -Value $Text -Encoding UTF8 } catch { Write-Verbose 'log not writable' }
}

# The elevated child runs in a hidden window and reports what it shows through
# this file; the visible window draws it (see Start-Elevated).
$script:StatusFile = if ($OnlyElevated -and $ResultFile) { $ResultFile + '.status' } else { $null }
function Write-Status {
    param([hashtable]$Data)
    if (-not $script:StatusFile) { return }
    try { [System.IO.File]::AppendAllText($script:StatusFile, (ConvertTo-Json -InputObject $Data -Compress) + "`n") } catch { Write-Verbose 'status not writable' }
}

function Write-Note {
    param([string]$Text, [string]$Color = 'Gray')
    Write-Status @{ t = 'note'; text = $Text; color = $Color }
    Write-Host $Text -ForegroundColor $Color
    Write-LoadoutLog $Text
}

# Animations only on a real console (not redirected, NO_COLOR unset).
$script:Fancy = (-not $env:NO_COLOR) -and (-not [Console]::IsOutputRedirected)
$script:Unicode = ($PSVersionTable.PSVersion.Major -ge 7) -or [bool]$env:WT_SESSION
$script:SpinFrames = if ($script:Unicode) { @('⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏') } else { @('|', '/', '-', '\') }
$script:SpinLabel = $null
$script:SpinIndex = 0
$script:SpinStep = 0
$script:SpinTotal = 0

# ANSI colours (Windows Terminal, recent consoles) for the light effects.
$script:Ansi = $script:Fancy -and $script:Unicode -and ([bool]$env:WT_SESSION -or [bool]$Host.UI.SupportsVirtualTerminal)
$script:Esc = [char]27
function Get-Grey {
    param([int]$Level)  # 0 (dark) … 25 (white)
    $v = [Math]::Max(0, [Math]::Min(255, $Level * 10 + 5))
    return ('{0}[38;2;{1};{1};{1}m' -f $script:Esc, $v)
}

$script:Logo = @(
    '██       ██████   █████  ██████   ██████  ██    ██ ████████'
    '██      ██    ██ ██   ██ ██   ██ ██    ██ ██    ██    ██   '
    '██      ██    ██ ███████ ██   ██ ██    ██ ██    ██    ██   '
    '██      ██    ██ ██   ██ ██   ██ ██    ██ ██    ██    ██   '
    '███████  ██████  ██   ██ ██████   ██████   ██████     ██   '
)

# Draws the logo with a band of light running across it, then fades it to white.
function Write-Banner {
<<<<<<< HEAD
=======
    $lines = @(
        '┬  ┌─┐┌─┐┌┬┐┌─┐┬ ┬┌┬┐'
        '│  │ │├─┤ │││ ││ │ │ '
        '┴─┘└─┘┴ ┴─┴┘└─┘└─┘ ┴ '
    )
    $colors = @('White', 'Gray', 'DarkGray')
>>>>>>> origin/main
    Write-Host ''
    $width = 80
    try { $width = $Host.UI.RawUI.WindowSize.Width } catch { $width = 80 }
    if ($width -lt 20) { $width = 80 }
<<<<<<< HEAD
    $w = $script:Logo[0].Length
    $h = $script:Logo.Count
    if (-not $script:Ansi -or $width -lt ($w + 4)) {
        Write-Host '  Loadout' -ForegroundColor White
        return
=======
    if ($script:Fancy -and $script:Unicode -and $width -ge 30) {
        for ($i = 0; $i -lt $lines.Count; $i++) {
            Write-Host ('  ' + $lines[$i]) -ForegroundColor $colors[$i]
            Start-Sleep -Milliseconds 30
        }
    } else {
        Write-Host '  Loadout' -ForegroundColor White
>>>>>>> origin/main
    }
    $e = $script:Esc
    $band = 10
    [Console]::Write("$e[?25l")
    for ($f = 0; $f -le $w + $band; $f += 2) {
        $sb = New-Object System.Text.StringBuilder
        foreach ($row in $script:Logo) {
            [void]$sb.Append('  ')
            for ($x = 0; $x -lt $w; $x++) {
                if ($x -gt $f) { [void]$sb.Append(' '); continue }
                $d = $f - $x
                $k = if ($d -ge $band) { 12 } else { 25 - [int]($d * 13 / $band) }
                [void]$sb.Append((Get-Grey $k)).Append($row[$x])
            }
            [void]$sb.Append("$e[0m$e[K`n")
        }
        [void]$sb.Append("$e[$($h)A")
        [Console]::Write($sb.ToString())
        Start-Sleep -Milliseconds 10
    }
    foreach ($k in 15, 18, 21, 23, 25) {
        $sb = New-Object System.Text.StringBuilder
        foreach ($row in $script:Logo) { [void]$sb.Append('  ').Append("$e[1m").Append((Get-Grey $k)).Append($row).Append("$e[0m`n") }
        if ($k -ne 25) { [void]$sb.Append("$e[$($h)A") }
        [Console]::Write($sb.ToString())
        Start-Sleep -Milliseconds 30
    }
    [Console]::Write("$e[?25h")
}

# Bar of the overall progress; the running package's part shimmers.
function Get-ProgressBar {
    param([int]$Done, [int]$Total, [int]$Frame = -1)
    $width = 20
    $all = [Math]::Max($Total, 1)
    $filled = [int][Math]::Floor($Done * $width / $all)
    $cur = [Math]::Max($filled + 1, [int][Math]::Floor(($Done + 1) * $width / $all))
    $sb = New-Object System.Text.StringBuilder
    for ($i = 0; $i -lt $width; $i++) {
        if ($Frame -ge 0 -and $i -lt $cur) {
            $dist = [Math]::Abs($i - ($Frame % ($width + 10)) + 5)
            $k = if ($dist -le 3) { 25 - $dist * 2 } elseif ($i -lt $filled) { 19 } else { 10 }
        } elseif ($i -lt $filled) { $k = 22 } else { $k = 5 }
        [void]$sb.Append((Get-Grey $k)).Append([char]0x2501)
    }
    return $sb.Append("$($script:Esc)[0m").ToString()
}

# Prints $Prefix and types $Text with a bright cursor of light.
function Write-Glow {
    param([string]$Prefix, [string]$Text, [string]$PrefixColor = 'Gray')
    if (-not $script:Ansi) {
        Write-Host $Prefix -ForegroundColor $PrefixColor -NoNewline
        Write-Host $Text
        return
    }
    $e = $script:Esc
    $code = @{ Green = '32'; Red = '31'; Gray = '37'; DarkGray = '90'; White = '97' }[$PrefixColor]
    $head = "$e[$($code)m$Prefix$e[0m"
    for ($i = 1; $i -le $Text.Length; $i++) {
        [Console]::Write("`r$head$e[1m$($Text.Substring(0, $i - 1))$(Get-Grey 25)$($Text[$i - 1])$e[0m")
        Start-Sleep -Milliseconds 12
    }
    [Console]::Write("`r$head$e[1m$Text$e[0m$e[K`n")
}

function Write-Spinner {
    if (-not $script:Fancy -or -not $script:SpinLabel) { return }
    $frame = $script:SpinFrames[$script:SpinIndex % $script:SpinFrames.Count]
    $elapsed = [int]((Get-Date) - $script:SpinStart).TotalSeconds
    $width = 80
    try { $width = $Host.UI.RawUI.WindowSize.Width } catch { $width = 80 }
    if ($width -lt 20) { $width = 80 }
<<<<<<< HEAD
    if ($script:Ansi -and $script:SpinTotal -gt 0) {
        $e = $script:Esc
        $text = '{0} {1}' -f $script:SpinLabel, ('({0}s)' -f $elapsed)
        if ($text.Length -gt $width - 28) { $text = $text.Substring(0, [Math]::Max(0, $width - 28)) }
        $bar = Get-ProgressBar ($script:SpinStep - 1) $script:SpinTotal $script:SpinIndex
        [Console]::Write("`r  $e[97m$frame$e[0m $bar $text$e[K")
    } else {
        $text = '  {0} {1} ({2}s)' -f $frame, $script:SpinLabel, $elapsed
        if ($text.Length -ge $width) { $text = $text.Substring(0, $width - 1) }
        Write-Host ("`r" + $text.PadRight($width - 1)) -NoNewline -ForegroundColor DarkGray
    }
    $script:SpinIndex++
=======
    if ($text.Length -ge $width) { $text = $text.Substring(0, $width - 1) }
    Write-Host ("`r" + $text.PadRight($width - 1)) -NoNewline -ForegroundColor DarkGray
>>>>>>> origin/main
}

function Clear-Spinner {
    if (-not $script:Fancy -or -not $script:SpinLabel) { return }
    $width = 80
    try { $width = $Host.UI.RawUI.WindowSize.Width } catch { $width = 80 }
    if ($width -lt 20) { $width = 80 }
    Write-Host ("`r" + (' ' * ($width - 1)) + "`r") -NoNewline
    $script:SpinLabel = $null
}

function Write-PackageLine {
    param($Package, [string]$Mark, [string]$Color, [string]$Detail)
    Write-Status @{ t = 'line'; name = $Package.Name; source = $Package.Source; mark = $Mark; color = $Color; detail = $Detail }
    Write-Host ('  {0} ' -f $Mark) -ForegroundColor $Color -NoNewline
    Write-Host ('{0,-26} ' -f $Package.Name) -NoNewline
    Write-Host ('{0,-8} {1}' -f $Package.Source, $Detail) -ForegroundColor DarkGray
}

function Test-Admin {
    try {
        $identity = [System.Security.Principal.WindowsIdentity]::GetCurrent()
        $principal = New-Object System.Security.Principal.WindowsPrincipal($identity)
        return $principal.IsInRole([System.Security.Principal.WindowsBuiltInRole]::Administrator)
    } catch {
        return $false
    }
}

function Update-SessionPath {
    $machine = [System.Environment]::GetEnvironmentVariable('Path', 'Machine')
    $user = [System.Environment]::GetEnvironmentVariable('Path', 'User')
    $env:Path = (@($machine, $user, $env:Path) | Where-Object { $_ }) -join ';'
}

# Time limit per command (minutes), so a hanging installer cannot block the run.
$script:TimeoutMinutes = 30
if ($env:LOADOUT_TIMEOUT_MIN -match '^\d+$') { $script:TimeoutMinutes = [int]$env:LOADOUT_TIMEOUT_MIN }
$script:CurrentPackage = $null
$script:LastBeat = Get-Date

function ConvertTo-ArgumentString {
    param([string[]]$ArgumentList)
    return (@($ArgumentList | ForEach-Object {
                if ($_ -match '[\s"]') { '"' + ($_ -replace '"', '\"') + '"' } else { $_ }
            }) -join ' ')
}

# Runs a native command without console input, logs its output and returns the
# exit code. The spinner keeps moving and the live page gets a heartbeat while it
# runs; after the time limit the command and its child processes are stopped.
function Invoke-Logged {
    param([string]$FilePath, [string[]]$ArgumentList, [double]$Minutes = $script:TimeoutMinutes, [ref]$Output, [switch]$Quiet)
    if ($DryRun -and -not $Output) {
        Write-Host ('    {0}: {1} {2}' -f $M.WOULD_RUN, $FilePath, ($ArgumentList -join ' ')) -ForegroundColor DarkGray
        return 0
    }
    if (-not $Quiet) { Write-LoadoutLog ('+ {0} {1}' -f $FilePath, ($ArgumentList -join ' ')) }
    $command = Get-Command $FilePath -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $command) {
        Write-LoadoutLog ('not found: {0}' -f $FilePath)
        return 1
    }
    $exe = $command.Source
    $argList = @($ArgumentList)
    if ($exe -match '\.ps1$') {
        $argList = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $exe) + $argList
        $exe = (Get-Process -Id $PID).Path
    } elseif ($exe -match '\.(cmd|bat)$') {
        $argList = @('/d', '/c', $exe) + $argList
        $exe = $env:ComSpec
    }
    $tmp = [System.IO.Path]::GetTempPath()
    $tag = [guid]::NewGuid().ToString('N')
    $outFile = Join-Path $tmp ('loadout-{0}.out' -f $tag)
    $errFile = Join-Path $tmp ('loadout-{0}.err' -f $tag)
    $inFile = Join-Path $tmp ('loadout-{0}.in' -f $tag)
    [System.IO.File]::WriteAllText($inFile, '')
    $code = 1
    try {
        $process = Start-Process -FilePath $exe -ArgumentList (ConvertTo-ArgumentString $argList) -NoNewWindow -PassThru `
            -RedirectStandardOutput $outFile -RedirectStandardError $errFile -RedirectStandardInput $inFile
        $null = $process.Handle  # keeps the exit code readable
        $deadline = (Get-Date).AddMinutes($Minutes)
        $timedOut = $false
        while (-not $process.WaitForExit(120)) {
            Write-Spinner
            if ($script:CurrentPackage -and ((Get-Date) - $script:LastBeat).TotalSeconds -ge 15) {
                $script:LastBeat = Get-Date
                Send-LiveItem $script:CurrentPackage 'run'
            }
            if ($Minutes -gt 0 -and (Get-Date) -gt $deadline) {
                $timedOut = $true
                & taskkill.exe /PID $process.Id /T /F 2>&1 | Out-Null
                $null = $process.WaitForExit(5000)
                break
            }
        }
        if ($timedOut) {
            Write-LoadoutLog ('!! {0} ({1} min): {2} {3}' -f $M.TIMEOUT, $Minutes, $FilePath, ($ArgumentList -join ' '))
            $script:TimedOut = $true
            $code = 1
        } else {
            $code = $process.ExitCode
            if ($null -eq $code) { $code = 0 }
        }
    } catch {
        Write-LoadoutLog ([string]$_)
        $code = 1
    } finally {
        $text = ''
        foreach ($file in @($outFile, $errFile)) {
            if (Test-Path -LiteralPath $file) {
                $text += [string](Get-Content -LiteralPath $file -Raw -ErrorAction SilentlyContinue)
                Remove-Item -LiteralPath $file -ErrorAction SilentlyContinue
            }
        }
        if ($Output) { $Output.Value = $text }
        if (-not $Quiet -and $text) {
            try { Add-Content -LiteralPath $LogPath -Value $text -Encoding UTF8 } catch { Write-Verbose 'log not writable' }
        }
        Remove-Item -LiteralPath $inFile -ErrorAction SilentlyContinue
    }
    return [int]$code
}

# ---------------------------------------------------------------- package managers

$script:ManagerState = @{}
$script:IsAdmin = Test-Admin

function Get-ScoopRoot {
    if ($env:SCOOP) { return $env:SCOOP }
    return (Join-Path $env:USERPROFILE 'scoop')
}

function Get-ChocoRoot {
    if ($env:ChocolateyInstall) { return $env:ChocolateyInstall }
    return (Join-Path $env:ProgramData 'chocolatey')
}

function Initialize-Winget {
    if (Get-Command winget -ErrorAction SilentlyContinue) { return $true }
    Write-Note ('    ' + $M.WINGET_MISSING) 'Red'
    return $false
}

function Initialize-Choco {
    if (Get-Command choco -ErrorAction SilentlyContinue) { return $true }
    $exe = Join-Path (Get-ChocoRoot) 'bin\choco.exe'
    if (Test-Path -LiteralPath $exe) { Update-SessionPath; return $true }
    if ($Action -ne 'Install') { return $false }
    Write-Note ('==> {0} Chocolatey' -f $M.BOOTSTRAP) 'Cyan'
    if ($DryRun) { return $true }
    try {
        Set-ExecutionPolicy Bypass -Scope Process -Force
        [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072
        $installer = (New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1')
        & ([scriptblock]::Create($installer)) *>&1 | ForEach-Object { Write-LoadoutLog ([string]$_) }
        Update-SessionPath
        return [bool](Get-Command choco -ErrorAction SilentlyContinue)
    } catch {
        Write-LoadoutLog ([string]$_)
        Write-Note ('    {0} Chocolatey' -f $M.BOOTSTRAP_FAILED) 'Red'
        return $false
    }
}

function Initialize-Scoop {
    param([string[]]$Buckets)
    if (-not (Get-Command scoop -ErrorAction SilentlyContinue)) {
        if ($Action -ne 'Install') { return $false }
        Write-Note ('==> {0} Scoop' -f $M.BOOTSTRAP) 'Cyan'
        if (-not $DryRun) {
            try {
                Set-ExecutionPolicy RemoteSigned -Scope Process -Force
                $installer = Invoke-RestMethod -UseBasicParsing -Uri 'https://get.scoop.sh'
                if ($script:IsAdmin) {
                    # Scoop refuses to install as administrator unless explicitly asked to.
                    Write-Note ('    ' + $M.SCOOP_ADMIN) 'Yellow'
                    & ([scriptblock]::Create($installer)) -RunAsAdmin *>&1 | ForEach-Object { Write-LoadoutLog ([string]$_) }
                } else {
                    & ([scriptblock]::Create($installer)) *>&1 | ForEach-Object { Write-LoadoutLog ([string]$_) }
                }
                $env:Path = (Join-Path (Get-ScoopRoot) 'shims') + ';' + $env:Path
            } catch {
                Write-LoadoutLog ([string]$_)
            }
            if (-not (Get-Command scoop -ErrorAction SilentlyContinue)) {
                Write-Note ('    {0} Scoop' -f $M.BOOTSTRAP_FAILED) 'Red'
                return $false
            }
        }
    }
    if ($Action -eq 'Install') {
        $extraBuckets = @($Buckets | Where-Object { $_ -ne 'main' })
        if ($extraBuckets.Count -gt 0) {
            if (-not (Test-Path -LiteralPath (Join-Path (Get-ScoopRoot) 'apps\git\current'))) {
                $null = Invoke-Logged 'scoop' @('install', 'git')
            }
            foreach ($bucket in $extraBuckets) {
                if (-not (Test-Path -LiteralPath (Join-Path (Get-ScoopRoot) ('buckets\' + $bucket)))) {
                    $null = Invoke-Logged 'scoop' @('bucket', 'add', $bucket)
                }
            }
        }
    }
    return $true
}

function Initialize-Manager {
    param([string]$Source)
    if ($script:ManagerState.ContainsKey($Source)) { return $script:ManagerState[$Source] }
    switch ($Source) {
        'winget' { $ok = Initialize-Winget }
        'choco' { $ok = Initialize-Choco }
        'scoop' {
            $buckets = @($Packages | Where-Object { $_.Source -eq 'scoop' } | ForEach-Object { ($_.Id -split '/')[0] } | Sort-Object -Unique)
            $ok = Initialize-Scoop -Buckets $buckets
        }
        default { $ok = $false }
    }
    $script:ManagerState[$Source] = $ok
    return $ok
}

function Get-ScoopName {
    param([string]$Id)
    return ($Id -split '/')[-1]
}

function Test-PackageInstalled {
    param($Package)
    switch ($Package.Source) {
        'winget' {
            if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { return $false }
            $output = ''
            $code = Invoke-Logged 'winget' @('list', '--id', $Package.Id, '-e', '--accept-source-agreements', '--disable-interactivity') -Minutes 3 -Output ([ref]$output) -Quiet
            return ($code -eq 0 -and $output -match [regex]::Escape($Package.Id))
        }
        'choco' {
            return (Test-Path -LiteralPath (Join-Path (Get-ChocoRoot) ('lib\' + $Package.Id)))
        }
        'scoop' {
            return (Test-Path -LiteralPath (Join-Path (Get-ScoopRoot) ('apps\' + (Get-ScoopName $Package.Id) + '\current')))
        }
    }
    return $false
}

# Exit codes that mean "nothing to do" or "success, restart required".
$WingetNoop = @(-1978335189, -1978335135)
$WingetReboot = @(-1978334967, -1978334966)
$ChocoReboot = @(1641, 3010)

function Invoke-PackageAction {
    param($Package)
    $id = $Package.Id
    switch ($Package.Source) {
        'winget' {
            $common = @('--id', $id, '-e', '--accept-source-agreements', '--disable-interactivity')
            switch ($Action) {
                'Install' { $code = Invoke-Logged 'winget' (@('install') + $common + @('--source', 'winget', '--accept-package-agreements', '--silent')) }
                'Update' { $code = Invoke-Logged 'winget' (@('upgrade') + $common + @('--source', 'winget', '--accept-package-agreements', '--silent')) }
                'Uninstall' { $code = Invoke-Logged 'winget' (@('uninstall') + $common + @('--silent')) }
            }
            if ($code -eq 0) { return 'ok' }
            if ($WingetNoop -contains $code) { return 'noop' }
            if ($WingetReboot -contains $code) { return 'reboot' }
            return 'failed'
        }
        'choco' {
            $verb = @{ Install = 'install'; Update = 'upgrade'; Uninstall = 'uninstall' }[$Action]
            $code = Invoke-Logged 'choco' @($verb, $id, '-y', '--no-progress')
            if ($code -eq 0) { return 'ok' }
            if ($ChocoReboot -contains $code) { return 'reboot' }
            return 'failed'
        }
        'scoop' {
            $name = Get-ScoopName $id
            switch ($Action) {
                'Install' { $null = Invoke-Logged 'scoop' @('install', $id) }
                'Update' { $null = Invoke-Logged 'scoop' @('update', $name) }
                'Uninstall' { $null = Invoke-Logged 'scoop' @('uninstall', $name) }
            }
            if ($DryRun) { return 'ok' }
            # scoop does not report errors through exit codes: check the result instead.
            $present = Test-PackageInstalled $Package
            if (($Action -eq 'Uninstall') -ne $present) { return 'ok' }
            return 'failed'
        }
    }
    return 'failed'
}

# ---------------------------------------------------------------- main

$Results = New-Object System.Collections.Generic.List[object]

# Live progress: only for scripts fetched via a short link ($LoadoutLiveBase set),
# never in dry runs, off with -NoLive or LOADOUT_NO_LIVE=1. Sends package names
# and states to the Loadout website, nothing else. Errors are only logged.
$script:LiveUrl = $LiveUrl
$script:PackageStart = Get-Date

function Send-Live {
    param([hashtable]$Data)
    if (-not $script:LiveUrl) { return }
    try {
        $body = ConvertTo-Json -InputObject $Data -Compress
        Invoke-RestMethod -Method Post -Uri $script:LiveUrl -ContentType 'application/json' -Body $body -TimeoutSec 3 -UseBasicParsing | Out-Null
    } catch {
        Write-LoadoutLog ('live: {0}' -f $_)
    }
}

function Send-LiveItem {
    param($Package, [string]$State)
    Send-Live @{ t = 'item'; n = $Package.Name; src = $Package.Source; pkg = $Package.Id; s = $State; d = [int]((Get-Date) - $script:PackageStart).TotalSeconds }
}

function Initialize-Live {
    param([int]$Count)
    if ($DryRun -or $NoLive -or $env:LOADOUT_NO_LIVE -or -not $LoadoutLiveBase) { return }
    $sid = [guid]::NewGuid().ToString('N')
    $script:LiveUrl = '{0}/api/live/{1}' -f $LoadoutLiveBase, $sid
    $page = '{0}/live/{1}' -f $LoadoutLiveBase, $sid
    Send-Live @{ t = 'start'; id = $LoadoutId; action = $Action.ToLowerInvariant(); total = $Count }
    Write-Host ('  {0}: ' -f $M.LIVE) -ForegroundColor DarkGray -NoNewline
    Write-Host $page -ForegroundColor White
    Write-Host ''
    try { Start-Process $page } catch { Write-LoadoutLog ('live: {0}' -f $_) }
}

function Add-Result {
    param($Package, [string]$Status, [string]$Detail, [bool]$Reboot = $false)
    $liveState = @{ ok = 'ok'; dryrun = 'ok'; skipped = 'skip'; failed = 'fail' }[$Status]
    if ($liveState) { Send-LiveItem $Package $liveState }
    $Results.Add([pscustomobject]@{
        Name = $Package.Name
        Source = $Package.Source
        Id = $Package.Id
        Status = $Status
        Detail = $Detail
        Reboot = $Reboot
    })
}

function Invoke-Package {
    param($Package, [int]$Index, [int]$Total)
    $ok = if ($script:Unicode) { '✔' } else { '+' }
    $bad = if ($script:Unicode) { '✗' } else { 'x' }
    $skip = if ($script:Unicode) { '○' } else { '-' }
    if (-not $script:Fancy -or $DryRun) {
        Write-Host ('[{0}/{1}] ' -f $Index, $Total) -ForegroundColor DarkGray -NoNewline
        Write-Host ('{0} ' -f $Package.Name) -NoNewline
        Write-Host ('({0})' -f $Package.Source) -ForegroundColor DarkGray
    }
    Write-LoadoutLog ('[{0}/{1}] {2} ({3}: {4})' -f $Index, $Total, $Package.Name, $Package.Source, $Package.Id)
    if ($script:Fancy) {
        Write-Progress -Activity 'Loadout' -Status ('{0}/{1}  {2}' -f $Index, $Total, $Package.Name) -PercentComplete ([int](100 * ($Index - 1) / [Math]::Max($Total, 1)))
    }

    $installed = Test-PackageInstalled $Package
    if ($Action -eq 'Install' -and $installed) {
        Write-PackageLine $Package $skip 'DarkGray' $M.ALREADY_INSTALLED
        Add-Result $Package 'skipped' $M.ALREADY_INSTALLED
        return
    }
    if ($Action -ne 'Install' -and -not $installed) {
        Write-PackageLine $Package $skip 'DarkGray' $M.NOT_INSTALLED
        Add-Result $Package 'skipped' $M.NOT_INSTALLED
        return
    }
    if (-not (Initialize-Manager $Package.Source)) {
        Write-PackageLine $Package $bad 'Red' ('{0} {1}' -f $M.MANAGER_UNAVAILABLE, $Package.Source)
        Add-Result $Package 'failed' ('{0} {1}' -f $M.MANAGER_UNAVAILABLE, $Package.Source)
        return
    }

    $started = Get-Date
    $script:PackageStart = $started
    $script:LastBeat = $started
    $script:CurrentPackage = $Package
    $script:TimedOut = $false
    Send-LiveItem $Package 'run'
    if (-not $DryRun) {
        $script:SpinLabel = '{0}/{1}  {2}  {3}' -f $Index, $Total, $Package.Name, $Package.Source
        $script:SpinStart = $started
<<<<<<< HEAD
        $script:SpinStep = $Index
        $script:SpinTotal = $Total
=======
>>>>>>> origin/main
        Write-Status @{ t = 'run'; label = $script:SpinLabel; i = $Index; total = $Total }
        Write-Spinner
    }
    $outcome = Invoke-PackageAction $Package
    $script:CurrentPackage = $null
    Clear-Spinner
    $seconds = '{0}s' -f [int]((Get-Date) - $started).TotalSeconds
    if ($DryRun) {
        Add-Result $Package 'dryrun' $M.STATUS_DRYRUN
    } elseif ($outcome -eq 'noop') {
        Write-PackageLine $Package $skip 'DarkGray' $M.NO_UPDATE
        Add-Result $Package 'skipped' $M.NO_UPDATE
    } elseif ($outcome -eq 'ok' -or $outcome -eq 'reboot') {
        Write-PackageLine $Package $ok 'Green' $seconds
        $reboot = ($outcome -eq 'reboot') -or ($Package.Reboot -and $Action -ne 'Uninstall')
        Add-Result $Package 'ok' $M.STATUS_OK $reboot
    } elseif ($script:TimedOut) {
        Write-PackageLine $Package $bad 'Red' ('{0} ({1} min)' -f $M.TIMEOUT, $script:TimeoutMinutes)
        Add-Result $Package 'failed' $M.TIMEOUT
    } else {
        Write-PackageLine $Package $bad 'Red' ('{0} ({1})' -f $M.STATUS_FAILED, $M.SEE_LOG)
        Add-Result $Package 'failed' $M.STATUS_FAILED
    }
}

function Invoke-PackageList {
    param([object[]]$List, [int]$Offset, [int]$Total)
    $i = $Offset
    foreach ($package in $List) {
        $i++
        Invoke-Package $package $i $Total
    }
}

function Start-Elevated {
    param([object[]]$List, [int]$Offset, [int]$Total)
    $resultPath = Join-Path ([System.IO.Path]::GetTempPath()) ('loadout-result-{0}.json' -f [guid]::NewGuid())
    $argText = "-Action $Action -OnlyElevated -Offset $Offset -Total $Total -ResultFile '$($resultPath -replace "'", "''")' -LogPath '$($LogPath -replace "'", "''")' -LiveUrl '$($script:LiveUrl -replace "'", "''")'"
    $command = $null
    if ($PSCommandPath) {
        $command = "& '$($PSCommandPath -replace "'", "''")' $argText"
    } elseif ($LoadoutSelfUrl) {
        $command = "& ([scriptblock]::Create((Invoke-RestMethod -UseBasicParsing -Uri '$LoadoutSelfUrl'))) $argText"
    } elseif ($LoadoutSelf -and $LoadoutSelf.ToString().Contains('LOADOUT-SELF-MARKER')) {
        $tempScript = Join-Path ([System.IO.Path]::GetTempPath()) ('loadout-{0}.ps1' -f [guid]::NewGuid())
        [System.IO.File]::WriteAllText($tempScript, $LoadoutSelf.ToString(), (New-Object System.Text.UTF8Encoding $true))
        $command = "& '$($tempScript -replace "'", "''")' $argText"
    }
    if (-not $command) { return $false }

    $exe = (Get-Process -Id $PID).Path
    if (-not $exe) { $exe = 'powershell.exe' }
    $encoded = [Convert]::ToBase64String([System.Text.Encoding]::Unicode.GetBytes($command))
    $statusPath = $resultPath + '.status'
    try {
        $process = Start-Process -FilePath $exe -Verb RunAs -WindowStyle Hidden -PassThru -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-EncodedCommand', $encoded)
    } catch {
        Write-LoadoutLog ([string]$_)
        return $false
    }
    # Show here what the hidden window does: spinner, package lines, notes.
    $position = 0
    $pending = ''
    $done = $false
    while (-not $done) {
        $done = $process.WaitForExit(120)
        if (Test-Path -LiteralPath $statusPath) {
            try {
                $stream = [System.IO.File]::Open($statusPath, 'Open', 'Read', 'ReadWrite')
                try {
                    $null = $stream.Seek($position, 'Begin')
                    $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::UTF8)
                    $chunk = $reader.ReadToEnd()
                    $position = $stream.Position
                } finally { $stream.Dispose() }
                $pending += $chunk
                $lines = $pending -split "`n"
                $pending = $lines[-1]
                foreach ($line in $lines[0..($lines.Count - 2)]) {
                    if (-not $line.Trim()) { continue }
                    try {
                        $status = $line | ConvertFrom-Json
                        Clear-Spinner
                        switch ($status.t) {
                            'run' {
                                $script:SpinLabel = $status.label
                                $script:SpinStart = Get-Date
<<<<<<< HEAD
                                $script:SpinStep = [int]$status.i
                                $script:SpinTotal = [int]$status.total
=======
>>>>>>> origin/main
                                if ($script:Fancy) {
                                    Write-Progress -Activity 'Loadout' -Status $status.label -PercentComplete ([int](100 * ($status.i - 1) / [Math]::Max($status.total, 1)))
                                }
                            }
                            'line' { Write-PackageLine ([pscustomobject]@{ Name = $status.name; Source = $status.source }) $status.mark $status.color $status.detail }
                            'note' { Write-Host $status.text -ForegroundColor $status.color }
                        }
                    } catch {
                        Write-LoadoutLog ('status: {0}' -f $_)
                    }
                }
            } catch {
                Write-Verbose 'status not readable yet'
            }
        }
        Write-Spinner
    }
    Clear-Spinner
    try { Write-LoadoutLog ('elevated process exit code: {0}' -f $process.ExitCode) } catch { Write-Verbose 'no exit code' }
    Remove-Item -LiteralPath $statusPath -ErrorAction SilentlyContinue
    if (-not (Test-Path -LiteralPath $resultPath)) { return $false }
    foreach ($entry in @(Get-Content -LiteralPath $resultPath -Raw -Encoding UTF8 | ConvertFrom-Json)) {
        $Results.Add($entry)
    }
    Remove-Item -LiteralPath $resultPath -ErrorAction SilentlyContinue
    return $true
}

function Write-Summary {
    if ($script:Fancy) { Write-Progress -Activity 'Loadout' -Completed }
    $ok = @($Results | Where-Object { $_.Status -eq 'ok' -or $_.Status -eq 'dryrun' }).Count
    $skipped = @($Results | Where-Object { $_.Status -eq 'skipped' }).Count
    $failed = @($Results | Where-Object { $_.Status -eq 'failed' }).Count
    $color = if ($failed -gt 0) { 'Red' } else { 'Green' }
    $u = $script:Unicode
    $top = if ($u) { '╭─' } else { '+-' }
    $mid = if ($u) { '│ ' } else { '| ' }
    $bot = if ($u) { '╰─' } else { '+-' }
    $mark = if ($failed -gt 0) { if ($u) { '✗' } else { 'x' } } else { if ($u) { '✔' } else { '+' } }
    $elapsed = [int]((Get-Date) - $script:StartTime).TotalSeconds
    $pause = if ($script:Ansi) { 60 } else { 0 }
    Write-Host ''
    if ($script:Ansi) {
        Write-Host ('  {0} ' -f (Get-ProgressBar $total $total)) -NoNewline
        Write-Host ('{0}s' -f $elapsed) -ForegroundColor DarkGray
        Write-Host ''
        Start-Sleep -Milliseconds $pause
    }
    Write-Glow ('  ' + $top + ' ') ('{0} {1}' -f $mark, $M.SUMMARY) $color
    Start-Sleep -Milliseconds $pause
    Write-Host ('  ' + $mid + ' ') -ForegroundColor $color -NoNewline
    Write-Host ('{0} {1}   ' -f $ok, $M.COUNT_OK) -ForegroundColor Green -NoNewline
    Write-Host ('{0} {1}   ' -f $skipped, $M.COUNT_SKIPPED) -ForegroundColor DarkGray -NoNewline
    Write-Host ('{0} {1}' -f $failed, $M.COUNT_FAILED) -ForegroundColor $(if ($failed -gt 0) { 'Red' } else { 'DarkGray' })
    Start-Sleep -Milliseconds $pause
    Write-Host ('  ' + $bot + ' ') -ForegroundColor $color -NoNewline
    Write-Host ('{0}s · {1}: {2}' -f $elapsed, $M.LOG_FILE, $LogPath) -ForegroundColor DarkGray
    if (@($Results | Where-Object { $_.Reboot }).Count -gt 0) {
        Write-Host ''
        Write-Host ('  ' + $M.REBOOT) -ForegroundColor Yellow
    }
    Write-Host ''
    return $failed
}

$total = if ($Total -gt 0) { $Total } else { @($Packages).Count }
$scoopPackages = @($Packages | Where-Object { $_.Source -eq 'scoop' })
$adminPackages = @($Packages | Where-Object { $_.Source -ne 'scoop' })

if ($OnlyElevated) {
    # Child process started by Start-Elevated: handle winget/Chocolatey only and report back.
    Invoke-PackageList $adminPackages $Offset $total
    if ($ResultFile) {
        $json = ConvertTo-Json -InputObject @($Results.ToArray()) -Depth 3
        [System.IO.File]::WriteAllText($ResultFile, $json, (New-Object System.Text.UTF8Encoding $false))
    }
    return
}

$modeLabel = @{ Install = $M.MODE_INSTALL; Update = $M.MODE_UPDATE; Uninstall = $M.MODE_UNINSTALL }[$Action]
$script:StartTime = Get-Date
Write-Banner
Write-Host ''
Write-Host ('  v{0} · ' -f $LoadoutVersion) -ForegroundColor DarkGray -NoNewline
Write-Host ('Windows · {0} · ' -f $modeLabel) -NoNewline
Write-Host ('{0} {1}' -f $total, $M.PACKAGES) -ForegroundColor White
if ($DryRun) { Write-Host ('  ' + $M.DRY_RUN_NOTE) -ForegroundColor Yellow }
Write-Host ('  {0}: {1}' -f $M.LOG_FILE, $LogPath) -ForegroundColor DarkGray
Write-Host ''
Initialize-Live $total

# Scoop first and without elevation (Scoop is meant to run as a normal user).
Invoke-PackageList $scoopPackages 0 $total

if ($adminPackages.Count -gt 0) {
    if ($script:IsAdmin -or $DryRun) {
        Invoke-PackageList $adminPackages $scoopPackages.Count $total
    } else {
        Write-Note $M.NEED_ADMIN 'Yellow'
        if (-not (Start-Elevated $adminPackages $scoopPackages.Count $total)) {
            Write-Note $M.ELEVATION_FAILED 'Red'
            foreach ($package in $adminPackages) { Add-Result $package 'failed' $M.ELEVATION_FAILED }
        }
    }
}

$failedCount = Write-Summary
if ($script:LiveUrl) {
    Send-Live @{
        t = 'done'
        ok = @($Results | Where-Object { $_.Status -eq 'ok' }).Count
        skip = @($Results | Where-Object { $_.Status -eq 'skipped' }).Count
        fail = $failedCount
        secs = [int]((Get-Date) - $script:StartTime).TotalSeconds
        reboot = [int](@($Results | Where-Object { $_.Reboot }).Count -gt 0)
    }
}
$global:LASTEXITCODE = if ($failedCount -gt 0) { 1 } else { 0 }
# Only end the process when running as a script file; 'exit' would close the
# user's console when started via "irm … | iex".
if ($PSCommandPath) { exit $global:LASTEXITCODE }
