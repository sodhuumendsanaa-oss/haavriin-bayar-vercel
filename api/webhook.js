const { handleEvent, validSignature } = require("../lib/bot");

async function readBody(req) {
  // Read the exact bytes Facebook sent (needed for the signature check)
  const chunks = [];
  try {
    for await (const c of req) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
  } catch (_) {}
  if (chunks.length) return { raw: Buffer.concat(chunks).toString("utf8"), exact: true };
  // Body was already parsed by the platform
  const b = req.body;
  if (typeof b === "string") return { raw: b, exact: true };
  if (Buffer.isBuffer(b)) return { raw: b.toString("utf8"), exact: true };
  return { raw: b ? JSON.stringify(b) : "", exact: false, parsed: b };
}

module.exports = async (req, res) => {
  const url = new URL(req.url, "http://x");

  // Facebook verifies the webhook URL with a GET request
  if (req.method === "GET") {
    const p = url.searchParams;
    if (p.get("hub.mode") === "subscribe" && p.get("hub.verify_token") === process.env.VERIFY_TOKEN) {
      res.statusCode = 200;
      return res.end(p.get("hub.challenge"));
    }
    res.statusCode = 403;
    return res.end("Forbidden");
  }
  if (req.method !== "POST") {
    res.statusCode = 405;
    return res.end("Method not allowed");
  }

  const { raw, exact, parsed } = await readBody(req);
  if (exact && !validSignature(raw, req.headers["x-hub-signature-256"] || "")) {
    res.statusCode = 403;
    return res.end("Bad signature");
  }
  let body = parsed;
  if (!body) {
    try { body = JSON.parse(raw); } catch (_) { res.statusCode = 400; return res.end("Bad JSON"); }
  }

  if (body && body.object === "page") {
    const jobs = [];
    for (const entry of body.entry || []) {
      for (const ev of entry.messaging || []) jobs.push(handleEvent(ev).catch((e) => console.error(e)));
    }
    await Promise.all(jobs); // finish replying before the function ends
  }
  res.statusCode = 200;
  res.end("EVENT_RECEIVED");
};

module.exports.config = { api: { bodyParser: false } };
