import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { clock } from "../format";
import { Fade, axisProps, useColors, useGradientId } from "../theme";
import { Frame, Key, TooltipBox } from "../ui";

const BUCKET = 30;

// Stacked state counts over time. Status colours because these are states (down / high / elevated), not series.
export default function FleetTimeline({ timeline, vms, selected, onSelect }) {
  const c = useColors();
  const id = useGradientId();
  const layers = [
    { key: "down", label: "Down", color: c.critical },
    { key: "high", label: "High risk", color: c.serious },
    { key: "elevated", label: "Elevated risk", color: c.warning },
  ];
  const ticks = timeline.filter((r) => r.minute % 360 === 0).map((r) => r.minute);
  // Plot 30-minute buckets, each showing its busiest 10-minute step (so the stack stays consistent); clicking
  // selects that step's own minute. The table view keeps every step.
  const score = (r) => r.down * 3 + r.high * 2 + r.elevated;
  const buckets = Object.values(timeline.reduce((acc, r) => {
    const k = Math.floor(r.minute / BUCKET) * BUCKET;
    if (!acc[k] || score(r) > score(acc[k])) acc[k] = { ...r, minute: k, at: r.minute };
    return acc;
  }, {}));
  return (
    <Frame
      title="Fleet state over two days"
      sub={`${vms} held-out VMs, busiest moment in each half hour. Click any moment to see who needs attention.`}
      legend={layers.map((l) => <Key key={l.key} color={l.color}>{l.label}</Key>)}
      table={{ columns: [{ key: "minute", label: "Time", fmt: clock }, ...layers.map((l) => ({ key: l.key, label: l.label, num: true }))],
        rows: timeline.filter((r) => r.down + r.high + r.elevated > 0) }}
    >
      <ResponsiveContainer width="100%" height={250}>
        <AreaChart data={buckets} margin={{ top: 22, right: 16, bottom: 0, left: 0 }}
          onClick={(e) => e?.activePayload?.[0] && onSelect(e.activePayload[0].payload.at)} style={{ cursor: "pointer" }}>
          <defs>{layers.map((l) => <Fade key={l.key} id={`${id}${l.key}`} color={l.color} from={1} to={0.78} />)}</defs>
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="minute" type="number" domain={["dataMin", "dataMax"]} ticks={ticks} tickFormatter={clock} {...axisProps(c)} />
          <YAxis {...axisProps(c)} axisLine={false} allowDecimals={false} width={32} />
          {layers.map((l) => (
            <Area key={l.key} dataKey={l.key} stackId="s" type="stepAfter" stroke="none"
              fill={`url(#${id}${l.key})`} isAnimationActive={false} />
          ))}
          {selected != null && (
            <ReferenceLine x={Math.floor(selected / BUCKET) * BUCKET} stroke={c.accent} strokeWidth={2}
              label={{ value: clock(selected), position: "top", fill: c.accent, fontSize: 11.5, fontWeight: 600 }} />
          )}
          <Tooltip
            cursor={{ stroke: c["ink-2"], strokeDasharray: "3 3" }}
            content={({ active, payload, label }) => active && payload?.length ? (
              <TooltipBox title={`${clock(label)} – ${clock(label + BUCKET)}`} rows={layers.map((l) => ({ label: l.label, value: payload[0].payload[l.key], color: l.color }))} />
            ) : null}
          />
        </AreaChart>
      </ResponsiveContainer>
    </Frame>
  );
}
