import { useState } from "react";
import { Area, AreaChart, CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { pct, relMinutes } from "../format";
import { Fade, axisProps, useColors, useGradientId } from "../theme";
import { Frame, Key, TooltipBox } from "../ui";

const relTick = (v) => (v === 0 ? "failure" : `${v > 0 ? "+" : ""}${v}`);

// A: probability of failure within 15 minutes, as the failure approaches.
export function RiskTrajectory({ series, failMinute, recoverMinute }) {
  const c = useColors();
  const id = useGradientId();
  const data = series.map((r) => ({ t: r.minute - failMinute, risk: r.risk }));
  const start = data[0].t, end = data[data.length - 1].t;
  return (
    <Frame
      title="Failure risk before the outage"
      sub="Probability of failing within the next 15 minutes, recomputed every minute from telemetry up to that minute"
      legend={<><Key color={c.accent} line>Failure risk</Key><Key color="rgba(250, 204, 21, 0.25)">15-min warning window</Key>
        <Key color={c["ink-2"]} dash>Elevated 20% · High 50%</Key><Key color={c.critical} line>Failure</Key></>}
      table={{ columns: [{ key: "t", label: "Minutes from failure", fmt: relMinutes }, { key: "risk", label: "Risk", num: true, fmt: (v) => pct(v, 1) }],
        rows: data.filter((r) => r.t >= -30 && r.t < 0) }}
    >
      <ResponsiveContainer width="100%" height={270}>
        <ComposedChart data={data} margin={{ top: 14, right: 20, bottom: 0, left: 0 }}>
          <defs><Fade id={id} color={c.accent} from={0.4} to={0} /></defs>
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="t" type="number" domain={["dataMin", "dataMax"]} tickFormatter={relTick} {...axisProps(c)} />
          <YAxis domain={[0, 1]} ticks={[0, 0.2, 0.5, 1]} tickFormatter={(v) => pct(v)} {...axisProps(c)} axisLine={false} width={44} />
          <ReferenceArea x1={Math.max(-15, start)} x2={0} fill={c.accent} fillOpacity={0.07} />
          <ReferenceArea x1={0} x2={Math.min(recoverMinute - failMinute, end)} fill={c["surface-3"]} fillOpacity={0.8}
            label={{ value: "down", position: "insideTop", fill: c.muted, fontSize: 11 }} />
          <ReferenceLine y={0.5} stroke={c["ink-2"]} strokeDasharray="4 4" label={{ value: "High", position: "insideTopLeft", fill: c["ink-2"], fontSize: 11 }} />
          <ReferenceLine y={0.2} stroke={c["ink-2"]} strokeDasharray="4 4" label={{ value: "Elevated", position: "insideTopLeft", fill: c["ink-2"], fontSize: 11 }} />
          <Area dataKey="risk" stroke="none" fill={`url(#${id})`} isAnimationActive={false} connectNulls={false} />
          <Line dataKey="risk" stroke={c.accent} strokeWidth={2.5} dot={false} isAnimationActive={false} connectNulls={false}
            activeDot={{ r: 5, fill: c.accent, stroke: c.surface, strokeWidth: 2 }} />
          <ReferenceLine x={0} stroke={c.critical} strokeWidth={2} />
          <Tooltip cursor={{ stroke: c["ink-2"], strokeDasharray: "3 3" }} content={({ active, payload, label }) => active && payload?.length ? (
            <TooltipBox title={relMinutes(label)} rows={[{ label: "Risk", value: payload[0].payload.risk == null ? "down" : pct(payload[0].payload.risk, 1), color: c.accent }]} />
          ) : null} />
        </ComposedChart>
      </ResponsiveContainer>
    </Frame>
  );
}

const METRICS = [
  ["cpu_pct", "CPU", "%"], ["mem_pct", "Memory", "%"], ["disk_latency_ms", "Disk latency", " ms"],
  ["disk_free_pct", "Free disk", "%"], ["net_err_per_min", "Network errors", "/min"],
];

// Small multiples: same time axis, each metric on its own scale, never two scales on one plot.
export function MetricMultiples({ series, failMinute }) {
  const c = useColors();
  const id = useGradientId();
  const data = series.map((r) => ({ ...r, t: r.minute - failMinute }));
  const last = (key) => [...data].reverse().find((r) => r.t < 0 && r[key] != null)?.[key];
  return (
    <Frame
      title="What the VM's metrics did"
      sub="Same time axis for each metric; the red line is the failure, the gap is the outage"
      table={{ columns: [{ key: "t", label: "Minutes from failure", fmt: relMinutes },
        ...METRICS.map(([k, l]) => ({ key: k, label: l, num: true, fmt: (v) => (v == null ? "–" : v.toFixed(1)) }))],
        rows: data.filter((r) => r.t % 5 === 0) }}
    >
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
        {METRICS.map(([key, label, unit]) => (
          <div key={key} style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 10, padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ fontSize: 12, color: "var(--ink-2)", fontWeight: 500 }}>{label}</span>
              <span className="num" style={{ fontSize: 13, fontWeight: 600 }}>{last(key)?.toFixed(1) ?? "–"}<span className="muted" style={{ fontWeight: 400 }}>{unit}</span></span>
            </div>
            <span className="note" style={{ fontSize: 11 }}>just before failure</span>
            <ResponsiveContainer width="100%" height={96}>
              <AreaChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: 0 }} syncId="metrics">
                <defs><Fade id={`${id}${key}`} color={c.accent} from={0.3} to={0} /></defs>
                <CartesianGrid stroke={c.grid} vertical={false} />
                <XAxis dataKey="t" type="number" domain={["dataMin", "dataMax"]} tickFormatter={relTick} {...axisProps(c)} tick={{ fill: c.muted, fontSize: 10 }} />
                <YAxis {...axisProps(c)} axisLine={false} width={34} tick={{ fill: c.muted, fontSize: 10 }} tickCount={3} />
                <ReferenceLine x={0} stroke={c.critical} strokeWidth={1.5} />
                <Area dataKey={key} stroke={c.accent} strokeWidth={1.75} fill={`url(#${id}${key})`} dot={false} isAnimationActive={false} connectNulls={false} />
                <Tooltip cursor={{ stroke: c["ink-2"], strokeDasharray: "3 3" }} content={({ active, payload, label: t }) => active && payload?.length ? (
                  <TooltipBox title={relMinutes(t)} rows={[{ label, value: payload[0].value == null ? "down" : `${payload[0].value.toFixed(1)}${unit}`, color: c.accent }]} />
                ) : null} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ))}
      </div>
    </Frame>
  );
}

