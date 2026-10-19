import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import { get } from "../api";
import { minutes, pct } from "../format";
import { axisProps, useColors } from "../theme";
import { ErrorBox, Frame, Icon, Key, Kpi, Loading, PageHead, TooltipBox } from "../ui";

const ALGOS = ["Gradient Boosting", "LightGBM", "XGBoost", "CatBoost"];

export default function Models() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [platform, setPlatform] = useState("aws");
  useEffect(() => { get("/api/models").then(setD).catch((e) => setErr(e.message)); }, []);
  if (err) return <><Head /><ErrorBox>{err}</ErrorBox></>;
  if (!d) return <><Head /><Loading height={420} /></>;
  const platforms = ["AWS", "Azure", "VMware"];
  const best = platforms.map((p) => {
    const rows = d.comparison.filter((r) => r.platform === p);
    const lib = rows.filter((r) => ALGOS.includes(r.algorithm)).reduce((a, b) => (b.mae_min < a.mae_min ? b : a));
    return { lib, gain: rows.find((r) => r.algorithm === "Physics formula").mae_min / lib.mae_min };
  });
  const winners = [...new Set(best.map((b) => b.lib.algorithm))];
  const gains = best.map((b) => b.gain);
  const fr = d.failure_risk;
  return (
    <>
      <Head />
      <section className="section">
        <div className="kpis">
          <Kpi icon="target" label="Best restore model" value={winners.join(" / ")} sub={winners.length === 1 ? "Lowest error on all 3 platforms" : "Lowest error per platform"} highlight />
          <Kpi icon="cpu" label="Error vs physics" value={`${Math.round(Math.min(...gains))}–${Math.round(Math.max(...gains))}× smaller`} sub="Than the size ÷ throughput formula" />
          <Kpi icon="zap" label="Failures warned" value={fr.at_elevated.failures_caught} sub={`Median ${fr.at_elevated.median_lead_min} min ahead`} />
          <Kpi icon="shield" label="Root cause accuracy" value={pct(d.root_cause.held_out_vms.accuracy, 1)} sub={`Top 2: ${pct(d.root_cause.held_out_vms.top2_accuracy)} on held-out VMs`} />
        </div>
      </section>

      <section className="section">
        <div className="section-head"><div><h2>Restore time: four libraries, same data</h2>
          <p>Average error on restores the model did not train on (5-fold cross-validation). Lower is better.</p></div></div>
        <div className="grid-3">{platforms.map((p) => <Comparison key={p} platform={p} rows={d.comparison.filter((r) => r.platform === p)} />)}</div>
      </section>

      <section className="section">
        <div className="section-head">
          <div><h2>How close the saved model gets</h2><p>Every restore record, predicted without seeing it.</p></div>
          <div className="segmented" role="group" aria-label="Platform" style={{ minWidth: 260 }}>
            {Object.entries(d.restore).map(([p, r]) => <button key={p} aria-pressed={p === platform} onClick={() => setPlatform(p)}>{r.name}</button>)}
          </div>
        </div>
        <div className="grid-wide">
          <ActualVsPredicted r={d.restore[platform]} />
          <Importance r={d.restore[platform]} />
        </div>
      </section>

      <section className="section">
        <div className="section-head"><div><h2>Failure warning (A)</h2>
          <p>On {fr.test_vms} held-out VMs, {fr.test_minutes.toLocaleString()} VM-minutes, {pct(fr.positive_rate, 1)} of them in the 15 minutes before a failure.</p></div></div>
        <div className="grid-2">
          <PrAuc fr={fr} />
          <Thresholds fr={fr} />
        </div>
      </section>

      <section className="section">
        <div className="section-head"><div><h2>Root cause (B)</h2>
          <p>{pct(d.root_cause.held_out_vms.accuracy, 1)} of {d.root_cause.test_incidents} held-out outages ranked first correctly; the right cause was always in the top two. Synthetic logs make this easier than real ones.</p></div></div>
        <Confusion matrix={d.confusion} causes={d.causes} />
      </section>
    </>
  );
}

