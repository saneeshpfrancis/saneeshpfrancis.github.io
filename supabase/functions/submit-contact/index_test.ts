import { handle } from "./index.ts";

const origin = "https://saneeshpfrancis.github.io";
const valid = {
  name: "Visitor",
  email: "user@example.org",
  subject: "Lab",
  message: "Hello",
  website: "",
  captchaToken: "sample",
};
const verified = {
  success: true,
  hostname: new URL(origin).hostname,
  action: "contact",
};
const settings: Record<string, string> = {
  SUPABASE_URL: "https://example.invalid",
  SUPABASE_SECRET_KEYS: '{"default":"server-only"}',
  TURNSTILE_SECRET_KEY: "test-secret",
};

function assert(ok: boolean) {
  if (!ok) throw new Error("Unexpected result");
}

async function testRequest(
  status: number,
  calls: number,
  body = {},
  check = {},
  saved: unknown = true,
  site = origin,
  method = "POST",
) {
  let count = 0;
  const req = new Request("https://example.invalid", {
    method,
    headers: { origin: site, "Content-Type": "application/json" },
    body: method === "POST" ? JSON.stringify({ ...valid, ...body }) : undefined,
  });
  const mock: typeof fetch = async (url, init) => {
    count++;
    if (count === 1) {
      assert(
        String(url) ===
          "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      );
      assert(String(init?.body) === "secret=test-secret&response=sample");
      return Response.json({ ...verified, ...check });
    }
    assert(String(url).endsWith("/rpc/submit_contact_enquiry"));
    assert(new Headers(init?.headers).get("apikey") === "server-only");
    assert(
      JSON.stringify(JSON.parse(String(init?.body))) === JSON.stringify({
        p_name: valid.name,
        p_email: valid.email,
        p_subject: valid.subject,
        p_message: valid.message,
      }),
    );
    return Response.json(saved);
  };
  const res = await handle(req, mock, (name) => settings[name]);
  assert(res.status === status && count === calls);
  if (status !== 403) {
    assert(res.headers.get("Access-Control-Allow-Origin") === site);
  }
}

Deno.test("CORS and input checks precede all external calls", async () => {
  await testRequest(204, 0, {}, {}, true, "http://localhost:5173", "OPTIONS");
  await testRequest(403, 0, {}, {}, true, origin + ".example.org");
  for (
    const invalid of [
      { website: "bot" },
      { website: null },
      { name: " " },
      { email: "bad" },
      { subject: "x".repeat(256) },
      { message: "x".repeat(5001) },
      { captchaToken: "" },
    ]
  ) await testRequest(400, 0, invalid);
});

Deno.test("verification must match origin and action", async () => {
  for (
    const bad of [{ success: false }, { hostname: "example.org" }, {
      action: "other",
    }]
  ) {
    await testRequest(400, 1, {}, bad);
  }
});

Deno.test("only approved fields reach RPC and only true confirms receipt", async () => {
  await testRequest(201, 2, { status: "Closed", id: 1 });
  await testRequest(429, 2, {}, {}, false);
  await testRequest(503, 2, {}, {}, null);
});
