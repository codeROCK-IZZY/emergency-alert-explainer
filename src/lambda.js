// AWS Lambda entry (function URL, payload format 2.0).
import { handle } from "./http.js";

export async function handler(event) {
  const http = event.requestContext?.http || {};
  const out = await handle({ method: http.method || "GET", path: event.rawPath || "/", query: event.rawQueryString || "", ip: http.sourceIp });
  const binary = Buffer.isBuffer(out.body) && !/^(text|application\/json|image\/svg)/.test(out.headers["content-type"]);
  return { statusCode: out.status, headers: out.headers, body: binary ? out.body.toString("base64") : out.body.toString(), isBase64Encoded: binary };
}
