
exports.handler = async (event) => {
  const base = process.env.FIVEM_API_BASE;

  if (!base) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "FIVEM_API_BASE nije podešen u Netlify-u" })
    };
  }

  const prefix = "/.netlify/functions/api/";
  let endpoint = event.path || "";

  endpoint = endpoint.startsWith(prefix)
    ? endpoint.slice(prefix.length)
    : endpoint.replace(/^\/api\/?/, "");

  endpoint = endpoint || "status";

  const query = event.rawQuery ? `?${event.rawQuery}` : "";
  const target = `${base.replace(/\/+$/, "")}/api/${endpoint}${query}`;

  try {
    const response = await fetch(target, {
      method: event.httpMethod || "GET",
      headers: {
        "Content-Type": event.headers["content-type"] || "application/json"
      },
      body: ["GET", "HEAD"].includes(event.httpMethod)
        ? undefined
        : event.body
    });

    return {
      statusCode: response.status,
      headers: {
        "Content-Type": response.headers.get("content-type") || "application/json",
        "Access-Control-Allow-Origin": "*"
      },
      body: await response.text()
    };
  } catch (error) {
    return {
      statusCode: 502,
      body: JSON.stringify({
        error: "Netlify ne može da se poveže sa FiveM serverom",
        details: error.message
      })
    };
  }
};
