import { Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { minutes, times } from "../format";
import { axisProps, useColors } from "../theme";
import { Chip, Frame, Key, TooltipBox } from "../ui";

const multLabel = (v) => `×${+(2 ** v).toFixed(2)}`;

// Diverging bars on a log2 scale centred on ×1 (a typical restore). Right = this input makes the restore slower.
export default function FactorChart({ factors, typical }) {
  const c = useColors();
  const data = factors.map((f) => ({ ...f, v: Math.log2(f.multiplier) }));
  const span = Math.max(1, ...data.map((d) => Math.ceil(Math.abs(d.v))));
  const ticks = Array.from({ length: span * 2 + 1 }, (_, i) => i - span);
  const fill = (f) => (!f.controllable ? c["mark-muted"] : f.multiplier >= 1 ? c.critical : c["series-2"]);
  const byLabel = Object.fromEntries(data.map((d) => [d.label, d]));
  return (
    <Frame
      title="Why it is slow"
      sub={`Each input's effect against a typical restore of ${minutes(typical)}`}
      legend={<>
        <Key color={c.critical}>Slows it down</Key>
        <Key color={c["series-2"]}>Speeds it up</Key>
        <Key color={c["mark-muted"]}>Workload, not a fault</Key>
      </>}
      table={{ columns: [{ key: "label", label: "Input" }, { key: "value", label: "Value" },
        { key: "multiplier", label: "Effect", num: true, fmt: times }, { key: "flag", label: "Flag", fmt: (v) => v || "–" }], rows: factors }}
    >
      <ResponsiveContainer width="100%" height={data.length * 48 + 34}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 18, bottom: 0, left: 0 }} barCategoryGap={14}>
          <CartesianGrid stroke={c.grid} horizontal={false} />
          <XAxis type="number" domain={[-span - 0.6, span + 0.6]} ticks={ticks} tickFormatter={multLabel} {...axisProps(c)} />
          <YAxis type="category" dataKey="label" width={138} axisLine={false} tickLine={false} interval={0}
            tick={({ x, y, payload }) => (
              <g transform={`translate(${x},${y})`}>
                <text x={-10} y={-3} textAnchor="end" fill={c.ink} fontSize={12.5}>{payload.value}</text>
                <text x={-10} y={13} textAnchor="end" fill={c.muted} fontSize={11} fontFamily="var(--mono)">{String(byLabel[payload.value]?.value)}</text>
              </g>
            )} />
          <ReferenceLine x={0} stroke={c["ink-2"]} strokeWidth={1} />
          <Bar dataKey="v" radius={[0, 4, 4, 0]} maxBarSize={18} isAnimationActive={false}>
            {data.map((d) => <Cell key={d.input} fill={fill(d)} />)}
            <LabelList dataKey="v" content={({ x, y, width, height, value }) => (
              <text x={x + width + (value >= 0 ? 6 : -6)} y={y + height / 2} dy={4} textAnchor={value >= 0 ? "start" : "end"}
                fill={c.ink} fontSize={12} fontWeight={600}>{times(2 ** value)}</text>
            )} />
          </Bar>
          <Tooltip cursor={{ fill: "rgba(255,255,255,0.03)" }} content={({ active, payload }) => active && payload?.length ? (
            <TooltipBox title={`${payload[0].payload.label} = ${payload[0].payload.value}`} rows={[
              { label: payload[0].payload.multiplier >= 1 ? "Slower than typical" : "Faster than typical", value: times(payload[0].payload.multiplier), color: fill(payload[0].payload) },
              { label: "Flag", value: payload[0].payload.flag || "none" }]} />
          ) : null} />
        </BarChart>
      </ResponsiveContainer>
      {factors.some((f) => f.flag) && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
          {factors.filter((f) => f.flag).map((f) => (
            <Chip key={f.input} status={f.flag === "red" ? "critical" : "warning"}>
              {f.flag === "red" ? "Cause" : "Contributor"}: {f.label} = {String(f.value)} ({times(f.multiplier)})
            </Chip>
          ))}
        </div>
      )}
    </Frame>
  );
}
