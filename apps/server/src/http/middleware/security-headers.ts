import type { MiddlewareHandler } from "hono";

/**
 * Security headers on every `/api/*` response. Route-specific headers already set win. HSTS only
 * on HTTPS requests. (Static assets are served by Cloudflare's asset layer and never reach this
 * Worker.)
 */

export const API_HSTS_VALUE = "max-age=31536000; includeSubDomains";
export const API_CSP_VALUE = "default-src 'none'; frame-ancestors 'none'";
export const API_PERMISSIONS_POLICY =
  "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()";

function isHttpsRequest(url: string, forwardedProto: string | undefined): boolean {
  if (forwardedProto?.toLowerCase() === "https") return true;
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

export function securityHeaders(): MiddlewareHandler {
  return async (c, next) => {
    await next();

    // A WebSocket upgrade (101, `/api/live/*`) carries its socket on the response object:
    // rebuilding the response would drop it.
    if (c.res.status === 101) return;

    // Fetched responses have immutable headers: copy them before adding ours.
    const headers = new Headers(c.res.headers);
    if (!headers.has("x-content-type-options")) headers.set("x-content-type-options", "nosniff");
    if (!headers.has("x-frame-options")) headers.set("x-frame-options", "DENY");
    if (!headers.has("referrer-policy")) headers.set("referrer-policy", "no-referrer");
    if (!headers.has("permissions-policy")) {
      headers.set("permissions-policy", API_PERMISSIONS_POLICY);
    }
    if (!headers.has("content-security-policy")) {
      headers.set("content-security-policy", API_CSP_VALUE);
    }
    if (
      isHttpsRequest(c.req.url, c.req.header("x-forwarded-proto")) &&
      !headers.has("strict-transport-security")
    ) {
      headers.set("strict-transport-security", API_HSTS_VALUE);
    }

    c.res = new Response(c.res.body, {
      status: c.res.status,
      statusText: c.res.statusText,
      headers,
    });
  };
}
