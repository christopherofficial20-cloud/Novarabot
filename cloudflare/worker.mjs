const ALLOWED_METHODS = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);

function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });
}

export async function handleRequest(request, env, fetchImpl = fetch) {
  const incoming = new URL(request.url);

  if (incoming.pathname === "/_edge/health") {
    return json(200, { ok: true, service: "novara-edge-gateway", upstream: "railway" });
  }

  if (!ALLOWED_METHODS.has(request.method)) {
    return json(405, { error: "Method not allowed" });
  }

  let upstream;
  try {
    upstream = new URL(env?.RAILWAY_ORIGIN || "");
  } catch {
    return json(503, { error: "NOVARA upstream is not configured" });
  }

  if (upstream.protocol !== "https:" || upstream.username || upstream.password || upstream.pathname !== "/" || upstream.search || upstream.hash) {
    return json(503, { error: "NOVARA upstream configuration is invalid" });
  }

  const target = new URL(incoming.pathname + incoming.search, upstream.origin);
  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.set("x-forwarded-host", incoming.host);
  headers.set("x-forwarded-proto", incoming.protocol.slice(0, -1));
  headers.set("x-novara-edge", "cloudflare");
  const init = {
    method: request.method,
    headers,
    redirect: "manual"
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = request.body;
    // Required by Node's Fetch implementation for streamed request bodies;
    // Cloudflare Workers accepts the same standard RequestInit object.
    init.duplex = "half";
  }

  try {
    const upstreamResponse = await fetchImpl(new Request(target, init));
    const responseHeaders = new Headers(upstreamResponse.headers);
    responseHeaders.set("cache-control", "no-store");
    responseHeaders.set("x-novara-edge", "cloudflare");

    const location = responseHeaders.get("location");
    if (location) {
      try {
        const redirect = new URL(location, upstream.origin);
        if (redirect.origin === upstream.origin) {
          redirect.protocol = incoming.protocol;
          redirect.host = incoming.host;
          responseHeaders.set("location", redirect.toString());
        }
      } catch {
        // Leave malformed or non-URL Location headers unchanged.
      }
    }

    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: responseHeaders
    });
  } catch {
    return json(502, { error: "NOVARA Railway upstream is unavailable" });
  }
}

export default {
  fetch(request, env) {
    return handleRequest(request, env);
  }
};
