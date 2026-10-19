import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes } from "react-router-dom";
import "./styles.css";
import { WorkloadProvider, useWorkload } from "./state";
import { ErrorBox, Icon } from "./ui";
import Forecast from "./pages/Forecast";
import Fleet from "./pages/Fleet";
import Incidents from "./pages/Incidents";
import IncidentDetail from "./pages/IncidentDetail";
import Scenarios from "./pages/Scenarios";
import Models from "./pages/Models";

const NAV = [
  ["/", "Forecast", "clock"],
  ["/fleet", "Fleet", "server"],
  ["/incidents", "Incidents", "alert"],
  ["/scenarios", "Scenarios", "layers"],
  ["/models", "Models", "chart"],
];

function Shell() {
  const { error, meta } = useWorkload();
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="logo" aria-label="GMCR home">
            <span className="logo-mark"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0a0a0a" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" /><path d="M3 3v5h5" /><path d="M12 7.5V12l3 2" /></svg></span>
            <span className="logo-text"><b>GMCR</b><small>Recovery Intelligence</small></span>
          </Link>
          <nav className="topnav" aria-label="Main">
            {NAV.map(([to, label, icon]) => (
              <NavLink key={to} to={to} end={to === "/"}><Icon name={icon} size={15} />{label}</NavLink>
            ))}
          </nav>
          <div className="topbar-right">
            <span className="pill hide-sm" title="Restore records and fleet telemetry are synthetic">Synthetic data</span>
            <span className="pill" role="status">
              <i className={`dot ${error ? "down" : meta ? "live" : ""}`} />{error ? "API offline" : meta ? "API live" : "Connecting"}
            </span>
          </div>
        </div>
      </header>
      <main className="main">
        {error && <div style={{ marginBottom: 20 }}><ErrorBox>Cannot reach the API: {error}</ErrorBox></div>}
        <Routes>
          <Route path="/" element={<Forecast />} />
          <Route path="/fleet" element={<Fleet />} />
          <Route path="/incidents" element={<Incidents />} />
          <Route path="/incidents/:id" element={<IncidentDetail />} />
          <Route path="/scenarios/*" element={<Scenarios />} />
          <Route path="/models" element={<Models />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <WorkloadProvider><Shell /></WorkloadProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
