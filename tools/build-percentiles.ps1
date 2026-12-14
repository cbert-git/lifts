# Builds percentiles.json (the "Where you rank" card on Progress) from the OpenPowerlifting
# database (public domain, https://www.openpowerlifting.org).
#
#   pwsh tools/build-percentiles.ps1              # downloads the latest zip (~170 MB) into a temp folder
#   pwsh tools/build-percentiles.ps1 -Zip <path>  # uses a zip you already downloaded
#
# The download never goes into the repo; only the small percentiles.json is committed.
# After running it, bump VERSION in sw.js so phones pick up the new table.
#
# What goes in:
#   - Equipment "Raw" only (not Wraps, not equipped), Tested "Yes", Sex M or F, a recorded bodyweight,
#     and not disqualified / no-show / guest.
#   - Squat, bench and deadlift: the best successful attempt from any event that has that lift.
#     Total: full-power (SBD) meets only.
#   - One best result per lifter for each lift, judged at the bodyweight of that meet.
#   - Lifters are grouped by sex and IPF weight class (from that bodyweight). Each group gets its
#     lifter count and the 0th..100th percentile cutoffs (kg, to 0.5 kg). Groups with fewer than 100
#     lifters are left out (null).

param([string]$Zip, [string]$Out = (Join-Path $PSScriptRoot '..' 'percentiles.json'))

$ErrorActionPreference = 'Stop'
$Url = 'https://openpowerlifting.gitlab.io/opl-csv/files/openpowerlifting-latest.zip'

if (-not $Zip) {
  # A new, empty folder of its own for the download.
  $dir = Join-Path ([IO.Path]::GetTempPath()) ("opl-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
  New-Item -ItemType Directory -Path $dir | Out-Null
  $Zip = Join-Path $dir 'openpowerlifting-latest.zip'
  Write-Host "Downloading $Url -> $Zip"
  $ProgressPreference = 'SilentlyContinue'
  Invoke-WebRequest -Uri $Url -OutFile $Zip
}

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;

public static class OplPercentiles {
  static readonly CultureInfo Inv = CultureInfo.InvariantCulture;
  public static readonly string[] Lifts = { "squat", "bench", "deadlift", "total" };
  public static readonly double[] MaleLimits = { 59, 66, 74, 83, 93, 105, 120 };
  public static readonly double[] FemaleLimits = { 47, 52, 57, 63, 69, 76, 84 };

  // One line of CSV (OpenPowerlifting fields never contain line breaks).
  static List<string> Split(string line) {
    var f = new List<string>(); var cur = new System.Text.StringBuilder(); bool q = false;
    for (int i = 0; i < line.Length; i++) {
      char c = line[i];
      if (q) {
        if (c == '"') { if (i + 1 < line.Length && line[i + 1] == '"') { cur.Append('"'); i++; } else q = false; }
        else cur.Append(c);
      } else if (c == '"') q = true;
      else if (c == ',') { f.Add(cur.ToString()); cur.Clear(); }
      else cur.Append(c);
    }
    f.Add(cur.ToString());
    return f;
  }

  static double Num(string s) {
    double v;
    return double.TryParse(s, NumberStyles.Float, Inv, out v) ? v : double.NaN;
  }

  public static string ClassFor(string sex, double bw) {
    var lim = sex == "M" ? MaleLimits : FemaleLimits;
    foreach (var l in lim) if (bw <= l) return l.ToString(Inv);
    return lim[lim.Length - 1].ToString(Inv) + "+";
  }

  // best[sex|lift][name] = (kg, bodyweight)
  public static Dictionary<string, Dictionary<string, double[]>> Read(Stream s, out long rows, out long kept) {
    var best = new Dictionary<string, Dictionary<string, double[]>>();
    foreach (var sx in new[] { "M", "F" }) foreach (var l in Lifts) best[sx + "|" + l] = new Dictionary<string, double[]>();
    rows = 0; kept = 0;
    using (var r = new StreamReader(s)) {
      var head = Split(r.ReadLine());
      Func<string, int> col = n => { int i = head.IndexOf(n); if (i < 0) throw new Exception("Missing column " + n); return i; };
      int cName = col("Name"), cSex = col("Sex"), cEvent = col("Event"), cEq = col("Equipment"), cBw = col("BodyweightKg"),
          cS = col("Best3SquatKg"), cB = col("Best3BenchKg"), cD = col("Best3DeadliftKg"), cT = col("TotalKg"),
          cPlace = col("Place"), cTested = col("Tested");
      string line;
      while ((line = r.ReadLine()) != null) {
        rows++;
        var f = Split(line);
        if (f.Count < head.Count) continue;
        string sex = f[cSex];
        if ((sex != "M" && sex != "F") || f[cEq] != "Raw" || f[cTested] != "Yes") continue;
        string place = f[cPlace];
        if (place == "DQ" || place == "DD" || place == "NS" || place == "G") continue;
        double bw = Num(f[cBw]);
        if (!(bw > 0)) continue;
        kept++;
        string ev = f[cEvent];
        var vals = new double[] {
          ev.Contains("S") ? Num(f[cS]) : double.NaN,
          ev.Contains("B") ? Num(f[cB]) : double.NaN,
          ev.Contains("D") ? Num(f[cD]) : double.NaN,
          ev == "SBD" ? Num(f[cT]) : double.NaN };
        for (int k = 0; k < 4; k++) {
          double v = vals[k];
          if (!(v > 0)) continue;   // empty, or negative (failed)
          var d = best[sex + "|" + Lifts[k]];
          double[] prev;
          if (!d.TryGetValue(f[cName], out prev) || v > prev[0]) d[f[cName]] = new[] { v, bw };
        }
      }
    }
    return best;
  }

  // 101 cutoffs (0..100th percentile), linear interpolation, rounded to 0.5 kg.
  public static double[] Cutoffs(List<double> v) {
    v.Sort();
    var q = new double[101];
    for (int p = 0; p <= 100; p++) {
      double pos = p / 100.0 * (v.Count - 1);
      int i = (int)Math.Floor(pos);
      double x = i + 1 < v.Count ? v[i] + (pos - i) * (v[i + 1] - v[i]) : v[i];
      q[p] = Math.Round(x * 2, MidpointRounding.AwayFromZero) / 2;
    }
    return q;
  }
}
'@

$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path $Zip))
try {
  $entry = $archive.Entries | Where-Object { $_.FullName -match '\.csv$' -and $_.Name -like 'openpowerlifting-*' } | Select-Object -First 1
  if (-not $entry) { throw 'No openpowerlifting CSV in the zip.' }
  if ($entry.FullName -notmatch 'openpowerlifting-(\d{4}-\d{2}-\d{2})') { throw "Can't read the data date from $($entry.FullName)" }
  $updated = $Matches[1]
  Write-Host "Reading $($entry.FullName)"
  $rows = 0L; $kept = 0L
  $best = [OplPercentiles]::Read($entry.Open(), [ref]$rows, [ref]$kept)
} finally { $archive.Dispose() }
Write-Host "$rows rows, $kept raw tested results kept"

