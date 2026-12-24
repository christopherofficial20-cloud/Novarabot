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

// Store only operational metadata. Never persist request URLs, query strings,
// headers, bodies, WhatsApp messages, credentials, or session material.
async function writeLog(env, record) {
  const bucket = env?.NOVARA_LOGS;
  if (!bucket || typeof bucket.put !== "function") return;

  const now = new Date();
  const datePath = now.toISOString().slice(0, 10).replace(/-/g, "/");
  const key = `logs/${datePath}/${now.getTime()}-${crypto.randomUUID()}.json`;
  try {
    await bucket.put(key, JSON.stringify(record), {
      httpMetadata: { contentType: "application/json" }
    });
  } catch (error) {
    console.error(JSON.stringify({
      event: "novara_log_persist_failed",
      error: String(error),
      timestamp: now.toISOString()
    }));
  }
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

// Preserve the existing Cloudflare heartbeat and optionally persist its
// structured operational event to R2.
export async function runHeartbeat(env, fetchImpl = fetch, logger = console, scheduledTime, logSink) {
  const started = Date.now();
  const emit = async (level, value) => {
    logger[level](value);
    if (logSink) {
      try { await logSink(JSON.parse(value)); } catch (error) {
        logger.error(JSON.stringify({ event: "novara_log_sink_failed", error: String(error) }));
      }
    }
  };

  try {
    const healthUrl = new URL("/health", env.RAILWAY_ORIGIN);
    const response = await fetchImpl(healthUrl, {
      method: "GET",
      headers: { "User-Agent": "NOVARA-Cloudflare-Heartbeat/1.0" },
      signal: AbortSignal.timeout(15000)
    });
    await emit("log", JSON.stringify({
      event: "novara_heartbeat",
      status: response.status,
      ok: response.ok,
      duration_ms: Date.now() - started,
      scheduled_time: scheduledTime
    }));
    if (!response.ok) throw new Error("Railway health check returned HTTP " + response.status);
  } catch (error) {
    await emit("error", JSON.stringify({
      event: "novara_heartbeat_failed",
      error: String(error),
      duration_ms: Date.now() - started
    }));
  }
}

export default {
  async fetch(request, env, ctx) {
    const started = Date.now();
    const response = await handleRequest(request, env);
    const record = {
      event: "novara_http_request",
      method: request.method,
      status: response.status,
      duration_ms: Date.now() - started,
      timestamp: new Date().toISOString()
    };
    ctx.waitUntil(writeLog(env, record));
    return response;
  },
  scheduled(controller, env, ctx) {
    ctx.waitUntil(runHeartbeat(
      env,
      fetch,
      console,
      controller.scheduledTime,
      record => writeLog(env, record)
    ));
  }
};
