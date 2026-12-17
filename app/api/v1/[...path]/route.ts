// Fallback for endpoints that are not yet ported to Next.js route handlers:
// forward them to the existing Python API (BACKEND_URL). Specific route
// handlers under app/api/v1 always take precedence over this catch-all.
const hop = new Set(["host", "connection", "content-length", "transfer-encoding", "accept-encoding"]);

async function forward(request: Request, { params }: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const base = process.env.BACKEND_URL;
  if (!base) return Response.json({ detail: "This endpoint is not available" }, { status: 501 });
  const { path } = await params;
  const target = new URL(`${base.replace(/\/$/, "")}/api/v1/${path.map(encodeURIComponent).join("/")}`);
  target.search = new URL(request.url).search;
  const headers = new Headers();
  request.headers.forEach((value, key) => { if (!hop.has(key)) headers.set(key, value); });
  const hasBody = !["GET", "HEAD"].includes(request.method);
  const upstream = await fetch(target, { method: request.method, headers, body: hasBody ? await request.arrayBuffer() : undefined, redirect: "manual" })
    .catch(() => null);
  if (!upstream) return Response.json({ detail: "The service is temporarily unavailable. Please try again." }, { status: 502 });
  const out = new Headers(upstream.headers);
  ["content-encoding", "content-length", "transfer-encoding"].forEach(h => out.delete(h));
  return new Response(upstream.status === 204 ? null : upstream.body, { status: upstream.status, headers: out });
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
