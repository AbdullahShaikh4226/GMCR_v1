# GMCR: Global Multi-Cloud Recovery

**Threat-aware disaster-recovery forecasting for AWS, Azure and VMware.**

GMCR predicts how long a cloud restore will really take and why. It warns before a VM fails, diagnoses why
the VM went down, and recommends what to do first. It covers routine outages and cyber incidents such as
ransomware and wiper malware, where recovery is slowest.

This repository holds the whole project: the Python backend (ML models, FastAPI, data, tests) and the React
dashboard in [`frontend/`](frontend).

![Forecast page](docs/screenshots/forecast.png)

---

## The problem

Backup tools estimate restore time as `size ÷ bandwidth`. Real restores are often many times slower because
of disk tier, snapshot age, region and restore method. During a ransomware attack, isolation and the hunt
for a clean restore point add hours more. Teams find out they will miss their recovery-time SLA only once
the outage has already started.

GMCR learns the gap between the physics formula and real restores, explains it, and turns it into a plan.

## What it answers

| Question | How GMCR answers it |
|---|---|
| How long will recovery take? | Restore-time forecast: P50 (likely) and P90 (worst realistic) |
| Why is it slower than `size ÷ bandwidth`? | Cloud friction = forecast minus the physics baseline, explained per input with SHAP |
| What would make it faster? | What-if on the settings you control: disk tier, IOPS, region, restore method |
| Where does it break as we grow? | Scalability curve from 10 GB to 5000 GB, with the SLA breach point |
| Will this VM fail soon? | Failure risk for the next 15 minutes from live metrics and events |
| Why did it go down? | Root cause among 7 causes: storage I/O, network, host, disk exhaustion, OS crash, application, security |
| What should we do first? | Severity, priority, ETA and ordered recovery steps |
| What does it cost? | Downtime cost in dollars, against the SLA |

## Dashboard

Five pages under a top navigation bar, in a black-and-yellow dark theme. Every chart has a tooltip and a
table view.

| Page | What it shows |
|---|---|
| **Forecast** | Recovery time with an SLA meter, where the time goes, why it is slow, the one change that fixes it, how it scales, PDF report |
| **Fleet** | Fleet state over a two-day replay; click any moment for the triage list sorted by severity |
| **Incidents** | Every held-out outage: warned in time? cause found? Each opens a step-by-step page: warning, signals, diagnosis, plan |
| **Scenarios** | Application stack critical path, unstable-network simulation, the same restore on each cloud |
| **Models** | Library comparison, predicted vs actual, drivers, warning quality, root-cause confusion matrix |

| Fleet | Incident detail |
|---|---|
| ![Fleet page](docs/screenshots/fleet.png) | ![Incident detail page](docs/screenshots/incident.png) |

![Models page](docs/screenshots/models.png)

## Architecture

```mermaid
flowchart LR
  R[Restore records<br/>data_test/*.csv] --> T[train.py<br/>physics baseline + best of<br/>GB / LightGBM / CatBoost / XGBoost]
  G[telemetry.py<br/>200 VMs x 2 days] --> F[features.py]
  F --> A[failure.py<br/>P fail in 15 min]
  F --> B[rootcause.py<br/>7 causes]
  T --> C[recovery.py<br/>ETA + plan]
  A --> C
  B --> C
  C --> API[api.py<br/>FastAPI :8000]
  API --> UI[React dashboard<br/>frontend/ :5173]
```

The restore model is hybrid: a physics baseline (`size ÷ throughput`) plus a gradient-boosted model of the
friction on top. Four libraries are trained on the same data and the best one per platform is saved.

## Results

Measured on data the models never trained on. Restore records and fleet telemetry are synthetic.

| Model | Result |
|---|---|
| Restore time (CatBoost, best on all 3 platforms) | Mean error 1.8 min on AWS, 5.6 on Azure, 20.2 on VMware (5-fold CV) |
| Physics formula, for comparison | Mean error 131, 157 and 660 min: 28 to 74 times worse |
| Failure warning (XGBoost) | 127 of 152 failures warned, median 14 min ahead; 0.40 false alarms per VM per day |
| Root cause (XGBoost) | 98.7% of held-out outages ranked first correctly; always in the top two |

Full numbers are in [models/model_card.json](models/model_card.json) and [models/ops_card.json](models/ops_card.json).

## Quick start (Windows)

You need Python 3.12 and Node.js 18 or later.

```
git clone https://github.com/AbdullahShaikh4226/GMCR_v1.git
cd GMCR_v1
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
cd frontend && npm install && cd ..
```

Then, in two terminals from the `GMCR_v1` folder:

```
.venv\Scripts\python -m uvicorn gmcr.api:app --port 8000
cd frontend && npx vite
```

Open http://localhost:5173. The API takes about 10 seconds to warm up the fleet replay when it starts. Vite
forwards every `/api` request to the API on port 8000.

On macOS or Linux, use `.venv/bin/python` instead of `.venv\Scripts\python`.

### Retrain the models

The trained models are included. To rebuild them:

```
.venv\Scripts\python -m gmcr.train        # restore-time models, about 90 s
.venv\Scripts\python -m gmcr.pipeline     # failure-risk and root-cause models, about 60 s
```

## API

| Method | Path | Returns |
|---|---|---|
| GET | `/api/meta` | Platforms, inputs and defaults |
| POST | `/api/forecast` | P50/P90, friction, SHAP factors, what-if, scalability, cost |
| POST | `/api/report` | Executive PDF report |
| POST | `/api/scenarios/critical-path` | Application stack restore order and total time |
| POST | `/api/scenarios/chaos` | Restore time under an unstable network |
| POST | `/api/scenarios/multi-cloud` | The same restore on each cloud |
| GET | `/api/models` | Model comparison and quality metrics |
| GET | `/api/fleet/overview`, `/api/fleet/triage` | Fleet state over time and the triage list |
| GET | `/api/incidents`, `/api/incidents/{id}` | Held-out outages with risk, diagnosis and plan |

## Project layout

```
gmcr/            Python package: training, models, API, scenarios, PDF report, Terraform templates
frontend/        React 18 + Vite + Recharts dashboard
data_test/       Restore records (AWS, Azure, VMware)
data_synthetic/  Simulated fleet telemetry and labelled incidents
models/          Trained models and model cards
tests/           pytest suite
docs/            Pipeline design, incident pipeline, backend and frontend notes, screenshots
reports/         Demo report
```

## Tech stack

| Layer | Tools |
|---|---|
| Models | scikit-learn, CatBoost, LightGBM, XGBoost, SHAP |
| API | FastAPI, Uvicorn, ReportLab (PDF) |
| Dashboard | React 18, React Router 6, Recharts 2, Vite 5 |
| Tests | pytest |

## Tests

```
.venv\Scripts\python -m pytest -q
```

## Alignment with industry practice

- **Google Cloud disaster recovery guide.** GMCR covers RTO per application tier, combined RTO across
  dependent tiers, outage detection, regular DR testing (drill feedback and drift tracking), and cost
  against RTO.
- **NIST Cybersecurity Framework, Recover function (RC.RP).** Ransomware and wiper scenarios add isolation,
  forensics and clean-restore-point time to the forecast.

## Limitations

- Restore records and fleet telemetry are synthetic. Real logs with the same columns can replace them.
- Incident overhead minutes (isolation, forensics) are assumptions, and the dashboard labels them so.
- GMCR forecasts restore time (RTO) only. It does not model RPO (data loss).
- GMCR models restore from backup. It does not model warm or hot standby failover.
- Supported platforms are AWS, Azure and VMware. GCP needs a restore dataset with the same columns.
