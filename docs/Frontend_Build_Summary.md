# GMCR Frontend: Build Summary

Date: 2026-10-19

The React frontend is built and runs locally at **http://localhost:5173**. It is split into five pages under a
top navigation bar, styled as a dark black-and-yellow SaaS dashboard. The Forecast page asks only for the main
recovery parameters.

## Pages

| Page | What it shows | Charts |
|---|---|---|
| **Forecast** | The restore's inputs on the left: platform plus its 3–6 inputs, then incident, SLA and cost. Results update as you type; there is no Predict button. | Hero recovery-time number with an SLA meter; "where the time goes" donut; four KPI tiles; "why it's slow" diverging bars on a ×-scale; before/after columns for "what would fix it"; scalability curve with a P50–P90 band, SLA line and extrapolated zone; PDF report button in the page header |
| **Fleet** | A two-day replay of the 60 held-out VMs. Click any moment, or step the clock, to see who needs attention. | KPI tiles; stacked area of down / high-risk / elevated-risk VMs per half hour; triage table sorted by severity |
| **Incidents** | For every outage: was it warned about in time, and was its cause found? | KPI tiles; bars by cause; histogram of warning lead time; table (first 25 rows, "Show all" for the rest); each row opens a detail page |
| **Incident detail** | The story in four numbered steps: warning, signals, why it went down, what to do | KPI tiles; risk trajectory with the warning window and the 20% and 50% thresholds; 5 metric mini-charts on a shared time axis; log-event timeline; ranked causes with evidence; numbered recovery steps |
| **Scenarios** | Application stack, unstable network, compare clouds | KPI tiles; critical-path timeline (Gantt); histogram of 500 simulated runs; P50–P90 range per cloud; downtime cost per cloud |
| **Models** | How much to trust the numbers | Summary KPI tiles; library comparison per platform; predicted vs actual (log scale); what drives restore time; precision–recall AUC against a baseline; alarm-threshold trade-off; confusion-matrix heatmap |

## Design

- **Layout:** a sticky top navigation bar, then each page as a header, KPI tiles and chart cards.
- **Theme:** dark only, black surfaces with brand yellow (#facc15) for the primary actions, highlights and
  single-series charts.
- **Chart colours:** charts with several series use gold, blue and magenta. This set passed the dataviz
  skill's validator on the card surface, including its colour-blindness checks. Bright yellow is too light
  for that check, so it is used only where one series is highlighted.
- **Status:** status colours (good, warning, serious, critical) mean state only, and always come with an icon
  and a word.
- **Readability:** every chart has a tooltip and a Table toggle, so no value is only reachable by hovering.
- **Typography:** Inter, with the system font as the fallback when offline.
- **Memory:** the workload and settings are remembered per browser, and the demo case is one click away.

## Backend added for the frontend

- `gmcr/api.py`: a FastAPI layer over the existing `gmcr` modules.
- `gmcr/fleet.py`: computes failure risk for every VM-minute once at startup, so the fleet chart and triage
  respond instantly.

## What was checked

- Every page in headless Chrome at desktop width (1440 px) and at phone width (400 px): no console errors
  and no sideways scrolling.
- 16 click-through checks pass:
  - the demo case shows 877 min;
  - switching st1 → io2 updates the forecast;
  - the platform switch keeps each platform's inputs;
  - the PDF downloads;
  - triage is in severity order and the clock steps;
  - incidents open their detail page;
  - adding a tier updates the chart;
  - an unknown incident shows an error instead of crashing.
- The 44 backend tests still pass.

## Bugs found and fixed during testing

- At-risk VMs were ranked above VMs that were already down, so the triage list contradicted its own severity
  labels. It now sorts by severity first, then priority.
- The confusion-matrix numbers were unreadable in dark mode.
- A legend sat mid-panel instead of at the top.
- The multi-cloud table showed raw column names such as `Provisioned_IOPS`.
- The incidents page was 7,500 px long; it now shows 25 rows with "Show all".

## How to run

Two terminals, from the `Codethon` folder:

```
.venv\Scripts\python -m uvicorn gmcr.api:app --port 8000
cd frontend && npx vite
```

Then open http://localhost:5173. First-time setup is in [README.md](../README.md).

## Not included

- The Terraform/Kubernetes templates and feedback logging have no page. The backend supports both.
- The JavaScript bundle is 684 KB, which is fine for a local demo.
- Restore records and fleet telemetry are synthetic, and the site says so in its top bar.
