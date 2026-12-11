# Security and deployment setup

The commission form sends requests to `/api/contact`. The Discord webhook must exist only as a server-side Vercel environment variable.

## Required Vercel environment variables

Set these in **Vercel → Project → Settings → Environment Variables**:

- `DISCORD_WEBHOOK_URL`: a newly generated Discord webhook URL. Do not reuse the webhook URL that was previously present in the frontend.
- `UPSTASH_REDIS_REST_URL`: the Upstash Redis REST URL.
- `UPSTASH_REDIS_REST_TOKEN`: the Upstash Redis REST token.

The existing `KV_REST_API_URL` and `KV_REST_API_TOKEN` names are also supported as Redis fallbacks.

Apply the variables to Production (and Preview/Development if those environments should receive commission requests), save, and redeploy. Vercel environment-variable changes only affect new deployments.

## Rotate the exposed Discord webhook

The old webhook URL was committed in the site's previous frontend source. Removing it from the current HTML does not invalidate the old URL or erase it from Git history.

1. Open Discord channel settings → Integrations → Webhooks.
2. Delete the old webhook or regenerate its token.
3. Create/use a fresh webhook and save it only as `DISCORD_WEBHOOK_URL` in Vercel.
4. Redeploy after saving the variable.
5. Submit one test commission request and confirm it arrives in the intended Discord channel.

Never commit the webhook URL, Redis URL/token, or any other secret to this repository.

## Protection now in the code

- The browser posts to the same-origin `/api/contact` endpoint; it does not know the webhook URL.
- The contact endpoint validates the origin, allowed service, budget format, required description, and terms checkbox.
- Contact submissions are limited to 3 per IP per 10 minutes using Redis. If Redis protection is unavailable, the endpoint fails closed and does not send to Discord.
- Discord mentions are disabled in generated messages.
- The visitor counter rejects cross-origin POST requests and counts each IP once per 24 hours.
- `vercel.json` configures baseline security headers and a Content Security Policy.

## Notes

The rate-limit key uses a SHA-256 hash of the client IP; the raw IP is not stored as the Redis key. The visitor counter also uses a hashed IP for its 24-hour deduplication key.
