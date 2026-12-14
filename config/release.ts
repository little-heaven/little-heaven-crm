export function resolveApiBase(value: string | undefined, production: boolean): string {
  const base = (value?.trim() || (production ? "/api/v1" : "http://localhost:8000/api/v1")).replace(/\/$/, "");
  if (base === "/api/v1") return base;
  let url: URL;
  try { url = new URL(base); } catch { throw new Error("NEXT_PUBLIC_API_BASE_URL must be /api/v1 or an absolute API URL"); }
  if (url.pathname !== "/api/v1" || url.search || url.hash || url.username || url.password) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL must end with /api/v1 and contain no credentials, query or fragment");
  }
  if (production) {
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    const reserved = /(^|\.)(localhost|example\.(com|net|org))$|\.(internal|invalid|test|local)$/.test(host);
    const privateAddress = /^(0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)
      || host === "::1" || host === "::" || /^(fc|fd|fe80):/.test(host);
    if (url.protocol !== "https:" || reserved || privateAddress || !host.includes(".")) {
      throw new Error("Production admin builds require /api/v1 or a public HTTPS API; development and placeholder hosts are rejected");
    }
  } else if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("API URL must use HTTP or HTTPS");
  }
  return base;
}
