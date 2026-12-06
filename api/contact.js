module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).end();

  const b = req.body || {};
  const clean = (v, n) => String(v || "").trim().slice(0, n);
  const d = {
    discord: clean(b.discord, 100),
    service: clean(b.service, 50),
    budget: clean(b.budget, 120),
    description: clean(b.description, 1000),
  };

  if (d.discord.length < 2 || !d.service || d.budget.length < 2 || d.description.length < 20) {
    return res.status(400).json({ error: "invalid" });
  }

  const r = await fetch(process.env.DISCORD_WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: "Portfolio",
      allowed_mentions: { parse: [] },
      embeds: [{
        title: "New commission request",
        color: 0xd9363c,
        fields: [
          { name: "Discord", value: d.discord, inline: true },
          { name: "Service", value: d.service, inline: true },
          { name: "Budget", value: d.budget, inline: true },
          { name: "Details", value: d.description },
          { name: "Terms", value: "Accepted" },
        ],
        timestamp: new Date().toISOString(),
      }],
    }),
  });

  return res.status(r.ok ? 200 : 502).json({ ok: r.ok });
};
