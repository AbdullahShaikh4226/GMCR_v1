import { useState } from "react";
import { downloadReport, post } from "../api";
import FactorChart from "../charts/FactorChart";
import Scalability from "../charts/Scalability";
import TimeSplit from "../charts/TimeSplit";
import WhatIf from "../charts/WhatIf";
import { minutes, minutesLong, money } from "../format";
import { useLive, useWorkload } from "../state";
import { Chip, ErrorBox, Icon, Key, Kpi, Loading, PageHead } from "../ui";

function WorkloadInputs() {
  const w = useWorkload();
  const cfg = w.meta.platforms[w.platform];
  return (
    <aside className="card inputs" aria-label="Restore inputs">
      <div className="card-head" style={{ alignItems: "center" }}>
        <h3>Restore inputs</h3>
        <button className="btn-quiet" onClick={w.loadDemo}>Load demo case</button>
      </div>
      <div className="segmented" role="group" aria-label="Platform">
        {Object.entries(w.meta.platforms).map(([p, c]) => (
          <button key={p} aria-pressed={p === w.platform} onClick={() => w.setPlatform(p)}>{c.name}</button>
        ))}
      </div>
      {cfg.inputs.map((i) => (
        <div className="field" key={i.name}>
          <label htmlFor={`in-${i.name}`} title={i.help}>
            {i.label}
            {i.kind === "number" && <span className="hint">trained {Math.round(i.trained_min)}–{Math.round(i.trained_max).toLocaleString()}</span>}
          </label>
          {i.kind === "select" ? (
            <select id={`in-${i.name}`} value={String(w.workload[i.name])} title={i.help}
              onChange={(e) => w.setInput(i.name, i.options.find((o) => String(o) === e.target.value))}>
              {i.options.map((o) => <option key={o} value={String(o)}>{String(o)}</option>)}
            </select>
          ) : (
            <input id={`in-${i.name}`} type="number" min={1} value={w.workload[i.name]} title={i.help}
              onChange={(e) => w.setInput(i.name, e.target.value === "" ? "" : Number(e.target.value))} />
          )}
        </div>
      ))}
      <hr />
      <span className="group-label">Scenario</span>
      <div className="field">
        <label htmlFor="in-incident">Incident <span className="hint">overhead is assumed</span></label>
        <select id="in-incident" value={w.incident} onChange={(e) => w.setSetting("incident", e.target.value)}>
          {w.meta.incidents.map((i) => <option key={i}>{i}</option>)}
        </select>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <div className="field">
          <label htmlFor="in-sla">SLA (min)</label>
          <input id="in-sla" type="number" min={1} value={w.sla_min} onChange={(e) => w.setSetting("sla_min", Number(e.target.value) || 1)} />
        </div>
        <div className="field">
          <label htmlFor="in-cost">$ / hour down</label>
          <input id="in-cost" type="number" min={0} step={1000} value={w.cost_per_hour} onChange={(e) => w.setSetting("cost_per_hour", Number(e.target.value) || 0)} />
        </div>
      </div>
    </aside>
  );
}

export default function Forecast() {
  const w = useWorkload();
  const [downloading, setDownloading] = useState(false);
  const [dlErr, setDlErr] = useState(null);
  const download = () => {
    setDownloading(true);
    setDlErr(null);
    downloadReport(w.scenario).catch((e) => setDlErr(e.message)).finally(() => setDownloading(false));
  };
  return (
    <>
      <PageHead
        eyebrow={<><Icon name="clock" size={13} />Restore forecast</>}
        title="How long will this restore really take?"
        sub="P50 and P90 recovery time from a model trained on real restore behaviour, why it is slow, and the change that fixes it."
        actions={w.ready && (
          <button className="btn primary" disabled={downloading} onClick={download}>
            <Icon name="download" size={15} />{downloading ? "Preparing…" : "Download PDF report"}
          </button>
        )}
      />
      {dlErr && <div style={{ marginBottom: 16 }}><ErrorBox>{dlErr}</ErrorBox></div>}
      {!w.ready ? <Loading height={480} /> : (
        <div className="split">
          <WorkloadInputs />
          <Results />
        </div>
      )}
    </>
  );
}

