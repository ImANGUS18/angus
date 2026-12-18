const { createHash } = require("crypto");

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const KEY = "visitors";
const VISITOR_TTL_SECONDS = 86400;

async function redis(...parts) {
  const base = REDIS_URL.replace(/\/$/, "");
  const url = base + "/" + parts.map((part) => encodeURIComponent(String(part))).join("/");
  const response = await fetch(url, {
    headers: { Authorization: "Bearer " + REDIS_TOKEN },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("redis " + response.status);
  const data = await response.json();
  if (data.error) throw new Error("redis command failed");
  return data.result;
}

function isSameOrigin(req) {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (!origin || !host || req.headers["sec-fetch-site"] === "cross-site") return false;
  try {
    return new URL(origin).host.toLowerCase() === String(host).toLowerCase();
  } catch {
    return false;
  }
}

function visitorKey(req) {
  const ip = req.headers["x-real-ip"] ||
    String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
    "unknown";
  return "visitor:" + createHash("sha256").update(String(ip)).digest("hex").slice(0, 32);
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "method not allowed" });
  }

  if (!REDIS_URL || !REDIS_TOKEN) {
    return res.status(503).json({ error: "not configured" });
  }

  if (req.method === "POST" && !isSameOrigin(req)) {
    return res.status(403).json({ error: "forbidden" });
  }

  try {
    if (req.method === "POST") {
      // Count a visitor once per IP per 24 hours, even if a client clears sessionStorage.
      await redis("eval", "if redis.call('SET',KEYS[1],'1','EX',ARGV[1],'NX') then return redis.call('INCR',KEYS[2]) end; return 0", 2, visitorKey(req), KEY, VISITOR_TTL_SECONDS);
    }

    const rawCount = await redis("get", KEY);
    return res.status(200).json({ count: Number(rawCount) || 0 });
  } catch {
    return res.status(502).json({ error: "storage error" });
  }
};