function Comparison({ platform, rows }) {
  const c = useColors();
  const physics = rows.find((r) => r.algorithm === "Physics formula");
  const data = ALGOS.map((a) => rows.find((r) => r.algorithm === a)).filter(Boolean);
  const best = Math.min(...data.map((r) => r.mae_min));
  return (
    <Frame title={platform} sub={`Physics formula: ${physics.mae_min.toFixed(0)} min error`}
      table={{ columns: [{ key: "algorithm", label: "Library" }, { key: "mae_min", label: "Error (min)", num: true, fmt: (v) => v.toFixed(1) },
        { key: "r2", label: "R²", num: true, fmt: (v) => v.toFixed(3) }], rows: [...data, physics] }}>
      <ResponsiveContainer width="100%" height={190}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 44, bottom: 0, left: 0 }} barCategoryGap={8}>
          <XAxis type="number" hide domain={[0, "dataMax"]} />
          <YAxis type="category" dataKey="algorithm" {...axisProps(c)} axisLine={false} width={124} tick={{ fill: c["ink-2"], fontSize: 12 }} />
          <Bar dataKey="mae_min" radius={[0, 5, 5, 0]} maxBarSize={20} isAnimationActive={false} background={{ fill: c["surface-2"], radius: 5 }}>
            {data.map((r) => <Cell key={r.algorithm} fill={r.mae_min === best ? c.accent : c["mark-muted"]} />)}
            <LabelList dataKey="mae_min" position="right" formatter={(v) => v.toFixed(1)} fill={c.ink} fontSize={12} fontWeight={600} />
          </Bar>
          <Tooltip cursor={false} content={({ active, payload }) => active && payload?.length ? (
            <TooltipBox title={payload[0].payload.algorithm} rows={[{ label: "Error", value: `${payload[0].value.toFixed(1)} min` }, { label: "R²", value: payload[0].payload.r2.toFixed(3) }]} />
          ) : null} />
        </BarChart>
      </ResponsiveContainer>
    </Frame>
  );
}

function ActualVsPredicted({ r }) {
  const c = useColors();
  const normal = r.points.filter((p) => !p.flagged);
  const flagged = r.points.filter((p) => p.flagged);
  const lo = Math.min(...r.points.map((p) => Math.min(p.actual, p.expected)));
  const hi = Math.max(...r.points.map((p) => Math.max(p.actual, p.expected)));
  const ticks = [1, 3, 10, 30, 100, 300, 1000, 3000, 10000].filter((t) => t >= lo * 0.8 && t <= hi * 1.2);
  return (
    <Frame title="Predicted vs actual" sub={`On the diagonal = perfect. ${r.flagged_count} restores ran unusually long or short for their settings.`}
      legend={<><Key color={c["mark-muted"]}>Restore</Key><Key color={c.accent}>Unusual (flagged)</Key><Key color={c["ink-2"]} dash>Perfect prediction</Key></>}
      table={{ columns: [{ key: "id", label: "ID" }, { key: "actual", label: "Actual (min)", num: true, fmt: (v) => v.toFixed(1) },
        { key: "expected", label: "Predicted (min)", num: true, fmt: (v) => v.toFixed(1) }], rows: flagged }}>
      <ResponsiveContainer width="100%" height={340}>
        <ScatterChart margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
          <CartesianGrid stroke={c.grid} />
          <XAxis type="number" dataKey="expected" scale="log" domain={[lo * 0.8, hi * 1.2]} ticks={ticks} tickFormatter={(v) => minutes(v)} {...axisProps(c)} name="Predicted"
            label={{ value: "Predicted", position: "insideBottomRight", offset: -4, fill: c.muted, fontSize: 11 }} />
          <YAxis type="number" dataKey="actual" scale="log" domain={[lo * 0.8, hi * 1.2]} ticks={ticks} tickFormatter={(v) => minutes(v)} {...axisProps(c)} axisLine={false} width={60} name="Actual" />
          <ReferenceLine segment={[{ x: lo * 0.8, y: lo * 0.8 }, { x: hi * 1.2, y: hi * 1.2 }]} stroke={c["ink-2"]} strokeDasharray="5 4" strokeWidth={1} />
          <Scatter data={normal} fill={c["mark-muted"]} fillOpacity={0.55} shape="circle" isAnimationActive={false} />
          <Scatter data={flagged} fill={c.accent} stroke={c.surface} strokeWidth={1.5} shape="circle" isAnimationActive={false} />
          <Tooltip cursor={false} content={({ active, payload }) => active && payload?.length ? (
            <TooltipBox title={payload[0].payload.id + (payload[0].payload.flagged ? " · unusual" : "")}
              rows={[{ label: "Actual", value: minutes(payload[0].payload.actual) }, { label: "Predicted", value: minutes(payload[0].payload.expected) }]} />
          ) : null} />
        </ScatterChart>
      </ResponsiveContainer>
    </Frame>
  );
}

