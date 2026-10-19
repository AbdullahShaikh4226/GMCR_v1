# GMCR Frontend (hackathon demo)

**Status (2026-10-19): built.** React 18 + Vite + React Router + Recharts in `frontend/`, black-and-yellow dark theme with a top navigation bar, served by the
FastAPI layer in `gmcr/api.py`. Run instructions: [README.md](../README.md).

## Pages

| Route | Purpose | Charts |
|---|---|---|
| `/` Forecast | Main parameters only: platform, its restore inputs, incident, SLA, cost. Updates as you type. | Hero number + SLA meter + KPI tiles; donut "where the time goes"; diverging log-scale bars "why it is slow"; before/after columns "what would fix it"; P50 line with P50–P90 band, SLA line and extrapolated zone "how it scales" |
| `/fleet` | Who needs attention at any moment of the 2-day replay | Stacked area of down / high / elevated VMs (click to pick a minute); triage table sorted by severity then priority |
| `/incidents` | Every outage on held-out VMs | Stat tiles; grouped bars "warned in time" vs "cause identified" by cause; table (25 rows, show all) |
| `/incidents/:id` | One outage, in order: warning, signals, diagnosis, plan | Risk trajectory with thresholds; five metric small multiples on a shared time axis; event strip; ranked cause bars; evidence; ETA and steps |
| `/scenarios` | Application stack | Editable tiers; Gantt of the critical path with SLA line |
| `/scenarios/chaos` | Unstable network | Slider; stat tiles; histogram of 500 finish times coloured by SLA |
| `/scenarios/clouds` | Same restore on each cloud | P50–P90 range plot with physics marker and SLA line; table |
| `/models` | Evidence | Small multiples of the 4 libraries per platform; log-log predicted vs actual with flagged restores; drivers; warning-quality tiles; confusion-matrix heatmap |

## Design rules applied

- **Shell:** sticky top navigation bar (no sidebar); pages are a header, KPI tiles and chart cards.
- **Theme:** dark only, black and yellow. Brand yellow `#facc15` for primary actions, highlights and
  single-series charts. Multi-series charts use gold `#c98500`, blue `#3987e5` and magenta `#d55181`, which
  pass `validate_palette.js --mode dark --surface #141414 --pairs all`. Bright yellow fails the dark
  lightness band, so it is never a categorical slot. Reserved status colours (good, warning, serious,
  critical) only for state, always with an icon and a word.
- **Tokens:** charts read the resolved token colours (`theme.jsx`) because SVG attributes do not resolve CSS
  variables reliably.
- **Marks:** thin marks, 4px rounded bar ends, 2px lines, hairline solid grid, no dual axes.
- **Tooltips and tables:** every chart has a tooltip and a Table toggle, so no value hides behind hover.
- **Errors:** API errors show the backend's message; the forecast keeps the last valid result, dimmed, while
  a new one loads.
- **Persistence:** workload and settings are remembered per browser (localStorage); the demo case is one
  click away.

## Verified

- Every page in headless Chrome at 1440 px and 400 px: no console errors, no horizontal overflow.
- 16 interaction checks pass: demo case 877 min; changing volume type to io2 updates the forecast;
  platform switch; workload remembered; PDF download; table toggle; fleet triage order and clock; incident
  list and detail; adding a tier; readable labels; unknown incident shows an error.

## Demo script (3 minutes)

1. **Forecast**, demo case: physics says 2.1 min; GMCR says 877 min (14.6 h), actual 875.
2. **Why it is slow**: st1 ×4.08 red; IOPS ×1.01. **Fix**: st1 → io2 saves 12.9 h.
3. Incident = Ransomware: worst case and downtime cost jump; the overhead is an assumption.
4. **Fleet**: click a busy moment; SEV1 security incident at the top.
5. **Incident detail**: risk climbed before the failure, the cause and evidence, the plan.
6. **Models**: CatBoost error 28–73× smaller than physics; 127/152 failures warned; confusion matrix.
