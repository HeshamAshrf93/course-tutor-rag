# نسخة احتياطية أسبوعية من قاعدة بيانات مُعيد على الجهاز ده.
# أول مرة:  powershell -ExecutionPolicy Bypass -File backup.ps1 -Setup
# The token can only read this one database. Windows encrypts it for this user account, and it is never written in plain text.
param([switch]$Setup, [switch]$NoSchedule, [string]$Api = "https://api.supabase.com", [string]$Out = "")
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"   # the progress bar makes downloads many times slower on Windows PowerShell
$Ref = "ijtxpyvxzcyxpslflrie"
$Keep = 8
$PageSize = 300
if (-not $Out) { $Out = Join-Path $PSScriptRoot "data" }
$base = if ($env:LOCALAPPDATA) { $env:LOCALAPPDATA } else { $HOME }
$TokenFile = Join-Path (Join-Path $base "Mo3ed") "backup-token.txt"
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch { }

function Say([string]$text, [bool]$bad) {
  Write-Host $text
  try {
    Add-Type -AssemblyName System.Windows.Forms
    $icon = if ($bad) { "Error" } else { "Information" }
    [void][System.Windows.Forms.MessageBox]::Show($text, "نسخة مُعيد الاحتياطية", "OK", $icon, "Button1", "RtlReading, RightAlign")
  } catch { }
}

function Ask([string]$sql, [string]$file) {
  $body = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json @{ query = $sql } -Compress))
  for ($try = 1; ; $try++) {
    try {
      $p = @{ Uri = "$Api/v1/projects/$Ref/database/query/read-only"; Method = "Post"; Body = $body; ContentType = "application/json"
              Headers = @{ Authorization = "Bearer $script:Token" }; UseBasicParsing = $true; TimeoutSec = 120 }
      if ($file) { Invoke-WebRequest @p -OutFile $file; return }
      # Assigned first: Windows PowerShell hands a JSON list over as one object otherwise.
      $rows = (Invoke-WebRequest @p).Content | ConvertFrom-Json
      return $rows
    } catch {
      $code = 0; try { $code = [int]$_.Exception.Response.StatusCode } catch { }
      if ($code -eq 401 -or $code -eq 403) { throw "المفتاح غلط أو انتهى أو مش مسموحله يقرا قاعدة البيانات ($code)." }
      if ($try -ge 4) { throw }
      Start-Sleep -Seconds (5 * $try)
    }
  }
}

function Backup {
  $stamp = Get-Date -Format "yyyy-MM-dd_HHmm"
  $dir = Join-Path $Out "$stamp.part"      # renamed only when complete, so a half copy never looks like a good one
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $me = @(Ask "select (rolbypassrls or rolsuper) as all_rows from pg_catalog.pg_roles where rolname = current_user")
  if (-not $me[0].all_rows) { throw "المفتاح مش شايف كل الصفوف، فالنسخة هتطلع ناقصة." }

  $tables = @(Ask "select tablename as t from pg_catalog.pg_tables where schemaname = 'public' order by 1") | ForEach-Object { @{ name = "public.$($_.t)"; from = "public.""$($_.t)""" } }
  # Accounts without password hashes or one-time codes: after a restore students sign in with Google or reset the password.
  $tables += @{ name = "auth.users"; from = "(select id, aud, role, email, email_confirmed_at, created_at, updated_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data, phone, banned_until, is_sso_user, is_anonymous from auth.users) u"; order = "id" }
  $tables += @{ name = "auth.identities"; from = "(select id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at from auth.identities) u"; order = "id" }

  $manifest = [ordered]@{ at = (Get-Date).ToString("o"); tables = [ordered]@{} }
  foreach ($t in $tables) {
    $order = if ($t.order) { "x.$($t.order)" } else { "x.ctid" }
    $n = [int](@(Ask "select count(*)::int as n from $($t.from)")[0].n)
    $from = if ($t.order) { "$($t.from -replace ' u$', ' x')" } else { "$($t.from) x" }
    $page = 0
    for ($at = 0; $at -lt $n; $at += $PageSize) {
      $file = Join-Path $dir ("{0}.{1:d5}.json" -f $t.name, $page)
      Ask "select coalesce(json_agg(r.j), '[]')::text as j from (select to_jsonb(x) as j from $from order by $order limit $PageSize offset $at) r" $file
      $page++
    }
    $manifest.tables[$t.name] = $n
  }
  if ($manifest.tables["public.profiles"] -lt 1) { throw "مفيش ولا طالب في النسخة، فيها حاجة غلط." }
  [IO.File]::WriteAllText((Join-Path $dir "manifest.json"), ($manifest | ConvertTo-Json -Depth 4), (New-Object Text.UTF8Encoding $false))

  $zip = Join-Path $Out "$stamp.zip"
  Compress-Archive -Path (Join-Path $dir "*") -DestinationPath $zip
  Remove-Item -Recurse -Force $dir
  Get-ChildItem $Out -Filter "*.part" -Directory | Remove-Item -Recurse -Force
  Get-ChildItem $Out -Filter "*.zip" | Sort-Object Name -Descending | Select-Object -Skip $Keep | Remove-Item -Force
  return @{ zip = $zip; students = $manifest.tables["public.profiles"]; mb = [math]::Round((Get-Item $zip).Length / 1MB, 1) }
}

try {
  if ($Setup) {
    $script:Token = if ($env:MO3ED_TEST_TOKEN) { $env:MO3ED_TEST_TOKEN } else { (New-Object Net.NetworkCredential "", (Read-Host "Token" -AsSecureString)).Password.Trim() }
    if ($script:Token -notlike "sbp_*") { throw "ده مش مفتاح سوبابيز. المفتاح بيبدأ بـ sbp" }
  } else {
    if (-not (Test-Path $TokenFile)) { throw "شغّل الملف بـ Setup الأول." }
    $script:Token = (New-Object Net.NetworkCredential "", (Get-Content $TokenFile | ConvertTo-SecureString)).Password
  }
  New-Item -ItemType Directory -Force -Path $Out | Out-Null
  $r = Backup
  if ($Setup) {
    New-Item -ItemType Directory -Force -Path (Split-Path $TokenFile) | Out-Null
    ConvertTo-SecureString $script:Token -AsPlainText -Force | ConvertFrom-SecureString | Set-Content $TokenFile
    if (-not $NoSchedule) {
      $run = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""$PSCommandPath"""
      $when = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Friday -At "20:00"
      # If the computer is off on Friday evening, it runs the next time it is on.
      $how = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RunOnlyIfNetworkAvailable
      Register-ScheduledTask -TaskName "Mo3ed backup" -Action $run -Trigger $when -Settings $how -Force | Out-Null
    }
    Say "تمام. أول نسخة اتعملت: $($r.students) طالب، $($r.mb) ميجا.`nهتتكرر لوحدها كل جمعة الساعة 8 بالليل." $false
  } else { Write-Host "OK $($r.zip) students=$($r.students)" }
} catch {
  Say "النسخة الاحتياطية ما اتعملتش.`n$($_.Exception.Message)" $true
  exit 1
}