function Importance({ r }) {
  const total = r.importance.reduce((a, b) => a + b.value, 0);
  const max = Math.max(...r.importance.map((i) => i.value));
  return (
    <Frame title="What drives restore time" sub={`${r.name}: average effect of each input on the forecast`}
      table={{ columns: [{ key: "label", label: "Input" }, { key: "value", label: "Average effect (log units)", num: true, fmt: (v) => v.toFixed(3) }], rows: r.importance }}>
      <div style={{ display: "grid", gap: 14, paddingTop: 4 }}>
        {r.importance.map((i, k) => (
          <div key={i.input} style={{ display: "grid", gap: 6 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
              <span style={{ color: k === 0 ? "var(--ink)" : "var(--ink-2)" }}>{i.label}</span>
              <b className="num" style={{ color: k === 0 ? "var(--accent)" : "var(--ink-2)" }}>{pct(i.value / total)}</b>
            </div>
            <div style={{ height: 8, borderRadius: 4, background: "var(--surface-3)" }}>
              <div style={{ height: 8, borderRadius: 4, width: `${Math.max((i.value / max) * 100, 0.8)}%`,
                background: k === 0 ? "var(--accent)" : "var(--mark-muted)", boxShadow: k === 0 ? "0 0 12px rgba(250, 204, 21, 0.3)" : "none" }} />
            </div>
          </div>
        ))}
        <p className="note">Share of total effect. Inputs near 0% have no measurable effect in this data.</p>
      </div>
    </Frame>
  );
}

// Precision–recall AUC: the model against a simple baseline and against guessing.
function PrAuc({ fr }) {
  const c = useColors();
  const data = [
    { name: "Guessing", value: fr.positive_rate, fill: c["mark-muted"] },
    { name: "Logistic baseline", value: fr.logistic_baseline.pr_auc, fill: c["mark-muted"] },
    { name: "XGBoost", value: fr.xgboost.pr_auc, fill: c.accent },
  ];
  return (
    <Frame title="Precision–recall AUC" sub="Higher is better. Guessing scores the share of minutes that precede a failure."
      table={{ columns: [{ key: "name", label: "Model" }, { key: "value", label: "PR-AUC", num: true, fmt: (v) => v.toFixed(3) }], rows: data }}>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} margin={{ top: 22, right: 8, bottom: 0, left: 0 }} barCategoryGap="32%">
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="name" {...axisProps(c)} interval={0} tick={{ fill: c["ink-2"], fontSize: 12 }} />
          <YAxis domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]} {...axisProps(c)} axisLine={false} width={40} />
          <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={64} isAnimationActive={false}>
            {data.map((r) => <Cell key={r.name} fill={r.fill} />)}
            <LabelList dataKey="value" position="top" formatter={(v) => v.toFixed(2)} fill={c.ink} fontSize={12} fontWeight={600} />
          </Bar>
          <Tooltip cursor={{ fill: "rgba(255,255,255,0.03)" }} content={({ active, payload }) => active && payload?.length ? (
            <TooltipBox title={payload[0].payload.name} rows={[{ label: "PR-AUC", value: payload[0].value.toFixed(3), color: payload[0].payload.fill }]} />
          ) : null} />
        </BarChart>
      </ResponsiveContainer>
    </Frame>
  );
}

