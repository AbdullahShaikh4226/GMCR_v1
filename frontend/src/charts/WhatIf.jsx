import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { minutes } from "../format";
import { axisProps, useColors } from "../theme";
import { Frame, Key, TooltipBox } from "../ui";

const axisMinutes = (v) => (v === 0 ? "0" : v >= 120 ? `${Math.round(v / 60)} h` : `${Math.round(v)} min`);

// Before/after columns: today's forecast in grey, then the forecast after each single change, on one scale.
export default function WhatIf({ items }) {
  const c = useColors();
  if (!items.length) {
    return (
      <Frame title="What would fix it" sub="One change at a time, using values seen in training">
        <p className="ink-2">No single change to a setting you control saves more than 5%. This restore is already close to its best.</p>
      </Frame>
    );
  }
  const now = items[0].p50_now;
  const best = items.reduce((a, b) => (b.minutes_saved > a.minutes_saved ? b : a));
  const data = [
    { key: "now", name: "Now", detail: items.length === 1 ? String(items[0].current) : "current settings", value: now, fill: c["mark-muted"] },
    ...items.map((w) => ({ key: w.input, name: w.label, detail: `→ ${w.change_to}`, value: w.p50_after, saved: w.minutes_saved, fill: c.accent })),
  ];
  const byKey = Object.fromEntries(data.map((d) => [d.key, d]));
  return (
    <Frame
      title="What would fix it"
      sub="One change at a time, using values seen in training"
      legend={<><Key color={c["mark-muted"]}>Now</Key><Key color={c.accent}>After one change</Key></>}
      table={{ columns: [{ key: "label", label: "Input" }, { key: "current", label: "Now" }, { key: "change_to", label: "Change to" },
        { key: "p50_now", label: "Minutes now", num: true, fmt: (v) => v.toFixed(0) }, { key: "p50_after", label: "After", num: true, fmt: (v) => v.toFixed(0) },
        { key: "minutes_saved", label: "Saved", num: true, fmt: (v) => v.toFixed(0) }], rows: items }}
    >
      <div className="callout">
        Best single change: <b style={{ color: "var(--ink)" }}>{best.label} {String(best.current)} → {String(best.change_to)}</b> saves{" "}
        <b className="accent">{minutes(best.minutes_saved)}</b> ({minutes(best.p50_now)} → {minutes(best.p50_after)}).
      </div>
      <ResponsiveContainer width="100%" height={250}>
        <BarChart data={data} margin={{ top: 24, right: 8, bottom: 0, left: 0 }} barCategoryGap="28%">
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="key" stroke={c.axis} tickLine={false} interval={0} height={42}
            tick={({ x, y, payload }) => {
              const d = byKey[payload.value];
              return (
                <g transform={`translate(${x},${y})`}>
                  <text y={12} textAnchor="middle" fill={c.ink} fontSize={11.5}>{d.name}</text>
                  <text y={28} textAnchor="middle" fill={c.muted} fontSize={11} fontFamily="var(--mono)">{d.detail}</text>
                </g>
              );
            }} />
          <YAxis tickFormatter={axisMinutes} {...axisProps(c)} axisLine={false} width={48} />
          <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={64} isAnimationActive={false}>
            {data.map((d) => <Cell key={d.key} fill={d.fill} />)}
            <LabelList dataKey="value" position="top" formatter={minutes} fill={c.ink} fontSize={12} fontWeight={600} />
          </Bar>
          <Tooltip cursor={{ fill: "rgba(255,255,255,0.03)" }} content={({ active, payload }) => active && payload?.length ? (
            <TooltipBox title={`${payload[0].payload.name} ${payload[0].payload.detail}`} rows={[
              { label: "Forecast (P50)", value: minutes(payload[0].payload.value), color: payload[0].payload.fill },
              ...(payload[0].payload.saved ? [{ label: "Saves", value: minutes(payload[0].payload.saved) }] : [])]} />
          ) : null} />
        </BarChart>
      </ResponsiveContainer>
    </Frame>
  );
}
