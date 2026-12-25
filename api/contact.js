const { createHash } = require("crypto");

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL;
const WINDOW_SECONDS = 600;
const MAX_REQUESTS = 3;
const ALLOWED_SERVICES = new Set([
  "Combat", "Weapons", "Enemy AI", "Movement", "Backend / data", "Cybersecurity / security review", "UI", "Something else"
]);

async function redis(...parts) {
  const base = REDIS_URL.replace(/\/$/, "");
  const url = base + "/" + parts.map((part) => encodeURIComponent(String(part))).join("/");
  const response = await fetch(url, {
    headers: { Authorization: "Bearer " + REDIS_TOKEN },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("Redis request failed");
  const payload = await response.json();
  if (payload.error) throw new Error("Redis command failed");
  return payload.result;
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (!origin || !host) return false;
  try {
    return new URL(origin).host.toLowerCase() === String(host).toLowerCase();
  } catch {
    return false;
  }
}

function getClientKey(req) {
  const ip = req.headers["x-real-ip"] ||
    String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
    "unknown";
  return createHash("sha256").update(String(ip)).digest("hex").slice(0, 32);
}

function clean(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }

  if (!sameOrigin(req) || req.headers["sec-fetch-site"] === "cross-site") {
    return res.status(403).json({ error: "forbidden" });
  }

  if (!REDIS_URL || !REDIS_TOKEN || !WEBHOOK_URL) {
    return res.status(503).json({ error: "service_not_configured" });
  }

  let webhook;
  try {
    webhook = new URL(WEBHOOK_URL);
  } catch {
    return res.status(503).json({ error: "service_not_configured" });
  }
  if (webhook.protocol !== "https:" || webhook.hostname !== "discord.com" ||
      !webhook.pathname.startsWith("/api/webhooks/")) {
    return res.status(503).json({ error: "service_not_configured" });
  }

  if (!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"] || "")) return res.status(415).json({error:"unsupported_media_type"});
  const contentLength = Number(req.headers["content-length"] || 0);
  if (contentLength > 8192) return res.status(413).json({ error: "payload_too_large" });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  if (Buffer.byteLength(JSON.stringify(body), "utf8") > 8192) return res.status(413).json({error:"payload_too_large"});
  if (clean(body.website, 200)) return res.status(200).json({ ok: true });

  const data = {
    discord: clean(body.discord, 100),
    service: clean(body.service, 50),
    budget: clean(body.budget, 120),
    description: clean(body.description, 1000),
  };
  const budgetPattern = /^(?:usd\s*)?\$?\s*\d+(?:[.,]\d{1,2})?\s*k?\s*(?:usd|us\$|robux|r\$)?$/i;

  if (data.discord.length < 2 || !ALLOWED_SERVICES.has(data.service) ||
      !budgetPattern.test(data.budget) || data.description.length < 20 ||
      body.termsAccepted !== true) {
    return res.status(400).json({ error: "invalid_request" });
  }

  try {
    const rateKey = "portfolio:contact:" + getClientKey(req);
    const count = Number(await redis("eval", "local n=redis.call('INCR',KEYS[1]); if n==1 or redis.call('TTL',KEYS[1])<0 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return n", 1, rateKey, WINDOW_SECONDS));
    if (!Number.isFinite(count) || count > MAX_REQUESTS) {
      return res.status(429).json({ error: "rate_limited" });
    }
  } catch {
    return res.status(503).json({ error: "protection_unavailable" });
  }

  try {
    const response = await fetch(WEBHOOK_URL, {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "Portfolio",
        allowed_mentions: { parse: [] },
        embeds: [{
          title: "New commission request",
          color: 0xd9363c,
          fields: [
            { name: "Discord", value: data.discord, inline: true },
            { name: "Service", value: data.service, inline: true },
            { name: "Budget", value: data.budget, inline: true },
            { name: "Details", value: data.description },
            { name: "Terms", value: "Accepted" },
          ],
          timestamp: new Date().toISOString(),
        }],
      }),
    });
    if (!response.ok) return res.status(502).json({ error: "delivery_failed" });
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(502).json({ error: "delivery_failed" });
  }
};