function Results() {
  const { scenario } = useWorkload();
  const { data: r, err, loading } = useLive(() => post("/api/forecast", scenario), [JSON.stringify(scenario)]);
  if (!r && !err) return <Loading height={480} />;
  if (!r) return <ErrorBox>{err}</ErrorBox>;
  const fc = r.forecast;
  const breach = r.impact.breach;
  const slower = fc.physics_min > 0 ? r.total_p50_min / fc.physics_min : null;
  return (
    <div className={loading ? "stale" : ""} style={{ minWidth: 0, display: "grid", gap: 20 }}>
      {err && <ErrorBox>{err}. Showing the last valid forecast.</ErrorBox>}
      <div className="grid-wide">
        <div className="card" style={{ display: "grid", gap: 18, alignContent: "space-between" }}>
          <div className="card-head" style={{ flexWrap: "wrap" }}>
            <span className="group-label">Likely recovery time · P50</span>
            {breach
              ? <Chip status="critical">Breaks the {r.sla_min} min SLA by {minutesLong(-r.impact.buffer_min)}</Chip>
              : <Chip status="good">Meets the {r.sla_min} min SLA, {minutes(r.impact.buffer_min)} to spare</Chip>}
          </div>
          <div style={{ display: "grid", gap: 8 }}>
            {r.total_p50_min >= 120
              ? <span className="hero-value">{(r.total_p50_min / 60).toFixed(1)}<small>hours</small></span>
              : <span className="hero-value">{Math.round(r.total_p50_min)}<small>minutes</small></span>}
            <span className="ink-2">
              {Math.round(r.total_p50_min).toLocaleString()} minutes
              {slower && slower >= 1.5 && <> · <b style={{ color: "var(--ink)" }}>{slower >= 10 ? Math.round(slower) : slower.toFixed(1)}× longer</b> than the physics formula predicts</>}
            </span>
          </div>
          <SlaMeter p50={r.total_p50_min} p90={r.total_p90_min} sla={r.sla_min} />
          {(fc.extrapolated || fc.beats_physics) && (
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              {fc.extrapolated && <Chip status="warning">Size outside the trained range: extrapolated</Chip>}
              {fc.beats_physics && <span className="note">Faster than the physics formula: the network link is not the bottleneck, so friction is 0.</span>}
            </div>
          )}
        </div>
        <TimeSplit breakdown={r.breakdown} total={r.total_p50_min} />
      </div>

      <div className="kpis">
        <Kpi icon="alert" label="Worst case · P90" value={minutes(r.total_p90_min)} sub="The SLA is judged on this" />
        <Kpi icon="cpu" label="Physics formula" value={minutes(fc.physics_min)} sub="Size ÷ throughput" />
        <Kpi icon="dollar" label="Downtime cost · P90" value={money(r.impact.downtime_cost)}
          sub={breach ? `${money(r.impact.breach_cost)} beyond the SLA` : "Within the SLA"} />
        <Kpi icon="target" label="Model error" value={`±${r.cv_scores.mae_min.toFixed(1)} min`}
          sub={`${r.algorithm}, R² ${r.cv_scores.r2.toFixed(3)} on unseen restores`} />
      </div>

      <div className="grid-2">
        <FactorChart factors={r.factors} typical={r.typical_min} />
        <WhatIf items={r.what_if} />
      </div>

      <Scalability rows={r.scalability} size={Number(scenario.workload.VM_Size_GB)} current={r.total_p50_min} sla={r.sla_min} trained={r.trained_size_gb} />
    </div>
  );
}

// Meter against a limit: likely (P50) filled, the P50–P90 spread lighter, the SLA as a marker.
function SlaMeter({ p50, p90, sla }) {
  const end = Math.max(p90, sla) * 1.08;
  const x = (m) => `${Math.min(100, (m / end) * 100)}%`;
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div className="legend">
        <Key color="var(--accent)">Likely · {minutes(p50)}</Key>
        <Key color="rgba(250, 204, 21, 0.35)">Up to worst case · {minutes(p90)}</Key>
        <Key color="var(--critical)" line>SLA · {minutes(sla)}</Key>
      </div>
      <div style={{ position: "relative", height: 30 }} role="img" aria-label={`Likely ${minutes(p50)}, worst case ${minutes(p90)}, SLA ${minutes(sla)}`}>
        <div style={{ position: "absolute", inset: "9px 0", borderRadius: 6, background: "var(--surface-3)" }} />
        <div style={{ position: "absolute", top: 9, bottom: 9, left: x(p50), width: `calc(${x(p90)} - ${x(p50)})`, borderRadius: "0 6px 6px 0", background: "rgba(250, 204, 21, 0.35)" }} />
        <div style={{ position: "absolute", top: 9, bottom: 9, left: 0, width: x(p50), borderRadius: 6, background: "linear-gradient(90deg, var(--seq-400), var(--accent))", boxShadow: "0 0 18px rgba(250, 204, 21, 0.3)" }} />
        <div style={{ position: "absolute", top: 0, bottom: 0, left: x(sla), width: 2, marginLeft: -1, borderRadius: 1, background: "var(--critical)", boxShadow: "0 0 0 2px var(--surface)" }} />
      </div>
      <div className="meter-axis"><span>0</span><span>{minutes(end / 2)}</span><span>{minutes(end)}</span></div>
    </div>
  );
}