// Log and platform events as a strip: one row per kind of event, one dot per occurrence.
export function EventStrip({ events, failMinute, from, to }) {
  const [hover, setHover] = useState(null);
  const kinds = [...new Set(events.map((e) => e.label))];
  const W = 1000, rowH = 24, left = 200, H = Math.max(1, kinds.length) * rowH + 22;
  const x = (m) => left + ((m - from) / (to - from)) * (W - left - 10);
  return (
    <Frame
      title="Log and platform events"
      sub={events.length ? `${events.length} events between ${relMinutes(from - failMinute)} and ${relMinutes(to - failMinute)}` : "No events in this window"}
      table={{ columns: [{ key: "t", label: "Minutes from failure", fmt: relMinutes }, { key: "label", label: "Event" }, { key: "source", label: "Source" }, { key: "message", label: "Message" }],
        rows: events.map((e) => ({ ...e, t: e.minute - failMinute })) }}
    >
      {kinds.length > 0 && (
        <div style={{ position: "relative", overflowX: "auto" }}>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Event timeline" style={{ display: "block", minWidth: 640 }}>
            {kinds.map((k, i) => (
              <g key={k}>
                {i % 2 === 0 && <rect x={left} y={i * rowH} width={W - left - 10} height={rowH} fill="rgba(255,255,255,0.02)" />}
                <text x={0} y={i * rowH + 16} fontSize="12" fill="var(--ink-2)">{k}</text>
                <line x1={left} x2={W - 10} y1={i * rowH + 12} y2={i * rowH + 12} stroke="var(--grid)" />
              </g>
            ))}
            <line x1={x(failMinute)} x2={x(failMinute)} y1={0} y2={H - 18} stroke="var(--critical)" strokeWidth="2" />
            <text x={x(failMinute)} y={H - 4} fontSize="11" textAnchor="middle" fill="var(--muted)">failure</text>
            {events.map((e, j) => (
              <circle key={j} cx={x(e.minute)} cy={kinds.indexOf(e.label) * rowH + 12} r={hover === j ? 7 : 5}
                fill="var(--accent)" stroke="var(--surface)" strokeWidth="2"
                onMouseEnter={() => setHover(j)} onMouseLeave={() => setHover(null)} style={{ cursor: "default" }} />
            ))}
          </svg>
          {hover != null && (
            <div style={{ position: "absolute", top: 0, right: 0 }}>
              <TooltipBox title={relMinutes(events[hover].minute - failMinute)} rows={[{ label: events[hover].message, value: events[hover].source }]} />
            </div>
          )}
        </div>
      )}
    </Frame>
  );
}

// B: ranked causes. Emphasis: the top cause in colour, the rest recede.
export function CauseBars({ ranked, truth }) {
  return (
    <Frame
      title="Likely cause"
      sub="Probability of each cause, from the hour of telemetry before the outage"
      legend={<><Key color="var(--accent)">Most likely</Key><Key color="var(--mark-muted)">Other causes</Key></>}
      table={{ columns: [{ key: "label", label: "Cause" }, { key: "probability", label: "Probability", num: true, fmt: (v) => pct(v, 1) }], rows: ranked }}
    >
      <div style={{ display: "grid", gap: 10 }}>
        {ranked.map((r, i) => (
          <div key={r.cause} style={{ display: "grid", gridTemplateColumns: "minmax(150px, 40%) 1fr 52px", gap: 12, alignItems: "center" }}>
            <span style={{ fontSize: 13, color: i === 0 ? "var(--ink)" : "var(--ink-2)" }}>
              {r.label}{r.label === truth && <span className="muted"> · actual</span>}
            </span>
            <div style={{ height: 10, borderRadius: 5, background: "var(--surface-3)" }}>
              <div style={{ height: 10, width: `${Math.max(r.probability * 100, 0.8)}%`, borderRadius: 5,
                background: i === 0 ? "var(--accent)" : "var(--mark-muted)", boxShadow: i === 0 ? "0 0 14px rgba(250, 204, 21, 0.3)" : "none" }} />
            </div>
            <span className="num" style={{ textAlign: "right", fontWeight: i === 0 ? 700 : 400, color: i === 0 ? "var(--accent)" : "var(--ink-2)" }}>{pct(r.probability)}</span>
          </div>
        ))}
      </div>
    </Frame>
  );
}
