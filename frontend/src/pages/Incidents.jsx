import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { get } from "../api";
import { clock, pct } from "../format";
import { axisProps, useColors } from "../theme";
import { Chip, ErrorBox, Icon, Key, Kpi, Frame, Loading, PageHead, TooltipBox } from "../ui";

export default function Incidents() {
  const [list, setList] = useState(null);
  const [err, setErr] = useState(null);
  const [cause, setCause] = useState("All causes");
  const [showAll, setShowAll] = useState(false);
  const LIMIT = 25;
  const navigate = useNavigate();
  useEffect(() => { get("/api/incidents").then(setList).catch((e) => setErr(e.message)); }, []);
  const causes = useMemo(() => (list ? [...new Set(list.map((i) => i.true_cause))].sort() : []), [list]);
  if (err) return <><Head /><ErrorBox>{err}</ErrorBox></>;
  if (!list) return <><Head /><Loading height={420} /></>;
  const warned = list.filter((i) => i.warned);
  const correct = list.filter((i) => i.predicted_cause === i.true_cause);
  const leads = warned.map((i) => i.lead_min).sort((a, b) => a - b);
  const median = leads[Math.floor(leads.length / 2)];
  const rows = cause === "All causes" ? list : list.filter((i) => i.true_cause === cause);
  return (
    <>
      <Head />
      <section className="section">
        <div className="kpis">
          <Kpi icon="alert" label="Outages" value={list.length} sub="On 60 held-out VMs over two days" />
          <Kpi icon="zap" label="Warned in time" value={`${warned.length} of ${list.length}`} sub="Risk reached Elevated in the 15 min before" highlight />
          <Kpi icon="clock" label="Median warning" value={`${median} min`} sub="Before the VM went down" />
          <Kpi icon="target" label="Cause identified" value={pct(correct.length / list.length)} sub={`${correct.length} of ${list.length} ranked first correctly`} />
        </div>
        <div className="grid-wide">
          <ByCause list={list} />
          <LeadTimes leads={leads} median={median} />
        </div>
      </section>

      <section className="section">
        <div className="card flush">
          <div className="card-head" style={{ padding: "18px 22px", flexWrap: "wrap", alignItems: "center" }}>
            <div><h3>Every outage on held-out VMs</h3><div className="sub">Open one to see the warning, the signals, the diagnosis and the plan.</div></div>
            <select value={cause} onChange={(e) => { setCause(e.target.value); setShowAll(false); }} style={{ width: 230 }} aria-label="Filter by cause">
              <option>All causes</option>{causes.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>When</th><th>VM</th><th>Simulated cause</th><th>Diagnosed as</th><th>Warning</th><th aria-label="Open" /></tr></thead>
              <tbody>
                {(showAll ? rows : rows.slice(0, LIMIT)).map((i) => (
                  <tr key={i.incident_id} className="clickable" onClick={() => navigate(`/incidents/${i.incident_id}`)}
                    tabIndex={0} onKeyDown={(e) => e.key === "Enter" && navigate(`/incidents/${i.incident_id}`)}>
                    <td className="num">{clock(i.fail_minute)}</td>
                    <td><span className="mono">{i.vm_id}</span> <span className="muted">{i.platform} · {i.tier}</span></td>
                    <td>{i.true_cause}</td>
                    <td>{i.predicted_cause === i.true_cause
                      ? <Chip status="good">{i.predicted_cause} · {pct(i.confidence)}</Chip>
                      : <Chip status="warning">{i.predicted_cause} · {pct(i.confidence)}</Chip>}</td>
                    <td>{i.warned ? <Chip status="good">{i.lead_min} min ahead</Chip> : <Chip status="neutral">none</Chip>}</td>
                    <td className="muted" style={{ width: 28 }}><Icon name="right" size={15} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > LIMIT && (
            <div style={{ padding: "14px 22px", borderTop: "1px solid var(--border)" }}>
              <button className="btn-quiet" onClick={() => setShowAll((v) => !v)}>
                {showAll ? `Show the first ${LIMIT}` : `Show all ${rows.length} outages`}
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

// Two percentages on one 0–100% axis, grouped per cause.
function ByCause({ list }) {
  const c = useColors();
  const data = [...new Set(list.map((i) => i.true_cause))].map((cause) => {
    const g = list.filter((i) => i.true_cause === cause);
    return { cause, n: g.length, warned: g.filter((i) => i.warned).length / g.length,
      identified: g.filter((i) => i.predicted_cause === i.true_cause).length / g.length };
  }).sort((a, b) => b.warned - a.warned);
  return (
    <Frame
      title="By cause"
      sub="Host failures give no warning signs, so none were caught early; every cause is still diagnosed afterwards"
      legend={<><Key color={c["series-1"]}>Warned in time</Key><Key color={c["series-2"]}>Cause identified</Key></>}
      table={{ columns: [{ key: "cause", label: "Cause" }, { key: "n", label: "Outages", num: true },
        { key: "warned", label: "Warned in time", num: true, fmt: (v) => pct(v) }, { key: "identified", label: "Cause identified", num: true, fmt: (v) => pct(v) }], rows: data }}
    >
      <ResponsiveContainer width="100%" height={270}>
        <BarChart data={data} margin={{ top: 20, right: 8, bottom: 0, left: 0 }} barGap={3} barCategoryGap="26%">
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="cause" {...axisProps(c)} interval={0} height={48}
            tick={({ x, y, payload }) => {
              const words = payload.value.split(" ");
              const half = Math.ceil(words.length / 2);
              return (
                <g transform={`translate(${x},${y})`}>
                  <text y={10} textAnchor="middle" fill={c.muted} fontSize={11}>{words.slice(0, half).join(" ")}</text>
                  <text y={24} textAnchor="middle" fill={c.muted} fontSize={11}>{words.slice(half).join(" ")}</text>
                </g>
              );
            }} />
          <YAxis domain={[0, 1]} tickFormatter={(v) => pct(v)} {...axisProps(c)} axisLine={false} width={44} />
          <Bar dataKey="warned" fill={c["series-1"]} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false}>
            <LabelList dataKey="warned" position="top" formatter={(v) => pct(v)} fill={c["ink-2"]} fontSize={11} />
          </Bar>
          <Bar dataKey="identified" fill={c["series-2"]} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
          <Tooltip cursor={{ fill: "rgba(255,255,255,0.03)" }} content={({ active, payload, label }) => active && payload?.length ? (
            <TooltipBox title={`${label} · ${payload[0].payload.n} outages`} rows={[
              { label: "Warned in time", value: pct(payload[0].payload.warned), color: c["series-1"] },
              { label: "Cause identified", value: pct(payload[0].payload.identified), color: c["series-2"] }]} />
          ) : null} />
        </BarChart>
      </ResponsiveContainer>
    </Frame>
  );
}

// Histogram of warning lead time: how many minutes before the failure risk first reached Elevated.
function LeadTimes({ leads, median }) {
  const c = useColors();
  const data = Array.from({ length: 15 }, (_, i) => ({ min: i + 1, n: leads.filter((l) => l === i + 1).length }));
  return (
    <Frame
      title="How early the warning came"
      sub={`Minutes of notice before each of the ${leads.length} warned outages`}
      legend={<><Key color={c.accent}>Outages</Key><Key color={c["ink-2"]} dash>Median · {median} min</Key></>}
      table={{ columns: [{ key: "min", label: "Minutes of warning", num: true }, { key: "n", label: "Outages", num: true }], rows: data }}
    >
      <ResponsiveContainer width="100%" height={270}>
        <BarChart data={data} margin={{ top: 20, right: 8, bottom: 0, left: 0 }} barCategoryGap={2}>
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="min" {...axisProps(c)} interval={1} height={36}
            label={{ value: "minutes before failure", position: "insideBottom", offset: 0, fill: c.muted, fontSize: 11 }} />
          <YAxis {...axisProps(c)} axisLine={false} allowDecimals={false} width={32} />
          <Bar dataKey="n" fill={c.accent} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          <ReferenceLine x={median} stroke={c["ink-2"]} strokeDasharray="4 4" />
          <Tooltip cursor={{ fill: "rgba(255,255,255,0.03)" }} content={({ active, payload }) => active && payload?.length ? (
            <TooltipBox title={`${payload[0].payload.min} min of warning`} rows={[{ label: "Outages", value: payload[0].value, color: c.accent }]} />
          ) : null} />
        </BarChart>
      </ResponsiveContainer>
    </Frame>
  );
}

const Head = () => (
  <PageHead
    eyebrow={<><Icon name="alert" size={13} />Incidents</>}
    title="Was it predicted, and was the cause found?"
    sub="Every outage on the 60 VMs the models never trained on."
  />
);
