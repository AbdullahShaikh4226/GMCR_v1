export const minutes = (m) => {
  if (m == null || Number.isNaN(m)) return "–";
  if (m >= 120) return `${(m / 60).toFixed(m >= 6000 ? 0 : 1)} h`;
  return `${m < 10 ? m.toFixed(1) : Math.round(m)} min`;
};
export const minutesLong = (m) => (m >= 120 ? `${Math.round(m).toLocaleString()} min (${(m / 60).toFixed(1)} h)` : minutes(m));
export const money = (v) =>
  v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : v >= 1e4 ? `$${Math.round(v / 1e3)}K` : `$${Math.round(v).toLocaleString()}`;
export const pct = (p, digits = 0) => (p == null ? "–" : `${(p * 100).toFixed(digits)}%`);
export const times = (x) => `×${x >= 10 ? x.toFixed(0) : x.toFixed(2)}`;
export const compact = (v) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}K` : `${Math.round(v)}`);

// Synthetic telemetry runs on a 2-day clock in minutes.
export const clock = (minute) => {
  const d = Math.floor(minute / 1440) + 1;
  const m = minute % 1440;
  return `Day ${d} ${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
export const relMinutes = (delta) => (delta === 0 ? "failure" : `${delta > 0 ? "+" : "−"}${Math.abs(delta)} min`);
