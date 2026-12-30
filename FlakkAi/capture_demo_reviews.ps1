# Collects real FlakkAi reviews for the portfolio demo. Needs no Python.
# Uses the prompt, model and token limit from app.py and the key in FlakkAi\.env.
# Nothing is saved unless every review succeeds.
#
#   powershell -ExecutionPolicy Bypass -File FlakkAi\capture_demo_reviews.ps1
#   Add -DryRun to check the setup without calling the API.
param([switch]$DryRun)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$utf8 = New-Object Text.UTF8Encoding $false
$demo = Join-Path (Split-Path $PSScriptRoot) 'portfolio\demos\flakkai'

$app = [IO.File]::ReadAllText("$PSScriptRoot\app.py", $utf8).Replace("`r`n", "`n")
$prompt = [regex]::Match($app, '(?s)REVIEW_PROMPT = """(.*?)"""').Groups[1].Value
$model = [regex]::Match($app, 'model="([^"]+)"').Groups[1].Value
$maxTokens = [int][regex]::Match($app, 'max_tokens=(\d+)').Groups[1].Value
if (-not $prompt -or -not $model -or -not $maxTokens) { throw 'Could not read the prompt, model or token limit from app.py.' }

$examples = [IO.File]::ReadAllText("$demo\examples\examples.json", $utf8) | ConvertFrom-Json
$requests = foreach ($ex in $examples) {
    $code = [IO.File]::ReadAllText("$demo\examples\$($ex.file)", $utf8).Replace("`r`n", "`n").Trim()
    @{ id = $ex.id; body = @{ model = $model; max_tokens = $maxTokens
        messages = @(@{ role = 'user'; content = $prompt.Replace('{language}', $ex.language).Replace('{code}', $code) }) } | ConvertTo-Json -Depth 5 }
}
if ($DryRun) {
    "Model $model, limit $maxTokens tokens, $(@($requests).Count) examples. No API calls made."
    foreach ($r in $requests) { "  $($r.id): $($r.body.Length) characters" }
    return
}

$envFile = "$PSScriptRoot\.env"
$key = if (Test-Path $envFile) { [regex]::Match([IO.File]::ReadAllText($envFile), '(?m)^\s*ANTHROPIC_API_KEY\s*=\s*["'']?([^"''\s]+)').Groups[1].Value }
if (-not $key -or $key -eq 'your-api-key-here') { throw 'Add your new key to FlakkAi\.env as ANTHROPIC_API_KEY=... first.' }

$done = @{}
foreach ($r in $requests) {
    for ($try = 1; $try -le 3; $try++) {
        "Reviewing $($r.id)..."
        try {
            $res = Invoke-WebRequest 'https://api.anthropic.com/v1/messages' -Method Post -UseBasicParsing -TimeoutSec 120 -ContentType 'application/json' `
                -Headers @{ 'x-api-key' = $key; 'anthropic-version' = '2023-06-01' } -Body $utf8.GetBytes($r.body)
        } catch {
            if ($_.ErrorDetails.Message) { throw "The API refused the request: $($_.ErrorDetails.Message)" } else { throw }
        }
        $msg = $utf8.GetString($res.RawContentStream.ToArray()) | ConvertFrom-Json
        if ($msg.stop_reason -eq 'end_turn') { $done[$r.id] = $msg.content[0].text; break }
        "  Incomplete ($($msg.stop_reason)), trying again."
    }
    if (-not $done[$r.id]) { throw "No complete review for $($r.id). Nothing was saved." }
}
foreach ($id in $done.Keys) { [IO.File]::WriteAllText("$demo\reviews\$id.md", $done[$id].Trim() + "`n", $utf8) }
$stamp = @{ model = $model; date = (Get-Date -Format 'yyyy-MM-dd') } | ConvertTo-Json -Compress
[IO.File]::WriteAllText("$demo\reviews\captured.json", "$stamp`n", $utf8)
[IO.File]::WriteAllText("$demo\reviews\notes.json", "{}`n", $utf8)
"Saved $($done.Count) reviews and cleared the old fact checks. Check each review before publishing."
