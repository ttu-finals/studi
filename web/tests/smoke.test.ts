import { describe, expect, it } from "vitest";

/**
 * Smoke test for a running deployment (no sign-in, no Gemini calls). Opt-in:
 *   SMOKE_URL=https://studi.example.com pnpm vitest run tests/smoke.test.ts
 * Supabase values come from the environment (NEXT_PUBLIC_SUPABASE_URL / _PUBLISHABLE_KEY): use the
 * deployment's, e.g. `set -a; source production-secrets.env; set +a` first. (Not a .env.production.local file:
 * next build/start would load it and point local builds at production.)
 * Set CRON_SECRET too to check that the ingestion tick accepts it.
 */
const APP = process.env.SMOKE_URL?.replace(/\/$/, "");
const SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

const get = (path: string, init?: RequestInit) => fetch(`${APP}${path}`, { redirect: "manual", ...init });

describe.skipIf(!APP)(`smoke: ${APP}`, () => {
  it("serves the sign-in page and sends signed-out users to it", async () => {
    const login = await get("/login");
    expect(login.status).toBe(200);
    expect(await login.text()).toContain("Continue with Google");

    const home = await get("/documents");
    expect(home.status).toBe(307);
    expect(home.headers.get("location")).toMatch(/\/login\?next=%2Fdocuments$/);
  });

  it("is an installable PWA", async () => {
    const manifest = await get("/manifest.webmanifest");
    expect(manifest.status).toBe(200);
    const m = await manifest.json();
    expect(m).toMatchObject({ name: "Studi", display: "standalone", start_url: "/" });
    for (const icon of m.icons) expect((await get(icon.src)).status, icon.src).toBe(200);

    const sw = await get("/sw.js?v=smoke");
    expect(sw.status).toBe(200);
    expect(sw.headers.get("content-type")).toContain("javascript");
    expect(sw.headers.get("cache-control")).toContain("no-store");
    expect((await get("/offline")).status).toBe(200);
  });

  it("protects the API", async () => {
    const chat = await get("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    expect(chat.status).toBe(401);
    const tick = await get("/api/ingest/tick", { method: "POST", headers: { Authorization: "Bearer wrong" } });
    expect(tick.status).toBe(401);
  });

  it.skipIf(!process.env.CRON_SECRET)("accepts the ingestion tick with CRON_SECRET", async () => {
    const tick = await get("/api/ingest/tick", { method: "POST", headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } });
    expect(tick.status).toBe(202);
  });

  it.skipIf(!SUPABASE || !KEY)("has Google as the only sign-in method", async () => {
    const settings = await (await fetch(`${SUPABASE}/auth/v1/settings`, { headers: { apikey: KEY! } })).json();
    expect(settings.external.google).toBe(true);
    expect(settings.external.email).toBe(false);
    expect(settings.external.phone).toBe(false);
  });

  it.skipIf(!SUPABASE || !KEY)("starts Google sign-in back to this app", async () => {
    const redirectTo = `${APP}/auth/callback?next=%2F`;
    const res = await fetch(
      `${SUPABASE}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectTo)}`,
      { redirect: "manual", headers: { apikey: KEY! } },
    );
    expect(res.status).toBe(302);
    const google = new URL(res.headers.get("location")!);
    expect(google.hostname).toBe("accounts.google.com");
    expect(google.searchParams.get("client_id")).toMatch(/\.apps\.googleusercontent\.com$/);
  });
});
