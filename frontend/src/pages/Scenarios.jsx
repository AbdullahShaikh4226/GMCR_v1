import { useState } from "react";
import { Link, NavLink, Route, Routes } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { post } from "../api";
import { minutes, money, pct } from "../format";
import { useLive, useWorkload } from "../state";
import { axisProps, useColors } from "../theme";
import { Chip, ErrorBox, Frame, Icon, Key, Kpi, Loading, PageHead, TooltipBox } from "../ui";

export default function Scenarios() {
  const w = useWorkload();
  return (
    <>
      <PageHead
        eyebrow={<><Icon name="layers" size={13} />Scenarios</>}
        title="Stress-test the recovery"
        sub="A whole application stack, an unstable network, or the same restore on a different cloud."
      />
      <nav className="tabs" aria-label="Scenarios">
        <NavLink to="/scenarios" end><Icon name="layers" size={14} />Application stack</NavLink>
        <NavLink to="/scenarios/chaos"><Icon name="activity" size={14} />Unstable network</NavLink>
        <NavLink to="/scenarios/clouds"><Icon name="server" size={14} />Compare clouds</NavLink>
      </nav>
      {!w.ready ? <Loading height={420} /> : (
        <Routes>
          <Route index element={<CriticalPath />} />
          <Route path="chaos" element={<Chaos />} />
          <Route path="clouds" element={<Clouds />} />
        </Routes>
      )}
    </>
  );
}

function UsingWorkload() {
  const w = useWorkload();
  const name = w.meta.platforms[w.platform].name;
  const parts = Object.entries(w.workload).map(([k, v]) => (k === "VM_Size_GB" ? `${v} GB` : String(v)));
  return (
    <div className="pill" style={{ justifySelf: "start", whiteSpace: "normal", padding: "7px 14px" }}>
      <Icon name="cpu" size={14} />
      <span>Using <b style={{ color: "var(--ink)" }}>{name}</b> · {parts.join(" · ")} · {w.incident} · SLA {w.sla_min} min</span>
      <Link to="/">Change</Link>
    </div>
  );
}

// Evenly spaced axis ticks for the hand-built timelines.
const quarterTicks = (end) => [0, 0.25, 0.5, 0.75, 1].map((f) => f * end);

function TimeAxis({ end, labelWidth }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: `${labelWidth}px 1fr`, gap: 12 }}>
      <span />
      <div style={{ position: "relative", height: 16 }}>
        {quarterTicks(end).map((t, i) => (
          <span key={i} className="num muted" style={{ position: "absolute", left: `${(t / end) * 100}%`, fontSize: 11, whiteSpace: "nowrap",
            transform: i === 0 ? "none" : i === 4 ? "translateX(-100%)" : "translateX(-50%)" }}>{i === 0 ? "0" : minutes(t)}</span>
        ))}
      </div>
    </div>
  );
}

const GridLines = ({ end }) => quarterTicks(end).slice(1).map((t) => (
  <div key={t} style={{ position: "absolute", left: `${(t / end) * 100}%`, top: 0, bottom: 0, width: 1, background: "var(--grid)" }} />
));

// ---------- application stack ----------

const DEFAULT_TIERS = [
  { tier: "Database", size_gb: null, depends_on: "" },
  { tier: "App server", size_gb: 100, depends_on: "Database" },
  { tier: "Web frontend", size_gb: 50, depends_on: "App server" },
];

