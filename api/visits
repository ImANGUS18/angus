// Visitor counter for angusmontana.vercel.app
// GET  /api/visits  -> returns the current count
// POST /api/visits  -> adds one visitor and returns the new count
// Needs a Redis database connected to the Vercel project (see setup steps).

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const KEY = "visitors";

async function redis(command) {
  const r = await fetch(`${REDIS_URL}/${command}`, {
    headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
  });
  if (!r.ok) throw new Error("redis " + r.status);
  return (await r.json()).result;
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  if (!REDIS_URL || !REDIS_TOKEN) {
    return res.status(503).json({ error: "not configured" });
  }

  // Only count visits that come from the site itself
  const origin = req.headers.origin || "";
  if (req.method === "POST" && origin && !origin.includes(req.headers.host)) {
    return res.status(403).json({ error: "forbidden" });
  }

  try {
    const count =
      req.method === "POST" ? await redis(`incr/${KEY}`) : await redis(`get/${KEY}`);
    return res.status(200).json({ count: Number(count) || 0 });
  } catch (e) {
    return res.status(502).json({ error: "storage error" });
  }
};
