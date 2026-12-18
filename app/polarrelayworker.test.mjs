// Polar-Vermittler (Cloudflare Worker, scripts/tools/polar-vermittler/worker.mjs) mit Attrappen für KV und Polar.
import test from "node:test";
import assert from "node:assert/strict";
import worker, { allowedPath, cleanQuery, sha256 } from "../scripts/tools/polar-vermittler/worker.mjs";

function kv() {
  const m = new Map();
  return {
    m,
    get: async (k) => (m.has(k) ? m.get(k) : null),
    put: async (k, v) => void m.set(k, v),
    delete: async (k) => void m.delete(k),
  };
}

const BASE = "https://jsp-relay.beispiel.workers.dev";
const env = () => ({ POLAR_CLIENT_ID: "cid", POLAR_CLIENT_SECRET: "geheim", APP_URL: "https://jsp-os.github.io/app/", POLAR_KV: kv() });

function polarMock(calls) {
  return async (url, init = {}) => {
    const u = String(url);
    calls.push({ url: u, init });
    if (u.startsWith("https://polarremote.com/v2/oauth2/token")) return new Response(JSON.stringify({ access_token: "tok123", x_user_id: 4711 }), { status: 200 });
    if (u === "https://www.polaraccesslink.com/v3/users" && init.method === "POST") return new Response("", { status: 409 });
    if (u.startsWith("https://www.polaraccesslink.com/v3/users/sleep")) return new Response(JSON.stringify({ nights: [{ date: "2026-12-18" }] }), { status: 200 });
    if (u.startsWith("https://www.polaraccesslink.com/v3/exercises")) return new Response(null, { status: 204 });
    if (u.startsWith("https://www.polaraccesslink.com/v3/users/4711") && init.method === "DELETE") return new Response(null, { status: 204 });
    return new Response("nope", { status: 500 });
  };
}

const PAIR = "P".repeat(43);

async function connectAll(e, calls) {
  globalThis.fetch = polarMock(calls);
  const r1 = await worker.fetch(new Request(`${BASE}/connect?pair=${PAIR}`), e);
  assert.equal(r1.status, 302);
  const to = new URL(r1.headers.get("Location"));
  assert.equal(to.origin + to.pathname, "https://flow.polar.com/oauth2/authorization");
  assert.equal(to.searchParams.get("redirect_uri"), `${BASE}/callback`);
  assert.equal(to.searchParams.get("client_id"), "cid");
  const state = to.searchParams.get("state");
  const r2 = await worker.fetch(new Request(`${BASE}/callback?code=abc&state=${state}`), e);
  assert.equal(r2.status, 200);
  assert.match(await r2.text(), /Mit Polar verbunden/);
  const r3 = await worker.fetch(new Request(`${BASE}/pair?id=${PAIR}`), e);
  assert.equal(r3.status, 200);
  assert.equal(r3.headers.get("Access-Control-Allow-Origin"), "https://jsp-os.github.io");
  const { key } = await r3.json();
  assert.ok(key && key.length >= 40);
  // nur einmal abholbar
  assert.equal((await worker.fetch(new Request(`${BASE}/pair?id=${PAIR}`), e)).status, 404);
  return key;
}

test("nur feste, lesende Polar-Abfragen", () => {
  assert.ok(allowedPath("users/sleep"));
  assert.ok(allowedPath("users/continuous-heart-rate/2026-12-18"));
  assert.ok(allowedPath("exercises"));
  assert.ok(!allowedPath("users"));
  assert.ok(!allowedPath("users/4711"));
  assert.ok(!allowedPath("../oauth2/token"));
  assert.ok(!allowedPath("users/continuous-heart-rate/2026-12-18/x"));
  assert.equal(cleanQuery(new URLSearchParams("from=2026-12-01&evil=1&to=x%20y&samples=true")).toString(), "from=2026-12-01&samples=true");
});

