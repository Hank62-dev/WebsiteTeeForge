// Supabase Edge Function (Deno): mints a short-lived Decart client token so the
// browser can open a realtime try-on session without ever seeing the real key.
//
// Secrets (supabase secrets set ...):
//   DECART_API_KEY                required — permanent Decart API key
//   DECART_MODEL                  optional — default "lucy-vton-latest"
//   DECART_ALLOWED_ORIGINS        optional — comma-separated, e.g. "https://shop.example.com,http://localhost:5173"
//   DECART_MAX_SESSION_SECONDS    optional — hard cap per session (billing guard), default 120
//   DECART_TOKEN_TTL_SECONDS      optional — time allowed to *start* a session, default 60
//
// Same request the official SDK's `client.tokens.create()` sends.

const DECART_TOKEN_URL = 'https://api.decart.ai/v1/client/tokens'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

const intEnv = (name: string, fallback: number) => {
  const value = Number.parseInt(Deno.env.get(name) ?? '', 10)
  return Number.isFinite(value) && value > 0 ? value : fallback
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const apiKey = Deno.env.get('DECART_API_KEY')
  if (!apiKey) return json({ error: 'DECART_API_KEY is not configured' }, 500)

  const allowedOrigins = (Deno.env.get('DECART_ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
  const origin = req.headers.get('origin')
  if (allowedOrigins.length > 0 && (!origin || !allowedOrigins.includes(origin))) {
    return json({ error: 'Origin not allowed' }, 403)
  }

  const response = await fetch(DECART_TOKEN_URL, {
    method: 'POST',
    headers: { 'X-API-KEY': apiKey, 'content-type': 'application/json' },
    body: JSON.stringify({
      expiresIn: intEnv('DECART_TOKEN_TTL_SECONDS', 60),
      allowedModels: [Deno.env.get('DECART_MODEL') ?? 'lucy-vton-latest'],
      ...(allowedOrigins.length > 0 ? { allowedOrigins } : {}),
      constraints: { realtime: { maxSessionDuration: intEnv('DECART_MAX_SESSION_SECONDS', 120) } },
    }),
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    console.error('Decart token request failed', response.status, detail)
    return json({ error: `Decart token request failed (${response.status})` }, 502)
  }

  const token = (await response.json()) as { apiKey: string; expiresAt: string }
  return json({ apiKey: token.apiKey, expiresAt: token.expiresAt })
})