function Thresholds({ fr }) {
  const rows = [["Elevated", fr.at_elevated], ["High", fr.at_high]];
  return (
    <div className="card" style={{ display: "grid", gap: 14, alignContent: "start" }}>
      <div><h3>Where to set the alarm</h3><div className="note" style={{ marginTop: 3 }}>A lower threshold catches more failures earlier, at the cost of more false alarms.</div></div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Alert at</th><th className="n">Failures caught</th><th className="n">Median warning</th><th className="n">False alarms / VM-day</th></tr></thead>
          <tbody>{rows.map(([name, t]) => (
            <tr key={name}>
              <td style={{ whiteSpace: "nowrap" }}><b>{name}</b> <span className="muted">≥ {pct(t.threshold)}</span></td>
              <td className="n">{t.failures_caught} <span className="muted">({pct(t.recall_incidents)})</span></td>
              <td className="n">{t.median_lead_min} min</td>
              <td className="n">{t.false_alert_episodes_per_vm_day.toFixed(2)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="note">The fleet view alerts at Elevated: about one false alarm per VM every {Math.round(1 / fr.at_elevated.false_alert_episodes_per_vm_day * 10) / 10} days.</p>
    </div>
  );
}

// Relative luminance of a hex colour, to pick light or dark text inside a filled cell.
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

function Confusion({ matrix, causes }) {
  const c = useColors();
  const max = Math.max(...matrix.flat());
  const steps = ["seq-100", "seq-250", "seq-400", "seq-550", "seq-700"];
  const shade = (v) => (v === 0 ? c["surface-2"] : c[steps[Math.min(4, Math.floor((v / max) * 4.999))]]);
  const inkOn = (v) => (v && luminance(shade(v)) > 0.25 ? "#0a0a0a" : c.ink);
  return (
    <Frame title="Actual cause (rows) vs diagnosed cause (columns)" sub="Counts of held-out outages. A perfect model fills only the diagonal."
      legend={<span style={{ gap: 4 }}>Fewer {steps.map((s) => <i key={s} className="key-rect" style={{ background: c[s], borderRadius: 2 }} />)} More</span>}
      table={{ columns: [{ key: "label", label: "Actual \\ diagnosed" }, ...causes.map((cs, j) => ({ key: `c${j}`, label: cs.label, num: true }))],
        rows: matrix.map((row, i) => ({ label: causes[i].label, ...Object.fromEntries(row.map((v, j) => [`c${j}`, v])) })) }}>
      <div style={{ overflowX: "auto" }}>
        <div style={{ display: "grid", gridTemplateColumns: `180px repeat(${causes.length}, minmax(62px, 1fr))`, gap: 3, minWidth: 660 }}>
          <span />
          {causes.map((cs) => <span key={cs.cause} className="muted" style={{ fontSize: 11, textAlign: "center", padding: "0 2px 6px" }}>{cs.label}</span>)}
          {matrix.map((row, i) => [
            <span key={`l${i}`} style={{ fontSize: 12.5, alignSelf: "center", color: "var(--ink-2)" }}>{causes[i].label}</span>,
            ...row.map((v, j) => (
              <div key={`${i}-${j}`} title={`${causes[i].label} diagnosed as ${causes[j].label}: ${v}`}
                style={{ background: shade(v), color: inkOn(v), height: 44, display: "grid", placeItems: "center", borderRadius: 6,
                  fontWeight: i === j ? 700 : 500, fontVariantNumeric: "tabular-nums", fontSize: 13,
                  boxShadow: i === j && v ? "inset 0 0 0 1px rgba(255,255,255,0.15)" : "none" }}>{v || ""}</div>
            )),
          ])}
        </div>
      </div>
    </Frame>
  );
}

const Head = () => (
  <PageHead
    eyebrow={<><Icon name="chart" size={13} />Model evidence</>}
    title="How much should you trust the numbers?"
    sub="The evidence behind every number in this app, measured on data the models never saw."
  />
);