test("Status ohne Einstellungen meldet, was fehlt", async () => {
  const r = await worker.fetch(new Request(`${BASE}/status`), { POLAR_KV: kv() });
  assert.equal(r.status, 503);
  assert.match((await r.json()).message, /POLAR_CLIENT_ID/);
});

test("Anmeldung: Token bleibt im Worker, das Handy bekommt nur einen Geräteschlüssel", async () => {
  const e = env();
  const calls = [];
  const key = await connectAll(e, calls);
  const tokenCall = calls.find((c) => c.url.includes("oauth2/token"));
  assert.equal(tokenCall.init.headers.Authorization, `Basic ${btoa("cid:geheim")}`);
  assert.equal(JSON.parse(e.POLAR_KV.m.get("polar")).token, "tok123");
  assert.ok(e.POLAR_KV.m.has(`device:${await sha256(key)}`));
  assert.ok(![...e.POLAR_KV.m.values()].some((v) => String(v).includes(key)), "nach dem Abholen nur als Prüfsumme gespeichert");
  // Status (ohne Schlüssel) verrät nichts außer „verbunden“
  const st = await (await worker.fetch(new Request(`${BASE}/status`), e)).json();
  assert.equal(st.connected, true);
  assert.equal(st.callback, `${BASE}/callback`);
});

test("Anmeldung nur aus der App (mit Kopplungs-ID)", async () => {
  const r = await worker.fetch(new Request(`${BASE}/connect`), env());
  assert.equal(r.status, 400);
});

test("veralteter Anmeldeversuch wird abgelehnt", async () => {
  const e = env();
  globalThis.fetch = polarMock([]);
  const r = await worker.fetch(new Request(`${BASE}/callback?code=abc&state=falsch`), e);
  assert.equal(r.status, 400);
});

test("Abfragen nur mit Geräteschlüssel, CORS nur für die App", async () => {
  const e = env();
  const calls = [];
  const key = await connectAll(e, calls);
  const no = await worker.fetch(new Request(`${BASE}/v3/users/sleep`), e);
  assert.equal(no.status, 401);
  const wrong = await worker.fetch(new Request(`${BASE}/v3/users/sleep`, { headers: { Authorization: "Bearer xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" } }), e);
  assert.equal(wrong.status, 401);
  const auth = { headers: { Authorization: `Bearer ${key}` } };
  const ok = await worker.fetch(new Request(`${BASE}/v3/users/sleep`, auth), e);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("Access-Control-Allow-Origin"), "https://jsp-os.github.io");
  assert.deepEqual(await ok.json(), { nights: [{ date: "2026-12-18" }] });
  const polarCall = calls.at(-1);
  assert.equal(polarCall.init.headers.Authorization, "Bearer tok123");
  const ex = await worker.fetch(new Request(`${BASE}/v3/exercises?zones=true&samples=true&x=1`, auth), e);
  assert.equal(ex.status, 204);
  assert.equal(calls.at(-1).url, "https://www.polaraccesslink.com/v3/exercises?zones=true&samples=true");
  const bad = await worker.fetch(new Request(`${BASE}/v3/users/4711`, auth), e);
  assert.equal(bad.status, 404);
  const pre = await worker.fetch(new Request(`${BASE}/v3/users/sleep`, { method: "OPTIONS" }), e);
  assert.equal(pre.status, 204);
  assert.match(pre.headers.get("Access-Control-Allow-Headers"), /Authorization/);
});

test("Trennen widerruft bei Polar und löscht Zugang und Gerät", async () => {
  const e = env();
  const calls = [];
  const key = await connectAll(e, calls);
  const r = await worker.fetch(new Request(`${BASE}/disconnect`, { method: "POST", headers: { Authorization: `Bearer ${key}` } }), e);
  assert.equal(r.status, 200);
  assert.ok(calls.some((c) => c.url.endsWith("/v3/users/4711") && c.init.method === "DELETE"));
  assert.ok(!e.POLAR_KV.m.has("polar"));
  assert.ok(![...e.POLAR_KV.m.keys()].some((k) => k.startsWith("device:")));
});
