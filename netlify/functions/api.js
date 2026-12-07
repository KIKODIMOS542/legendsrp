// Balkan Legends Netlify -> FiveM API proxy.
// Configure FIVEM_API_BASE in Netlify environment variables, e.g.
// http://YOUR_PUBLIC_IP:30120/bl_website/api/

const ALLOWED_METHODS = new Set(["GET", "POST", "OPTIONS"]);

exports.handler = async (event) => {
  const method = (event.httpMethod || "GET").toUpperCase();
  if (!ALLOWED_METHODS.has(method)) {
    return response(405, { error: "Method not allowed" });
  }
  if (method === "OPTIONS") {
    return {
      statusCode: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, X-Token",
        "Cache-Control": "no-store"
      },
      body: ""
    };
  }

  const base = process.env.FIVEM_API_BASE;
  if (!base) return response(503, { error: "FiveM API nije konfigurisan na Netlify-u." });

  let baseUrl;
  try {
    baseUrl = new URL(base);
    if (!["http:", "https:"].includes(baseUrl.protocol)) throw new Error("Unsupported protocol");
    if (!baseUrl.pathname.endsWith("/")) baseUrl.pathname += "/";
  } catch (_) {
    return response(500, { error: "Neispravan FIVEM_API_BASE. Koristi punu adresu sa http:// ili https:// i završnim /." });
  }

  // Netlify invokes this function as /.netlify/functions/api/<endpoint>.
  const marker = "/.netlify/functions/api/";
  const eventPath = event.path || "";
  const markerAt = eventPath.indexOf(marker);
  let endpoint = markerAt >= 0 ? eventPath.slice(markerAt + marker.length) : "";
  endpoint = endpoint.replace(/^\/+/, "");

  // Do not allow path traversal or arbitrary upstream paths.
  if (!endpoint || endpoint.includes("..") || endpoint.includes("\\")) {
    return response(404, { error: "API endpoint nije pronađen." });
  }

  const target = new URL(endpoint, baseUrl);
  if (!target.href.startsWith(baseUrl.href)) {
    return response(400, { error: "Neispravan API endpoint." });
  }
  if (event.rawQuery) target.search = event.rawQuery;

  const headers = { Accept: "application/json" };
  const incoming = event.headers || {};
  const contentType = incoming["content-type"] || incoming["Content-Type"];
  const token = incoming["x-token"] || incoming["X-Token"];
  if (contentType) headers["Content-Type"] = contentType;
  if (token) headers["X-Token"] = token;

  const init = { method, headers, redirect: "manual" };
  if (method === "POST") {
    if (event.isBase64Encoded) {
      init.body = Buffer.from(event.body || "", "base64");
    } else if (event.body != null) {
      init.body = event.body;
    }
  }

  try {
    const upstream = await fetch(target, init);
    const body = await upstream.text();
    const outHeaders = {
      "Content-Type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*"
    };
    return { statusCode: upstream.status, headers: outHeaders, body };
  } catch (err) {
    console.error("[BL API proxy]", err && err.message ? err.message : err);
    return response(502, { error: "FiveM API nije dostupan. Provjeri IP, port i da li je bl_website pokrenut." });
  }
};

function response(statusCode, data) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*"
    },
    body: JSON.stringify(data)
  };
}
