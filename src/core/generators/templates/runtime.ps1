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

function Write-Note {
    param([string]$Text, [string]$Color = 'Gray')
    Write-Host $Text -ForegroundColor $Color
    Write-LoadoutLog $Text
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

# Runs a native command, logs its output and returns the exit code.
function Invoke-Logged {
    param([string]$FilePath, [string[]]$ArgumentList)
    if ($DryRun) {
        Write-Host ('    {0}: {1} {2}' -f $M.WOULD_RUN, $FilePath, ($ArgumentList -join ' ')) -ForegroundColor DarkGray
        return 0
    }
    Write-LoadoutLog ('+ {0} {1}' -f $FilePath, ($ArgumentList -join ' '))
    $ErrorActionPreference = 'Continue'
    try {
        & $FilePath @ArgumentList 2>&1 | ForEach-Object { Write-LoadoutLog ([string]$_) }
        $code = $LASTEXITCODE
    } catch {
        Write-LoadoutLog ([string]$_)
        $code = 1
    }
    if ($null -eq $code) { $code = 0 }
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
            $ErrorActionPreference = 'Continue'
            $output = & winget list --id $Package.Id -e --accept-source-agreements 2>&1 | Out-String
            return ($LASTEXITCODE -eq 0 -and $output -match [regex]::Escape($Package.Id))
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

function Add-Result {
    param($Package, [string]$Status, [string]$Detail, [bool]$Reboot = $false)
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
    Write-Host ('[{0}/{1}] ' -f $Index, $Total) -ForegroundColor Cyan -NoNewline
    Write-Host ('{0} ({1}) …' -f $Package.Name, $Package.Source)
    Write-LoadoutLog ('[{0}/{1}] {2} ({3}: {4})' -f $Index, $Total, $Package.Name, $Package.Source, $Package.Id)

    $installed = Test-PackageInstalled $Package
    if ($Action -eq 'Install' -and $installed) {
        Write-Host ('    ' + $M.ALREADY_INSTALLED) -ForegroundColor DarkGray
        Add-Result $Package 'skipped' $M.ALREADY_INSTALLED
        return
    }
    if ($Action -ne 'Install' -and -not $installed) {
        Write-Host ('    ' + $M.NOT_INSTALLED) -ForegroundColor DarkGray
        Add-Result $Package 'skipped' $M.NOT_INSTALLED
        return
    }
    if (-not (Initialize-Manager $Package.Source)) {
        Write-Host ('    {0} {1}' -f $M.MANAGER_UNAVAILABLE, $Package.Source) -ForegroundColor Red
        Add-Result $Package 'failed' ('{0} {1}' -f $M.MANAGER_UNAVAILABLE, $Package.Source)
        return
    }

    $outcome = Invoke-PackageAction $Package
    if ($DryRun) {
        Add-Result $Package 'dryrun' $M.STATUS_DRYRUN
    } elseif ($outcome -eq 'noop') {
        Write-Host ('    ' + $M.NO_UPDATE) -ForegroundColor DarkGray
        Add-Result $Package 'skipped' $M.NO_UPDATE
    } elseif ($outcome -eq 'ok' -or $outcome -eq 'reboot') {
        Write-Host ('    ✓ ' + $M.STATUS_OK) -ForegroundColor Green
        $reboot = ($outcome -eq 'reboot') -or ($Package.Reboot -and $Action -ne 'Uninstall')
        Add-Result $Package 'ok' $M.STATUS_OK $reboot
    } else {
        Write-Host ('    ✗ {0} ({1})' -f $M.STATUS_FAILED, $M.SEE_LOG) -ForegroundColor Red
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
    $argText = "-Action $Action -OnlyElevated -Offset $Offset -Total $Total -ResultFile '$($resultPath -replace "'", "''")' -LogPath '$($LogPath -replace "'", "''")'"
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
    try {
        $process = Start-Process -FilePath $exe -Verb RunAs -Wait -PassThru -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', $encoded)
        Write-LoadoutLog ('elevated process exit code: {0}' -f $process.ExitCode)
    } catch {
        Write-LoadoutLog ([string]$_)
        return $false
    }
    if (-not (Test-Path -LiteralPath $resultPath)) { return $false }
    foreach ($entry in @(Get-Content -LiteralPath $resultPath -Raw -Encoding UTF8 | ConvertFrom-Json)) {
        $Results.Add($entry)
    }
    Remove-Item -LiteralPath $resultPath -ErrorAction SilentlyContinue
    return $true
}

function Write-Summary {
    Write-Host ''
    Write-Host $M.SUMMARY -ForegroundColor White
    foreach ($r in $Results) {
        switch ($r.Status) {
            'ok' { $color = 'Green'; $mark = '✓' }
            'dryrun' { $color = 'Yellow'; $mark = '~' }
            'skipped' { $color = 'DarkGray'; $mark = '–' }
            default { $color = 'Red'; $mark = '✗' }
        }
        Write-Host ('  {0} {1,-28} {2,-8} {3}' -f $mark, $r.Name, $r.Source, $r.Detail) -ForegroundColor $color
    }
    $ok = @($Results | Where-Object { $_.Status -eq 'ok' -or $_.Status -eq 'dryrun' }).Count
    $skipped = @($Results | Where-Object { $_.Status -eq 'skipped' }).Count
    $failed = @($Results | Where-Object { $_.Status -eq 'failed' }).Count
    Write-Host ''
    Write-Host ('  {0}: {1}   {2}: {3}   {4}: {5}' -f $M.COUNT_OK, $ok, $M.COUNT_SKIPPED, $skipped, $M.COUNT_FAILED, $failed)
    if (@($Results | Where-Object { $_.Reboot }).Count -gt 0) {
        Write-Host ''
        Write-Host $M.REBOOT -ForegroundColor Yellow
    }
    Write-Host ''
    Write-Host ('{0}: {1}' -f $M.LOG_FILE, $LogPath) -ForegroundColor DarkGray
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
Write-Host ''
Write-Host ('Loadout {0} · Windows · {1} · {2} {3}' -f $LoadoutVersion, $modeLabel, $total, $M.PACKAGES) -ForegroundColor White
if ($DryRun) { Write-Host $M.DRY_RUN_NOTE -ForegroundColor Yellow }
Write-Host ('{0}: {1}' -f $M.LOG_FILE, $LogPath) -ForegroundColor DarkGray
Write-Host ''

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
$global:LASTEXITCODE = if ($failedCount -gt 0) { 1 } else { 0 }
# Only end the process when running as a script file; 'exit' would close the
# user's console when started via "irm … | iex".
if ($PSCommandPath) { exit $global:LASTEXITCODE }