function CriticalPath() {
  const w = useWorkload();
  const [tiers, setTiers] = useState(DEFAULT_TIERS);
  const body = { ...w.scenario, tiers };
  const { data: r, err, loading } = useLive(() => post("/api/scenarios/critical-path", body), [JSON.stringify(body)]);
  const update = (i, k, v) => setTiers((t) => t.map((row, j) => (j === i ? { ...row, [k]: v } : row)));
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <UsingWorkload />
      {r && (
        <div className={`kpis ${loading ? "stale" : ""}`}>
          <Kpi icon="clock" label="Application back · P50" value={minutes(r.total_p50_min)} sub="Every tier restored" highlight />
          <Kpi icon="alert" label="Worst case · P90" value={minutes(r.total_p90_min)} sub={r.breach ? `${minutes(r.total_p90_min - w.sla_min)} past the SLA` : "Within the SLA"} />
          <Kpi icon="layers" label="Critical path" value={r.chain.length === 1 ? r.chain[0] : `${r.chain.length} tiers`} sub={r.chain.join(" → ")} />
        </div>
      )}
      <div className="grid-side">
        <div className="card" style={{ display: "grid", gap: 12 }}>
          <div><h3>Tiers</h3>
            <div className="note" style={{ marginTop: 3 }}>A tier starts when the tier it depends on is back. Leave size empty to use the workload's size.</div></div>
          <div style={{ display: "grid", gridTemplateColumns: "1.3fr 0.8fr 1.3fr 24px", gap: 6 }} className="group-label">
            <span>Name</span><span>GB</span><span>Starts</span><span />
          </div>
          {tiers.map((t, i) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "1.3fr 0.8fr 1.3fr 24px", gap: 6, alignItems: "center" }}>
              <input type="text" value={t.tier} aria-label="Tier name" onChange={(e) => update(i, "tier", e.target.value)} />
              <input type="number" min={1} placeholder={`${w.workload.VM_Size_GB}`} value={t.size_gb ?? ""} aria-label="Size in GB"
                onChange={(e) => update(i, "size_gb", e.target.value === "" ? null : Number(e.target.value))} />
              <select value={t.depends_on} aria-label="Depends on" onChange={(e) => update(i, "depends_on", e.target.value)}>
                <option value="">first</option>
                {tiers.filter((o) => o.tier !== t.tier && o.tier).map((o) => <option key={o.tier} value={o.tier}>after {o.tier}</option>)}
              </select>
              <button className="btn-quiet" style={{ fontSize: 18, color: "var(--muted)" }} aria-label={`Remove ${t.tier}`} disabled={tiers.length === 1}
                onClick={() => setTiers((all) => all.filter((_, j) => j !== i).map((o) => (o.depends_on === t.tier ? { ...o, depends_on: "" } : o)))}>×</button>
            </div>
          ))}
          <button className="btn" style={{ justifySelf: "start" }}
            onClick={() => setTiers((t) => [...t, { tier: `Tier ${t.length + 1}`, size_gb: 50, depends_on: "" }])}>+ Add tier</button>
        </div>
        <div className={loading ? "stale" : ""} style={{ minWidth: 0, display: "grid", gap: 12 }}>
          {err && <ErrorBox>{err}</ErrorBox>}
          {r ? <Gantt r={r} sla={w.sla_min} /> : !err && <Loading />}
        </div>
      </div>
    </div>
  );
}

