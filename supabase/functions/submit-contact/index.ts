const origins = new Set([
  "https://saneeshpfrancis.github.io",
  ...["localhost", "127.0.0.1"].flatMap((host) =>
    [5173, 4173].map((port) => `http://${host}:${port}`)
  ),
]);

async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Missing body");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let body = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 32768) {
      await reader.cancel();
      throw new Error("Oversized body");
    }
    body += decoder.decode(value, { stream: true });
  }
  return JSON.parse(body + decoder.decode());
}

function field(value: unknown, limit: number) {
  if (typeof value !== "string" || value.includes("\0")) return "";
  const text = value.trim();
  return [...text].length <= limit ? text : "";
}

export async function handle(
  request: Request,
  send = fetch,
  env = Deno.env.get,
) {
  const origin = request.headers.get("origin") ?? "";
  if (!origins.has(origin)) return new Response(null, { status: 403 });
  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "apikey, content-type",
    "Vary": "Origin",
    "Cache-Control": "no-store",
  };
  const reply = (status: number) =>
    Response.json({ success: status === 201 }, { status, headers });
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }
  if (request.method !== "POST") return reply(405);
  if (
    request.headers.get("content-type")?.split(";")[0].trim() !==
      "application/json"
  ) {
    return reply(415);
  }
  const body = await readBody(request).catch(() => null);
  if (!body || body.website !== "") return reply(400);
  const name = field(body.name, 150);
  const email = field(body.email, 254);
  const subject = field(body.subject, 255);
  const message = field(body.message, 5000);
  const token = field(body.captchaToken, 2048);
  if (
    !name || !subject || !message || !token ||
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
  ) {
    return reply(400);
  }

  try {
    const secret = env("TURNSTILE_SECRET_KEY");
    const url = env("SUPABASE_URL");
    const key = JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}").default ||
      env("SUPABASE_SERVICE_ROLE_KEY");
    if (!secret || !url || !key) return reply(503);

    const check = await send(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        body: new URLSearchParams({ secret, response: token }),
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!check.ok) return reply(503);
    const result = await check.json();
    if (
      result.success !== true || result.action !== "contact" ||
      result.hostname !== new URL(origin).hostname
    ) return reply(400);

    // Never forward visitor authorization, arbitrary fields or the token to PostgREST.
    const dbHeaders = new Headers({
      apikey: key,
      "Content-Type": "application/json",
    });
    if (key.startsWith("eyJ")) dbHeaders.set("Authorization", "Bearer " + key);
    const saved = await send(url + "/rest/v1/rpc/submit_contact_enquiry", {
      method: "POST",
      headers: dbHeaders,
      body: JSON.stringify({
        p_name: name,
        p_email: email,
        p_subject: subject,
        p_message: message,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!saved.ok) {
      console.error("Contact RPC failed", saved.status);
      return reply(503);
    }
    const inserted = await saved.json();
    if (inserted === false) return reply(429);
    return reply(inserted === true ? 201 : 503);
  } catch {
    console.error("Contact verification or storage unavailable");
    return reply(503);
  }
}

if (import.meta.main) Deno.serve((request) => handle(request));
