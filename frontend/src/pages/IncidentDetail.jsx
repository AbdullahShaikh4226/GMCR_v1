import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { get } from "../api";
import { CauseBars, EventStrip, MetricMultiples, RiskTrajectory } from "../charts/IncidentCharts";
import { clock, minutes, pct } from "../format";
import { Chip, ErrorBox, Icon, Kpi, Loading, PageHead, severityStatus } from "../ui";

const Step = ({ n, title, right }) => (
  <div className="section-head" style={{ alignItems: "center" }}>
    <h2 style={{ display: "flex", gap: 12, alignItems: "baseline" }}>
      <span className="mono accent" style={{ fontSize: 13, fontWeight: 600 }}>{n}</span>{title}
    </h2>
    {right}
  </div>
);

export default function IncidentDetail() {
  const { id } = useParams();
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => { setD(null); setErr(null); get(`/api/incidents/${id}`).then(setD).catch((e) => setErr(e.message)); }, [id]);
  const back = <Link to="/incidents" className="note" style={{ display: "inline-flex", gap: 6, alignItems: "center", marginBottom: 14 }}><Icon name="back" size={14} />All incidents</Link>;
  if (err) return <>{back}<ErrorBox>{err}</ErrorBox></>;
  if (!d) return <>{back}<Loading height={420} /></>;
  const top = d.diagnosis.ranked[0];
  const correct = top.label === d.true_cause;
  const from = d.series[0].minute, to = d.series[d.series.length - 1].minute;
  return (
    <>
      {back}
      <PageHead
        eyebrow={<><Icon name="alert" size={13} />Incident {d.incident_id || id}</>}
        title={<><span className="mono" style={{ fontSize: 28 }}>{d.vm_id}</span> went down at {clock(d.fail_minute)}</>}
        sub={`${d.platform} · ${d.tier} tier · back at ${clock(d.recover_minute)} · simulated cause: ${d.true_cause}`}
        actions={<>
          <Chip status={severityStatus(d.plan.severity)}>{d.plan.severity}</Chip>
          {correct ? <Chip status="good">Diagnosis matches</Chip> : <Chip status="warning">Diagnosis differs</Chip>}
        </>}
      />

      <section className="section">
        <div className="kpis">
          <Kpi icon="zap" label="Warning" value={d.warning.warned ? `${d.warning.lead_min} min ahead` : "None"} sub="Risk at Elevated before the failure" highlight={d.warning.warned} />
          <Kpi icon="target" label="Diagnosed cause" value={pct(top.probability)} sub={top.label} />
          <Kpi icon="clock" label="Recovery ETA" value={minutes(d.plan.eta_p50_min)} sub={`Worst case ${minutes(d.plan.eta_p90_min)}`} />
          <Kpi icon="activity" label="Priority score" value={d.plan.priority_score} sub="Tier × state × time to recover" />
        </div>
      </section>

      <section className="section">
        <Step n="01" title="Before: was there a warning?"
          right={d.warning.warned ? <Chip status="good">Warned {d.warning.lead_min} min ahead</Chip> : <Chip status="warning">No warning in the last 15 minutes</Chip>} />
        <p className="callout">{d.warning.message}</p>
        <RiskTrajectory series={d.series} failMinute={d.fail_minute} recoverMinute={d.recover_minute} />
      </section>

      <section className="section">
        <Step n="02" title="The signals behind it" />
        <MetricMultiples series={d.series} failMinute={d.fail_minute} />
        <EventStrip events={d.events} failMinute={d.fail_minute} from={from} to={to} />
      </section>

      <section className="section grid-2" style={{ alignItems: "start" }}>
        <div style={{ display: "grid", gap: 16 }}>
          <Step n="03" title="Why it went down" />
          <CauseBars ranked={d.diagnosis.ranked} truth={d.true_cause} />
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Evidence for {top.label}</h3>
            {d.diagnosis.evidence.length
              ? <ul className="evidence">{d.diagnosis.evidence.map((e) => <li key={e}>{e}</li>)}</ul>
              : <p className="ink-2">No strong single signal. Failures like this give little warning.</p>}
          </div>
        </div>
        <div style={{ display: "grid", gap: 16 }}>
          <Step n="04" title="What to do" />
          <div className="card" style={{ display: "grid", gap: 16 }}>
            <h3>Recovery plan</h3>
            <ol className="steps">{d.plan.steps.map((s) => <li key={s}><span>{s.charAt(0).toUpperCase() + s.slice(1)}</span></li>)}</ol>
            <p className={d.plan.sla_breach ? "callout critical" : "callout"}>{d.plan.message}</p>
            <p className="note">Playbook minutes are assumptions; restore time comes from the {d.platform} restore model.</p>
          </div>
        </div>
      </section>
    </>
  );
}
