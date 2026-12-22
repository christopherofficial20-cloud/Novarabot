// Spans for the work auto-instrumentation can't see: WhatsApp runs over a WebSocket
// and Discord commands arrive over the gateway, so neither has an incoming HTTP request.
// Never put message bodies, phone numbers or user IDs on a span.
const { context, trace, SpanKind, SpanStatusCode } = require("@opentelemetry/api");

const tracer = trace.getTracer("novara-bot");

async function withSpan(name, options, fn) {
  return tracer.startActiveSpan(name, options, async span => {
    try {
      return await fn(span);
    } catch (error) {
      span.recordException(error);
      span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
      throw error;
    } finally {
      span.end();
    }
  });
}

module.exports = { context, trace, tracer, withSpan, SpanKind, SpanStatusCode };
