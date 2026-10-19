import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { minutes, pct } from "../format";
import { useColors } from "../theme";
import { Frame, TooltipBox } from "../ui";

// Part-to-whole of the likely recovery time. Donut with the total in the centre; the list beside it carries the
// exact values, so a thin slice is never only readable by hovering.
export default function TimeSplit({ breakdown, total }) {
  const c = useColors();
  const parts = [
    { key: "friction", label: "Cloud friction", hint: "what the cloud adds", value: breakdown.friction_min, color: c["series-1"] },
    { key: "physics", label: "Data transfer", hint: "size ÷ throughput", value: breakdown.physics_min, color: c["series-2"] },
    { key: "overhead", label: "Incident overhead", hint: "assumed", value: breakdown.overhead_min, color: c["series-3"] },
  ].filter((p) => p.value > 0.05);
  const sum = parts.reduce((a, p) => a + p.value, 0) || 1;
  return (
    <Frame
      title="Where the time goes"
      sub="Share of the likely recovery time"
      table={{ columns: [{ key: "label", label: "Part" }, { key: "value", label: "Minutes", num: true, fmt: (v) => v.toFixed(1) },
        { key: "share", label: "Share", num: true, fmt: (v) => pct(v, 1) }], rows: parts.map((p) => ({ ...p, share: p.value / sum })) }}
    >
      <div style={{ display: "grid", gap: 16, justifyItems: "center" }}>
        <div style={{ position: "relative", width: "100%", maxWidth: 190, height: 170 }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={parts} dataKey="value" nameKey="label" innerRadius="70%" outerRadius="100%" startAngle={90} endAngle={-270}
                paddingAngle={parts.length > 1 ? 2 : 0} stroke="none" cornerRadius={3} isAnimationActive={false}>
                {parts.map((p) => <Cell key={p.key} fill={p.color} />)}
              </Pie>
              <Tooltip content={({ active, payload }) => active && payload?.length ? (
                <TooltipBox rows={[{ label: payload[0].payload.label, value: `${minutes(payload[0].value)} · ${pct(payload[0].value / sum)}`, color: payload[0].payload.color }]} />
              ) : null} />
            </PieChart>
          </ResponsiveContainer>
          <div style={{ position: "absolute", inset: 0, display: "grid", placeContent: "center", textAlign: "center", pointerEvents: "none" }}>
            <b style={{ fontSize: 22, letterSpacing: "-0.02em" }}>{minutes(total)}</b>
            <span className="note">likely</span>
          </div>
        </div>
        <div style={{ display: "grid", gap: 10, width: "100%" }}>
          {parts.map((p) => (
            <div key={p.key} style={{ display: "grid", gridTemplateColumns: "10px 1fr auto auto", gap: 10, alignItems: "baseline", fontSize: 13 }}>
              <i className="key-rect" style={{ background: p.color }} />
              <span style={{ display: "grid", lineHeight: 1.3 }}>{p.label}<span className="note" style={{ fontSize: 11.5 }}>{p.hint}</span></span>
              <b className="num">{minutes(p.value)}</b>
              <span className="num muted" style={{ width: 44, textAlign: "right" }}>{pct(p.value / sum, p.value / sum < 0.01 ? 1 : 0)}</span>
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
}
