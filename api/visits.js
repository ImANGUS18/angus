// Visitor counter for angusmontana.vercel.app
// GET  /api/visits  -> returns the current count
// POST /api/visits  -> adds one visitor and returns the new count

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const KEY = "visitors";

async function redis(op, key) {
  const res = await fetch(
    `${REDIS_URL}/${encodeURIComponent(op)}/${encodeURIComponent(key)}`,
    {
      headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
    }
  );
  if (!res.ok) throw new Error("redis " + res.status);
  const data = await res.json();
  return data.result;
}

function isSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).hostname;
    const expectedHost = (req.headers.host || "").split(":")[0];
    return originHost === expectedHost;
  } catch {
    return false;
  }
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET" && req.method !== "POST") {
    return res.status(405).json({ error: "method not allowed" });
  }

  if (!REDIS_URL || !REDIS_TOKEN) {
    return res.status(503).json({ error: "not configured" });
  }

  if (req.method === "POST" && !isSameOrigin(req)) {
    return res.status(403).json({ error: "forbidden" });
  }

  try {
    const rawCount =
      req.method === "POST" ? await redis("incr", KEY) : await redis("get", KEY);
    return res.status(200).json({ count: Number(rawCount) || 0 });
  } catch (err) {
    return res.status(502).json({ error: "storage error" });
  }
};
