import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { get } from "./api";

const Ctx = createContext(null);
const KEY = "gmcr-workload-v1";

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || null;
  } catch {
    return null;
  }
}

// One workload per platform, plus the scenario settings, shared by every page and remembered per viewer.
export function WorkloadProvider({ children }) {
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState(null);
  const [state, setState] = useState(load);

  useEffect(() => {
    get("/api/meta")
      .then((m) => {
        setMeta(m);
        setState((s) => {
          const defaults = Object.fromEntries(Object.entries(m.platforms).map(([p, cfg]) =>
            [p, Object.fromEntries(cfg.inputs.map((i) => [i.name, i.default]))]));
          const valid = s && Object.keys(defaults).every((p) => s.workloads?.[p]);
          return valid ? s : {
            platform: m.demo_case.platform,
            workloads: { ...defaults, [m.demo_case.platform]: m.demo_case.workload },
            incident: "Routine restore", sla_min: m.defaults.sla_min, cost_per_hour: m.defaults.cost_per_hour,
          };
        });
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (state) try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage blocked */ }
  }, [state]);

  const value = useMemo(() => {
    if (!state) return { meta, error, ready: false };
    const workload = state.workloads[state.platform];
    return {
      meta, error, ready: !!meta, ...state, workload,
      scenario: { platform: state.platform, workload, incident: state.incident, sla_min: state.sla_min, cost_per_hour: state.cost_per_hour },
      setPlatform: (platform) => setState((s) => ({ ...s, platform })),
      setInput: (name, v) => setState((s) => ({ ...s, workloads: { ...s.workloads, [s.platform]: { ...s.workloads[s.platform], [name]: v } } })),
      setSetting: (k, v) => setState((s) => ({ ...s, [k]: v })),
      loadDemo: () => setState((s) => ({ ...s, platform: meta.demo_case.platform, incident: "Routine restore",
        workloads: { ...s.workloads, [meta.demo_case.platform]: meta.demo_case.workload } })),
    };
  }, [meta, error, state]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useWorkload = () => useContext(Ctx);

// Fetch that keeps the previous result on screen (dimmed) while a new one loads.
export function useLive(fn, deps, delay = 200) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    const t = setTimeout(() => {
      fn()
        .then((d) => { if (alive) { setData(d); setErr(null); } })
        .catch((e) => { if (alive) setErr(e.message); })
        .finally(() => { if (alive) setLoading(false); });
    }, delay);
    return () => { alive = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { data, err, loading };
}
