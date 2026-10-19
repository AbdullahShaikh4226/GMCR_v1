import { useId, useState } from "react";

// SVG presentation attributes do not resolve CSS variables reliably, so charts read the resolved token values.
// The theme is dark only, so the values are read once.
const TOKENS = ["surface", "surface-2", "surface-3", "ink", "ink-2", "muted", "grid", "axis", "mark-muted", "accent",
  "accent-wash", "series-1", "series-2", "series-3", "good", "warning", "serious", "critical",
  "seq-100", "seq-250", "seq-400", "seq-550", "seq-700"];

const read = () => {
  const s = getComputedStyle(document.documentElement);
  return Object.fromEntries(TOKENS.map((t) => [t, s.getPropertyValue(`--${t}`).trim()]));
};

export function useColors() {
  const [c] = useState(read);
  return c;
}

// useId returns ":r1:"; colons break url(#id) references in some renderers.
export const useGradientId = () => useId().replace(/:/g, "");

// Shared Recharts chrome: hairline grid, muted axis text, no tick marks.
export const axisProps = (c) => ({
  stroke: c.axis, tick: { fill: c.muted, fontSize: 11.5 }, tickLine: false, tickMargin: 8,
});

// Vertical fade for area fills: strong at the line, transparent at the baseline.
export const Fade = ({ id, color, from = 0.35, to = 0 }) => (
  <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stopColor={color} stopOpacity={from} />
    <stop offset="100%" stopColor={color} stopOpacity={to} />
  </linearGradient>
);
