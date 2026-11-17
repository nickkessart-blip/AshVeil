$ErrorActionPreference = 'Stop'
$base = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$encoding = New-Object Text.UTF8Encoding($false)
try {
  $heroData = [ordered]@{}
  foreach ($file in (Get-ChildItem (Join-Path $base 'data\heroes') -Filter '*.json' | Sort-Object Name)) {
    $hero = [IO.File]::ReadAllText($file.FullName, [Text.Encoding]::UTF8) | ConvertFrom-Json
    if (-not $hero.id -or -not $hero.stats -or -not $hero.abilities) { throw "Invalid hero: $($file.Name)" }
    $heroData[$hero.id] = $hero
  }
  $balance = [IO.File]::ReadAllText((Join-Path $base 'data\balance.json'),[Text.Encoding]::UTF8) | ConvertFrom-Json
  $perks = [IO.File]::ReadAllText((Join-Path $base 'data\perks.json'),[Text.Encoding]::UTF8) | ConvertFrom-Json
  $equipment = [IO.File]::ReadAllText((Join-Path $base 'data\equipment.json'),[Text.Encoding]::UTF8) | ConvertFrom-Json
  if ($equipment.tiers.Count -ne 6 -or $equipment.choicesPerTier -ne 3) {throw 'Equipment must contain six tiers and three choices per tier.'}
  $ids = @{}
  $allowed = @('maxHp','armor','attackDamage','attackSpeed','moveSpeed','manaMax','manaRegen','hpRegen')
  foreach ($item in $equipment.items) {
    if ($ids.ContainsKey($item.id)) {throw "Duplicate equipment ID: $($item.id)"}
    $ids[$item.id] = $true
    if (-not ($equipment.tiers.id -contains $item.tier)) {throw "Unknown equipment tier: $($item.tier)"}
    foreach ($prop in $item.effects.stats.PSObject.Properties) {
      if (-not ($allowed -contains $prop.Name) -or (-not ($prop.Value -is [ValueType]) -or $prop.Value -is [bool]) -or $prop.Value -lt 0) {throw "Invalid stat in $($item.id): $($prop.Name)"}
    }
  }
  foreach ($tier in $equipment.tiers) {if (@($equipment.items | Where-Object {$_.tier -eq $tier.id}).Count -lt 3) {throw "Not enough items in tier $($tier.id)"}}
  $entries = @(
    @{Name='heroes'; Symbol='HEROES_DATA'; Data=$heroData},
    @{Name='balance'; Symbol='BALANCE_DATA'; Data=$balance},
    @{Name='perks'; Symbol='PERKS_DATA'; Data=$perks},
    @{Name='equipment'; Symbol='EQUIPMENT_DATA'; Data=$equipment}
  )
  foreach ($entry in $entries) {
    $json = ConvertTo-Json -InputObject $entry.Data -Depth 70 -Compress
    $text = "// Generated from data/. Runtime has no build dependency.`nexport const $($entry.Symbol) = $json;`nexport default $($entry.Symbol);`n"
    $target = Join-Path $base "game\js\generated\$($entry.Name)-data.js"
    if (-not (Test-Path $target) -or [IO.File]::ReadAllText($target,[Text.Encoding]::UTF8) -ne $text) {[IO.File]::WriteAllText($target,$text,$encoding)}
  }
} catch {
  Write-Host "[Ash Veil] Ошибка данных: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
