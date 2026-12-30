# Builds every resume / cover letter PDF from its .md file, using Microsoft Edge.
# Edit the .md files, then run:  .\resumes\build.ps1
# resume_main.md becomes portfolio\resume.pdf (the one the website links to).
# Keep this file ASCII-only: Windows PowerShell 5.1 misreads other characters.
$ErrorActionPreference = 'Stop'
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$here = $PSScriptRoot
$site = Join-Path (Split-Path $here) 'portfolio'
$work = Join-Path $env:TEMP 'jc-resume-build'
New-Item -ItemType Directory -Force $work | Out-Null
$utf8 = New-Object Text.UTF8Encoding($false)
$dot = [string][char]0x00B7

$css = @'
@page { size: letter; margin: 0.5in 0.65in; }
* { box-sizing: border-box; }
body { font: 9pt/1.42 Helvetica, Arial, sans-serif; color: #111; margin: 0; }
h1 { font-size: 20pt; line-height: 1.2; margin: 0 0 3pt; }
.sub { font-size: 10pt; color: var(--c); }
.contact { font-size: 8.5pt; color: #333; margin-bottom: 6pt; }
h2 { font-size: 10pt; color: var(--c); text-transform: uppercase; margin: 9pt 0 4pt; padding-bottom: 2pt; border-bottom: 0.5pt solid #ccc; break-after: avoid; }
p { margin: 0 0 3pt; }
a { color: inherit; text-decoration: none; white-space: nowrap; }
table { border-collapse: collapse; }
td { padding: 1pt 0; vertical-align: top; }
td:first-child { width: 1.3in; font-weight: bold; }
.row { display: flex; justify-content: space-between; gap: 12pt; margin-top: 4pt; break-after: avoid; }
.row span { color: #555; font-size: 8.5pt; white-space: nowrap; }
.org { color: var(--c); }
ul { margin: 1pt 0 5pt; padding-left: 16pt; }
.letter { font-size: 10pt; line-height: 1.5; padding: 0.1in 0.25in; }
.letter .contact { padding-bottom: 6pt; border-bottom: 0.5pt solid #ccc; margin-bottom: 14pt; }
.letter p { margin-bottom: 10pt; }
'@

function Convert-Inline([string]$s) {
    $s = $s.Replace('&', '&amp;').Replace('<', '&lt;').Replace('>', '&gt;')
    $s = [regex]::Replace($s, '\*\*(.+?)\*\*', '<b>$1</b>')
    [regex]::Replace($s, '\*(.+?)\*', '<i>$1</i>')
}

function Convert-Doc([string]$md, [string]$kind) {
    $out = New-Object Text.StringBuilder
    $inList = $false; $inTable = $false; $header = 0
    foreach ($line in ($md -split "`r?`n")) {
        $l = $line.Trim()
        if ($inList -and -not $l.StartsWith('- ')) { [void]$out.Append('</ul>'); $inList = $false }
        if ($inTable -and -not $l.StartsWith('|')) { [void]$out.Append('</table>'); $inTable = $false }
        if ($l -eq '' -or $l -eq '---') { continue }
        if ($l.StartsWith('# ')) { [void]$out.Append("<h1>$(Convert-Inline $l.Substring(2))</h1>"); $header = 1; continue }
        if ($header -eq 1) { [void]$out.Append("<div class='sub'>$(Convert-Inline $l.Trim('*'))</div>"); $header = 2; continue }
        if ($header -eq 2) {
            $parts = $l -split " $dot " | ForEach-Object {
                if ($_ -match '@') { "<a href='mailto:$_'>$_</a>" }
                elseif ($_ -match '^\S+\.(com|io)') { "<a href='https://$_'>$_</a>" }
                else { $_ }
            }
            [void]$out.Append("<div class='contact'>$($parts -join " $dot ")</div>"); $header = 3; continue
        }
        if ($l.StartsWith('## ')) { [void]$out.Append("<h2>$(Convert-Inline $l.Substring(3))</h2>"); continue }
        if ($l.StartsWith('|')) {
            if ($l -match '^\|\s*\*\*(.+?)\*\*\s*\|\s*(.+?)\s*\|$') {
                $k = $Matches[1]; $v = $Matches[2]
                if (-not $inTable) { [void]$out.Append('<table>'); $inTable = $true }
                [void]$out.Append("<tr><td>$(Convert-Inline $k)</td><td>$(Convert-Inline $v)</td></tr>")
            }
            continue
        }
        if ($l.StartsWith('- ')) {
            if (-not $inList) { [void]$out.Append('<ul>'); $inList = $true }
            [void]$out.Append("<li>$(Convert-Inline $l.Substring(2))</li>"); continue
        }
        if ($l -match "^\*\*([^*]+)\*\* $dot \*([^*]+)\* $dot ([^*]+)$") {
            $t = $Matches[1]; $o = $Matches[2]; $d = $Matches[3]
            [void]$out.Append("<div class='row'><b>$(Convert-Inline $t)</b><span>$d</span></div><div class='org'>$(Convert-Inline $o)</div>"); continue
        }
        if ($l -match "^\*\*([^*]+)\*\* $dot \*([^*]+)\*$") {
            $t = $Matches[1]; $o = $Matches[2]
            [void]$out.Append("<div class='row'><b>$(Convert-Inline $t)</b><span>$(Convert-Inline $o)</span></div>"); continue
        }
        [void]$out.Append("<p>$(Convert-Inline $l)</p>")
    }
    if ($inList) { [void]$out.Append('</ul>') }
    if ($inTable) { [void]$out.Append('</table>') }
    $color = if ($kind -eq 'main') { '#111' } else { '#3d3db4' }
    "<!DOCTYPE html><html lang='en'><head><meta charset='utf-8'><title>Joshua Cundiff</title><style>:root{--c:$color}$css</style></head><body class='$kind'>$out</body></html>"
}

$docs = @(
    @{ md = 'resume_main.md';          kind = 'main';   pdf = (Join-Path $site 'resume.pdf') }
    @{ md = 'resume_software_dev.md';  kind = 'resume'; pdf = (Join-Path $here 'resume_software_dev.pdf') }
    @{ md = 'resume_data_analyst.md';  kind = 'resume'; pdf = (Join-Path $here 'resume_data_analyst.pdf') }
    @{ md = 'resume_ai_ml.md';         kind = 'resume'; pdf = (Join-Path $here 'resume_ai_ml.pdf') }
    @{ md = 'cover_letter_pprg_ai.md'; kind = 'letter'; pdf = (Join-Path $here 'cover_letter_pprg_ai.pdf') }
)

foreach ($d in $docs) {
    $name = [IO.Path]::GetFileNameWithoutExtension($d.md)
    $html = Join-Path $work "$name.html"
    $tmp = Join-Path $work "$name.pdf"
    if (Test-Path $tmp) { Remove-Item $tmp }
    [IO.File]::WriteAllText($html, (Convert-Doc ([IO.File]::ReadAllText((Join-Path $here $d.md), $utf8)) $d.kind), $utf8)
    $edgeArgs = "--headless --disable-gpu --no-first-run --no-pdf-header-footer --user-data-dir=`"$work\profile`" --print-to-pdf=`"$tmp`" `"$(([Uri]$html).AbsoluteUri)`""
    Start-Process $edge -ArgumentList $edgeArgs -Wait -WindowStyle Hidden
    if (-not (Test-Path $tmp)) { throw "Edge did not produce $name.pdf" }
    Copy-Item $tmp $d.pdf -Force
    "Built $($d.pdf)"
}
