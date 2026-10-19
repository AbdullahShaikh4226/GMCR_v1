import { Area, CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { compact, minutes } from "../format";
import { Fade, axisProps, useColors, useGradientId } from "../theme";
import { Frame, Key, TooltipBox } from "../ui";

export default function Scalability({ rows, size, current, sla, trained }) {
  const c = useColors();
  const id = useGradientId();
  const data = rows.map((r) => ({ ...r, band: [r.p50_min, r.p90_min] }));
  const maxSize = data[data.length - 1].size_gb;
  const breach = data.find((r) => r.p90_min > sla);
  return (
    <Frame
      title="How it scales with VM size"
      sub={breach ? `The worst case (P90) breaks the ${sla} min SLA from about ${Math.round(breach.size_gb).toLocaleString()} GB` : `Within the ${sla} min SLA up to ${Math.round(maxSize).toLocaleString()} GB`}
      legend={<>
        <Key color={c.accent} line>Likely (P50)</Key>
        <Key color="rgba(250, 204, 21, 0.3)">Likely to worst case (P50–P90)</Key>
        <Key color={c.muted} dash>Physics formula</Key>
        <Key color={c.critical} dash>SLA</Key>
      </>}
      table={{ columns: [{ key: "size_gb", label: "Size (GB)", num: true, fmt: (v) => Math.round(v).toLocaleString() },
        { key: "p50_min", label: "P50 min", num: true, fmt: (v) => v.toFixed(0) }, { key: "p90_min", label: "P90 min", num: true, fmt: (v) => v.toFixed(0) },
        { key: "physics_min", label: "Physics min", num: true, fmt: (v) => v.toFixed(1) }, { key: "extrapolated", label: "Extrapolated", fmt: (v) => (v ? "yes" : "") }],
        rows: data.filter((_, i) => i % 4 === 0) }}
    >
      <ResponsiveContainer width="100%" height={320}>
        <ComposedChart data={data} margin={{ top: 16, right: 24, bottom: 4, left: 0 }}>
          <defs><Fade id={id} color={c.accent} from={0.32} to={0.08} /></defs>
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="size_gb" type="number" domain={[0, maxSize]} {...axisProps(c)} tickFormatter={(v) => `${compact(v)} GB`} />
          <YAxis {...axisProps(c)} axisLine={false} width={56} tickFormatter={(v) => (v === 0 ? "0" : v >= 120 ? `${Math.round(v / 60)} h` : `${v} min`)} />
          {trained[1] < maxSize && (
            <ReferenceArea x1={trained[1]} x2={maxSize} fill={c["surface-3"]} fillOpacity={0.55} ifOverflow="hidden"
              label={{ value: "extrapolated", position: "insideTopRight", fill: c.muted, fontSize: 11 }} />
          )}
          <Area dataKey="band" stroke="none" fill={`url(#${id})`} isAnimationActive={false} />
          <Line dataKey="physics_min" stroke={c.muted} strokeWidth={1.5} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
          <Line dataKey="p50_min" stroke={c.accent} strokeWidth={2.5} dot={false} isAnimationActive={false}
            activeDot={{ r: 5, fill: c.accent, stroke: c.surface, strokeWidth: 2 }} />
          <ReferenceLine y={sla} stroke={c.critical} strokeWidth={1.5} strokeDasharray="6 4" ifOverflow="extendDomain"
            label={{ value: `SLA ${sla} min`, position: "insideBottomLeft", fill: c["ink-2"], fontSize: 11 }} />
          <ReferenceDot x={size} y={current} r={6} fill={c.accent} stroke={c.surface} strokeWidth={3}
            label={{ value: `This VM · ${minutes(current)}`, position: "top", fill: c.ink, fontSize: 12, fontWeight: 600, offset: 10 }} />
          <Tooltip
            cursor={{ stroke: c.axis, strokeWidth: 1 }}
            content={({ active, payload }) => active && payload?.length ? (
              <TooltipBox title={`${Math.round(payload[0].payload.size_gb).toLocaleString()} GB${payload[0].payload.extrapolated ? " · extrapolated" : ""}`}
                rows={[{ label: "Likely (P50)", value: minutes(payload[0].payload.p50_min), color: c.accent },
                  { label: "Worst case (P90)", value: minutes(payload[0].payload.p90_min), color: "rgba(250, 204, 21, 0.4)" },
                  { label: "Physics", value: minutes(payload[0].payload.physics_min), color: c.muted }]} />
            ) : null}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </Frame>
  );
}