$sexes = [ordered]@{ male = 'M'; female = 'F' }
$classes = [ordered]@{
  male   = @([OplPercentiles]::MaleLimits | ForEach-Object { "$_" }) + '120+'
  female = @([OplPercentiles]::FemaleLimits | ForEach-Object { "$_" }) + '84+'
}
$data = [ordered]@{}
foreach ($sx in $sexes.Keys) {
  $data[$sx] = [ordered]@{}
  foreach ($lift in [OplPercentiles]::Lifts) {
    $groups = @{}
    foreach ($kv in $best["$($sexes[$sx])|$lift"].GetEnumerator()) {
      $c = [OplPercentiles]::ClassFor($sexes[$sx], $kv.Value[1])
      if (-not $groups[$c]) { $groups[$c] = [Collections.Generic.List[double]]::new() }
      $groups[$c].Add($kv.Value[0])
    }
    $data[$sx][$lift] = [ordered]@{}
    foreach ($c in $classes[$sx]) {
      $g = $groups[$c]
      $data[$sx][$lift][$c] = if ($g -and $g.Count -ge 100) { [ordered]@{ n = $g.Count; q = [OplPercentiles]::Cutoffs($g) } } else { $null }
      $n = if ($g) { $g.Count } else { 0 }
      $med = if ($data[$sx][$lift][$c]) { $data[$sx][$lift][$c].q[50] } else { '-' }
      Write-Host ("{0,-6} {1,-8} {2,-5} n={3,7}  median={4} kg" -f $sx, $lift, $c, $n, $med)
    }
  }
}

$json = [ordered]@{
  source  = 'OpenPowerlifting (https://www.openpowerlifting.org), public domain'
  updated = $updated
  filters = 'Raw (unequipped), drug-tested, sex M/F, not DQ/NS/guest; one best result per lifter per lift; total from SBD meets; grouped by IPF class at that meet''s bodyweight'
  unit    = 'kg'
  percentiles = '0..100 (q[p] = cutoff below which p% of lifters fall)'
  classes = $classes
  data    = $data
}
# One group per line: small and still readable in a diff.
$text = ($json | ConvertTo-Json -Depth 6 -Compress)
$text = $text -replace '(\{"n":)', "`n`$1"
[IO.File]::WriteAllText((Resolve-Path (Split-Path $Out)).Path + [IO.Path]::DirectorySeparatorChar + (Split-Path $Out -Leaf), $text + "`n")
Write-Host "Wrote $Out ($([math]::Round((Get-Item $Out).Length / 1KB)) KB), data from $updated"
