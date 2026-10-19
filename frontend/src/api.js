// Thin client for the Python API (proxied to :8000 by Vite). Errors carry the backend's readable message.
async function request(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const j = await res.json();
      detail = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail);
    } catch { /* not JSON */ }
    if (res.status === 502 || res.status === 504) detail = "The API is not running. Start it with: .venv/Scripts/python -m uvicorn gmcr.api:app --port 8000";
    throw new Error(detail);
  }
  return res;
}

export const get = async (url) => (await request("GET", url)).json();
export const post = async (url, body) => (await request("POST", url, body)).json();

export async function downloadReport(body) {
  const res = await request("POST", "/api/report", body);
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `gmcr-${body.platform}-forecast.pdf`;
  a.click();
  URL.revokeObjectURL(a.href);
}