function Gantt({ r, sla }) {
  const rows = r.table;
  const end = Math.max(r.total_p90_min, sla) * 1.2;
  const x = (m) => `${(m / end) * 100}%`;
  return (
    <Frame
      title="When each tier is back (worst case)"
      sub={r.message}
      legend={<><Key color="var(--accent)">On the critical path</Key><Key color="var(--mark-muted)">Runs alongside</Key><Key color="var(--critical)" line>SLA</Key>
        {r.incident_fixed_min > 0 && <Key color="var(--surface-3)">Incident isolation first</Key>}</>}
      table={{ columns: [{ key: "tier", label: "Tier" }, { key: "size_gb", label: "GB", num: true }, { key: "depends_on", label: "After" },
        { key: "start_p90_min", label: "Starts", num: true, fmt: (v) => v.toFixed(0) }, { key: "finish_p90_min", label: "Back at", num: true, fmt: (v) => v.toFixed(0) },
        { key: "critical", label: "Critical", fmt: (v) => (v ? "yes" : "") }], rows }}
    >
      <div style={{ display: "grid", gap: 10 }}>
        {rows.map((t) => (
          <div key={t.tier} style={{ display: "grid", gridTemplateColumns: "120px 1fr", gap: 12, alignItems: "center" }}>
            <span style={{ fontSize: 13, lineHeight: 1.3 }}>{t.tier}<div className="muted" style={{ fontSize: 11.5 }}>{Math.round(t.size_gb)} GB</div></span>
            <div style={{ position: "relative", height: 36 }}>
              <GridLines end={end} />
              {r.incident_fixed_min > 0 && <div style={{ position: "absolute", left: 0, width: x(r.incident_fixed_min), top: 10, height: 16, background: "var(--surface-3)", borderRadius: 5 }} />}
              <div title={`${t.tier}: ${minutes(t.start_p90_min)} → ${minutes(t.finish_p90_min)}`} style={{
                position: "absolute", left: x(t.start_p90_min), width: `max(4px, calc(${x(t.finish_p90_min)} - ${x(t.start_p90_min)} - 2px))`,
                top: 10, height: 16, borderRadius: 5,
                background: t.critical ? "linear-gradient(90deg, var(--seq-550), var(--accent))" : "var(--mark-muted)",
                boxShadow: t.critical ? "0 0 16px rgba(250, 204, 21, 0.25)" : "none" }} />
              <span className="num" style={{ position: "absolute", left: `min(calc(${x(t.finish_p90_min)} + 8px), calc(100% - 52px))`, top: 9, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}>
                {minutes(t.finish_p90_min)}
              </span>
              <div style={{ position: "absolute", left: x(sla), top: -5, bottom: -5, width: 2, marginLeft: -1, background: "var(--critical)" }} />
            </div>
          </div>
        ))}
        <TimeAxis end={end} labelWidth={120} />
        <div style={{ marginTop: 6 }}>
          {r.breach ? <Chip status="critical">Application misses the SLA by {minutes(r.total_p90_min - sla)}</Chip>
            : <Chip status="good">Application back within the SLA</Chip>}
        </div>
      </div>
    </Frame>
  );
}

// ---------- unstable network ----------

function Chaos() {
  const w = useWorkload();
  const c = useColors();
  const [noise, setNoise] = useState(30);
  const body = { ...w.scenario, noise_pct: noise };
  const { data: r, err, loading } = useLive(() => post("/api/scenarios/chaos", body), [JSON.stringify(body)], 120);
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <UsingWorkload />
      <div className="card" style={{ display: "grid", gap: 10, maxWidth: 560 }}>
        <div className="field">
          <label htmlFor="noise" style={{ fontSize: 13.5, color: "var(--ink)" }}>Throughput instability <b className="num accent" style={{ fontSize: 18 }}>{noise}%</b></label>
          <input id="noise" type="range" min={0} max={100} step={5} value={noise} onChange={(e) => setNoise(Number(e.target.value))} />
          <div className="meter-axis"><span>0% · stable</span><span>50%</span><span>100% · chaotic</span></div>
        </div>
        <span className="note">How much transfer speed swings from moment to moment. 0% = the forecast exactly.</span>
      </div>
      {err && <ErrorBox>{err}</ErrorBox>}
      {!r ? !err && <Loading /> : (
        <div className={loading ? "stale" : ""} style={{ display: "grid", gap: 20 }}>
          <div className="kpis">
            <Kpi icon="alert" label="Chance of missing the SLA" value={pct(r.breach_probability)} sub="Of 500 simulated restores" highlight={r.breach_probability > 0} />
            <Kpi icon="clock" label="Median finish" value={minutes(r.median_min)} sub={`Forecast ${minutes(r.nominal_min)}`} />
            <Kpi icon="activity" label="90th percentile" value={minutes(r.p90_min)} sub={`Worst run ${minutes(r.worst_min)}`} />
          </div>
          <Frame
            title="When the restore finishes, across 500 runs"
            sub="Slow moments cost more than fast moments save, so instability always pushes the finish later"
            legend={<><Key color={c.accent}>Within the SLA</Key><Key color={c.critical}>Past the SLA ({w.sla_min} min)</Key></>}
            table={{ columns: [{ key: "from_min", label: "From (min)", num: true, fmt: (v) => v.toFixed(0) }, { key: "to_min", label: "To (min)", num: true, fmt: (v) => v.toFixed(0) },
              { key: "runs", label: "Runs", num: true }], rows: r.histogram }}
          >
            <ResponsiveContainer width="100%" height={290}>
              <BarChart data={r.histogram.map((h) => ({ ...h, mid: (h.from_min + h.to_min) / 2 }))} margin={{ top: 10, right: 16, bottom: 0, left: 0 }} barCategoryGap={2}>
                <CartesianGrid stroke={c.grid} vertical={false} />
                <XAxis dataKey="mid" tickFormatter={(v) => minutes(v)} {...axisProps(c)} interval="preserveStartEnd" minTickGap={40} />
                <YAxis {...axisProps(c)} axisLine={false} allowDecimals={false} width={36} />
                <Bar dataKey="runs" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  {r.histogram.map((h, i) => <Cell key={i} fill={h.from_min >= w.sla_min ? c.critical : c.accent} />)}
                </Bar>
                <Tooltip cursor={{ fill: "rgba(255,255,255,0.03)" }} content={({ active, payload }) => active && payload?.length ? (
                  <TooltipBox title={`${minutes(payload[0].payload.from_min)} – ${minutes(payload[0].payload.to_min)}`}
                    rows={[{ label: "Runs", value: payload[0].value, color: payload[0].payload.from_min >= w.sla_min ? c.critical : c.accent }]} />
                ) : null} />
              </BarChart>
            </ResponsiveContainer>
          </Frame>
        </div>
      )}
    </div>
  );
}

