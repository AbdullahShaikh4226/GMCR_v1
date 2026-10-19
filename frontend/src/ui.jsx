import { useState } from "react";

// Line icons (24px grid, stroke = currentColor).
const ICONS = {
  clock: <><circle cx="12" cy="12" r="9.5" /><path d="M12 6.5V12l3.5 2" /></>,
  server: <><rect x="3" y="3" width="18" height="7.5" rx="2" /><rect x="3" y="13.5" width="18" height="7.5" rx="2" /><path d="M7 6.75h.01M7 17.25h.01" /></>,
  alert: <><path d="M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9.5v4M12 17h.01" /></>,
  layers: <><path d="m12 2.5 9.5 4.8L12 12 2.5 7.3z" /><path d="m2.5 12 9.5 4.8 9.5-4.8" /><path d="m2.5 16.7 9.5 4.8 9.5-4.8" /></>,
  chart: <><path d="M3 3v18h18" /><path d="M7.5 16v-4M12 16V8M16.5 16V5" /></>,
  table: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M3 15h18M9 3v18" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5M12 15V3" /></>,
  left: <path d="m15 18-6-6 6-6" />,
  right: <path d="m9 18 6-6-6-6" />,
  back: <path d="M19 12H5M12 19l-7-7 7-7" />,
  zap: <path d="M13 2 3 14h9l-1 8 10-12h-9z" />,
  shield: <path d="M12 21.5s8-4 8-10V5l-8-3-8 3v6.5c0 6 8 10 8 10z" />,
  dollar: <path d="M12 1.5v21M17 5.5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />,
  target: <><circle cx="12" cy="12" r="9.5" /><circle cx="12" cy="12" r="5.5" /><circle cx="12" cy="12" r="1.5" /></>,
  cpu: <><rect x="4.5" y="4.5" width="15" height="15" rx="2" /><rect x="9" y="9" width="6" height="6" /><path d="M9 1.5v3M15 1.5v3M9 19.5v3M15 19.5v3M19.5 9h3M19.5 15h3M1.5 9h3M1.5 15h3" /></>,
  activity: <path d="M22 12h-4l-3 9L9 3l-3 9H2" />,
  restore: <><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" /><path d="M3 3v5h5" /><path d="M12 7.5V12l3 2" /></>,
  play: <path d="m7 4 13 8-13 8z" />,
  search: <><circle cx="11" cy="11" r="7.5" /><path d="m21 21-4.5-4.5" /></>,
};

export const Icon = ({ name, size = 16, strokeWidth = 2 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth}
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none" }}>{ICONS[name]}</svg>
);

// Status = state, never identity: reserved colours, always with an icon and a word.
const STATUS = {
  good: { color: "var(--good)", icon: "check" },
  warning: { color: "var(--warning)", icon: "triangle" },
  serious: { color: "var(--serious)", icon: "triangle" },
  critical: { color: "var(--critical)", icon: "octagon" },
  neutral: { color: "var(--muted)", icon: "dot" },
};

function StatusIcon({ kind, color }) {
  if (kind === "check") return <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="6" fill={color} /><path d="M3.4 6.2 5.2 8l3.4-3.8" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  if (kind === "triangle") return <svg width="13" height="12" viewBox="0 0 13 12" aria-hidden="true"><path d="M6.5.6 12.6 11.4H.4z" fill={color} /><rect x="5.8" y="4" width="1.4" height="4" rx=".7" fill="#0b0b0b" /><circle cx="6.5" cy="9.6" r=".8" fill="#0b0b0b" /></svg>;
  if (kind === "octagon") return <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3.5 0h5L12 3.5v5L8.5 12h-5L0 8.5v-5z" fill={color} /><rect x="5.3" y="2.6" width="1.4" height="4.4" rx=".7" fill="#fff" /><circle cx="6" cy="8.9" r=".85" fill="#fff" /></svg>;
  return <svg width="10" height="10" aria-hidden="true"><circle cx="5" cy="5" r="4" fill={color} /></svg>;
}

export function Chip({ status = "neutral", children, title }) {
  const s = STATUS[status];
  return <span className={`chip ${status}`} title={title}><StatusIcon kind={s.icon} color={s.color} />{children}</span>;
}

export const severityStatus = (sev) => ({ SEV1: "critical", SEV2: "serious", SEV3: "warning", SEV4: "good" }[sev] || "neutral");
export const bandStatus = (band) => ({ Down: "critical", High: "serious", Elevated: "warning", Low: "good" }[band] || "neutral");

export const PageHead = ({ eyebrow, title, sub, actions }) => (
  <header className="page-head">
    <div className="titles">
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h1>{title}</h1>
      {sub && <p>{sub}</p>}
    </div>
    {actions && <div className="actions">{actions}</div>}
  </header>
);

export const Kpi = ({ label, value, sub, icon, highlight }) => (
  <div className={`card kpi${highlight ? " highlight" : ""}`}>
    <span className="label">{icon && <Icon name={icon} size={14} />}{label}</span>
    <span className="value">{value}</span>
    {sub && <span className="sub">{sub}</span>}
  </div>
);

// Chart card: title, one-line subtitle, optional legend, and a table view so no value hides behind hover.
export function Frame({ title, sub, legend, table, children, right }) {
  const [showTable, setShowTable] = useState(false);
  return (
    <figure className="card frame">
      <div className="card-head">
        <div>
          <h3>{title}</h3>
          {sub && <div className="sub">{sub}</div>}
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flex: "none" }}>
          {right}
          {table && (
            <button className="toggle" onClick={() => setShowTable((v) => !v)} aria-pressed={showTable}>
              <Icon name={showTable ? "chart" : "table"} size={13} />{showTable ? "Chart" : "Table"}
            </button>
          )}
        </div>
      </div>
      {legend && !showTable && <div className="legend">{legend}</div>}
      <div className="frame-body">{showTable && table ? <DataTable {...table} /> : children}</div>
    </figure>
  );
}

export function DataTable({ columns, rows }) {
  return (
    <div className="table-wrap" style={{ maxHeight: 420 }}>
      <table>
        <thead><tr>{columns.map((c) => <th key={c.key} className={c.num ? "n" : ""}>{c.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{columns.map((c) => <td key={c.key} className={c.num ? "n" : ""}>{c.fmt ? c.fmt(r[c.key], r) : r[c.key]}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const Key = ({ color, line, dash, children }) => (
  <span>
    {dash ? <i className="key-dash" style={{ borderColor: color }} /> : <i className={line ? "key-line" : "key-rect"} style={{ background: color }} />}
    {children}
  </span>
);

export function TooltipBox({ title, rows }) {
  return (
    <div className="tooltip">
      {title && <div className="t-title">{title}</div>}
      {rows.map((r) => (
        <div className="t-row" key={r.label}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
            {r.color && <i className="key-rect" style={{ background: r.color }} />}{r.label}
          </span>
          <b>{r.value}</b>
        </div>
      ))}
    </div>
  );
}

export const ErrorBox = ({ children }) => <div className="error" role="alert">{children}</div>;
export const Loading = ({ height = 220 }) => <div className="skeleton" role="status" aria-label="Loading" style={{ height }} />;
