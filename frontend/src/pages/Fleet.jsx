import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { get } from "../api";
import FleetTimeline from "../charts/FleetTimeline";
import { clock, minutes, pct } from "../format";
import { useLive, useWorkload } from "../state";
import { Chip, ErrorBox, Icon, Kpi, Loading, PageHead, bandStatus, severityStatus } from "../ui";

export default function Fleet() {
  const { sla_min = 240 } = useWorkload();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [overview, setOverview] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => { get("/api/fleet/overview").then(setOverview).catch((e) => setErr(e.message)); }, []);

  // Default to the busiest moment so the page opens on something worth looking at.
  const busiest = useMemo(() => overview?.timeline.reduce((a, r) =>
    (r.down * 3 + r.high * 2 + r.elevated > a.down * 3 + a.high * 2 + a.elevated ? r : a)).minute, [overview]);
  const minute = params.get("t") != null ? Number(params.get("t")) : busiest;
  const triage = useLive(() => (minute == null ? Promise.resolve(null)
    : get(`/api/fleet/triage?minute=${minute}&sla_min=${sla_min}`)), [minute, sla_min], 0);

  if (err) return <><Head /><ErrorBox>{err}</ErrorBox></>;
  if (!overview || minute == null) return <><Head /><Loading height={420} /></>;
  const rows = triage.data?.rows || [];
  const down = rows.filter((r) => r.status === "Down").length;
  const step = (d) => setParams({ t: Math.min(overview.minutes - 1, Math.max(0, minute + d)) });
  return (
    <>
      <Head />
      <section className="section">
        <div className="kpis">
          <Kpi icon="server" label="Monitored VMs" value={overview.vms} sub="Held out: the models never trained on them" />
          <Kpi icon="alert" label="Down now" value={down} sub={`At ${clock(minute)}`} highlight={down > 0} />
          <Kpi icon="activity" label="At risk now" value={rows.length - down} sub="Elevated or high failure risk" />
          <Kpi icon="clock" label="Outages in replay" value={overview.incidents.length} sub="Over two simulated days" />
        </div>
        <FleetTimeline timeline={overview.timeline} vms={overview.vms} selected={minute} onSelect={(m) => setParams({ t: m })} />
      </section>

      <section className="section">
        <div className="card flush">
          <div className="card-head" style={{ padding: "18px 22px", flexWrap: "wrap", alignItems: "center" }}>
            <div>
              <h3>Needs attention at {clock(minute)}</h3>
              <div className="sub">{rows.length ? `${down} down, ${rows.length - down} at risk. Highest priority first: severity, then tier × time to recover.` : "Every VM is up and at low risk."}</div>
            </div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <button className="btn icon" onClick={() => step(-10)} aria-label="10 minutes earlier"><Icon name="left" size={15} /></button>
              <span className="pill num" style={{ minWidth: 112, justifyContent: "center", color: "var(--ink)" }}>{clock(minute)}</span>
              <button className="btn icon" onClick={() => step(10)} aria-label="10 minutes later"><Icon name="right" size={15} /></button>
            </div>
          </div>
          {triage.err && <div style={{ padding: "0 22px 18px" }}><ErrorBox>{triage.err}</ErrorBox></div>}
          {rows.length > 0 && (
            <div className={`table-wrap ${triage.loading ? "stale" : ""}`}>
              <table>
                <thead><tr><th>Severity</th><th>VM</th><th>Tier</th><th>State</th><th>Likely cause</th><th className="n">ETA</th><th>First step</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.vm_id} className={r.incident_id ? "clickable" : ""}
                      onClick={() => r.incident_id && navigate(`/incidents/${r.incident_id}`)}>
                      <td><Chip status={severityStatus(r.severity)}>{r.severity}</Chip></td>
                      <td><span className="mono">{r.vm_id}</span><div className="muted" style={{ fontSize: 12 }}>{r.platform}</div></td>
                      <td style={{ textTransform: "capitalize" }}>{r.tier}</td>
                      <td><Chip status={bandStatus(r.status)}>{r.status === "Down" ? "Down" : `${r.status} ${pct(r.probability)}`}</Chip></td>
                      <td>{r.likely_cause || <span className="muted">not down yet</span>}</td>
                      <td className="n">{minutes(r.eta_p50_min)}<div className="muted" style={{ fontSize: 12 }}>P90 {minutes(r.eta_p90_min)}</div></td>
                      <td style={{ maxWidth: 320 }}>{r.next_step}{r.incident_id && <div><Link to={`/incidents/${r.incident_id}`} onClick={(e) => e.stopPropagation()}>Open incident →</Link></div>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

const Head = () => (
  <PageHead
    eyebrow={<><Icon name="server" size={13} />Fleet monitor</>}
    title="Who needs attention right now?"
    sub="Failure risk for every VM, minute by minute, across a two-day replay. A VM turns amber when the model expects a failure within 15 minutes."
  />
);