// ---------- compare clouds ----------

function Clouds() {
  const w = useWorkload();
  const [size, setSize] = useState(Number(w.workload.VM_Size_GB) || 500);
  const body = { size_gb: size, sla_min: w.sla_min, cost_per_hour: w.cost_per_hour, incident: w.incident };
  const { data: r, err, loading } = useLive(() => post("/api/scenarios/multi-cloud", body), [JSON.stringify(body)]);
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <div className="card" style={{ display: "flex", gap: 20, alignItems: "flex-end", flexWrap: "wrap" }}>
        <div className="field" style={{ width: 200 }}>
          <label htmlFor="mc-size">VM size (GB)</label>
          <input id="mc-size" type="number" min={1} value={size} onChange={(e) => setSize(Number(e.target.value) || 1)} />
        </div>
        <p className="note" style={{ paddingBottom: 9 }}>Each cloud uses the most common setup in its own data. SLA {w.sla_min} min · {w.incident} · {money(w.cost_per_hour)} per hour down.</p>
      </div>
      {err && <ErrorBox>{err}</ErrorBox>}
      {!r ? !err && <Loading /> : (
        <div className={loading ? "stale" : ""} style={{ display: "grid", gap: 20 }}>
          <div className="grid-wide">
            <RangePlot r={r} sla={w.sla_min} />
            <CostBars r={r} />
          </div>
          <div className="card flush">
            <div className="table-wrap">
              <table>
                <thead><tr><th>Platform</th><th>Most common setup in its data</th><th className="n">Likely</th><th className="n">Worst case</th><th className="n">Downtime cost</th><th>SLA</th></tr></thead>
                <tbody>{r.table.map((t) => (
                  <tr key={t.platform}>
                    <td><b>{t.platform}</b>{t.platform === r.fastest && <div className="accent" style={{ fontSize: 11.5, fontWeight: 600 }}>Fastest</div>}</td>
                    <td className="muted" style={{ fontSize: 12.5 }}>{t.setup}</td>
                    <td className="n">{minutes(t.p50_min)}</td><td className="n">{minutes(t.p90_min)}</td><td className="n">{money(t.downtime_cost_p90)}</td>
                    <td>{t.sla === "met" ? <Chip status="good">met</Chip> : <Chip status="critical">missed</Chip>}{t.extrapolated && <span className="note"> extrapolated</span>}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </div>
          <p className="note">Downtime cost only; cloud list prices are not included.</p>
        </div>
      )}
    </div>
  );
}

function RangePlot({ r, sla }) {
  const end = Math.max(sla, ...r.table.map((t) => t.p90_min)) * 1.15;
  const x = (m) => `${(m / end) * 100}%`;
  return (
    <Frame title="Same restore on each cloud" sub={r.message}
      legend={<><Key color="var(--accent)">Likely (P50) to worst case (P90)</Key><Key color="var(--muted)">Physics formula</Key><Key color="var(--critical)" line>SLA</Key></>}>
      <div style={{ display: "grid", gap: 14 }}>
        {r.table.map((t) => (
          <div key={t.platform} style={{ display: "grid", gridTemplateColumns: "80px 1fr", gap: 12, alignItems: "center" }}>
            <b style={{ color: t.platform === r.fastest ? "var(--accent)" : "var(--ink)" }}>{t.platform}</b>
            <div style={{ position: "relative", height: 40 }}>
              <GridLines end={end} />
              <div style={{ position: "absolute", left: 0, right: 0, top: 19, height: 2, background: "var(--surface-3)" }} />
              <div style={{ position: "absolute", left: x(sla), top: 2, bottom: 2, width: 2, marginLeft: -1, background: "var(--critical)" }} />
              <span title={`Physics ${minutes(t.physics_min)}`} style={{ position: "absolute", left: x(t.physics_min), top: 14, width: 12, height: 12, marginLeft: -6, borderRadius: "50%", border: "2px solid var(--muted)", background: "var(--surface)" }} />
              <div style={{ position: "absolute", left: x(t.p50_min), width: `max(6px, calc(${x(t.p90_min)} - ${x(t.p50_min)}))`, top: 15, height: 10, borderRadius: 5,
                background: "linear-gradient(90deg, var(--accent), rgba(250, 204, 21, 0.45))", boxShadow: "0 0 14px rgba(250, 204, 21, 0.25)" }} />
              <span className="num" style={{ position: "absolute", left: `min(calc(${x(t.p90_min)} + 10px), calc(100% - 110px))`, top: 0, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}>
                {minutes(t.p50_min)} – {minutes(t.p90_min)}
              </span>
            </div>
          </div>
        ))}
        <TimeAxis end={end} labelWidth={80} />
      </div>
    </Frame>
  );
}

function CostBars({ r }) {
  const c = useColors();
  const data = r.table.map((t) => ({ ...t }));
  return (
    <Frame title="Downtime cost, worst case" sub="P90 hours down × cost per hour"
      table={{ columns: [{ key: "platform", label: "Platform" }, { key: "downtime_cost_p90", label: "Cost", num: true, fmt: money }], rows: data }}>
      <ResponsiveContainer width="100%" height={data.length * 56 + 30}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 64, bottom: 0, left: 0 }} barCategoryGap={14}>
          <CartesianGrid stroke={c.grid} horizontal={false} />
          <XAxis type="number" tickFormatter={money} {...axisProps(c)} />
          <YAxis type="category" dataKey="platform" width={68} axisLine={false} tickLine={false} tick={{ fill: c.ink, fontSize: 12.5 }} />
          <Bar dataKey="downtime_cost_p90" radius={[0, 5, 5, 0]} maxBarSize={22} isAnimationActive={false}>
            {data.map((t) => <Cell key={t.platform} fill={t.platform === r.fastest ? c.accent : c["mark-muted"]} />)}
            <LabelList dataKey="downtime_cost_p90" position="right" formatter={money} fill={c.ink} fontSize={12} fontWeight={600} />
          </Bar>
          <Tooltip cursor={{ fill: "rgba(255,255,255,0.03)" }} content={({ active, payload }) => active && payload?.length ? (
            <TooltipBox title={payload[0].payload.platform} rows={[{ label: "Downtime cost (P90)", value: money(payload[0].value) }, { label: "Worst case", value: minutes(payload[0].payload.p90_min) }]} />
          ) : null} />
        </BarChart>
      </ResponsiveContainer>
    </Frame>
  );
}
