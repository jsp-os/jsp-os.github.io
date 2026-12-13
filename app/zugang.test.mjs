import { test } from "node:test";
import assert from "node:assert/strict";
import * as Z from "./zugangkrypto.js";

const site = { s: Z.b64(Z.randomBytes(16)), n: 1000 };

async function vault() {
  const siteRaw = await Z.siteKeyFromShared("gemeinsam", site.s, site.n);
  return {
    siteKey: Z.b64(siteRaw),
    appKey: Z.b64(Z.randomBytes(32)),
    hmac: Z.b64(Z.randomBytes(32)),
    site,
    users: [{ email: "Anna@Beispiel.at " }, { email: "ben@beispiel.de" }],
  };
}

test("Zugangscode: immer gleich je E-Mail, 8 Zeichen aus dem Alphabet ohne Verwechsler", async () => {
  const h = Z.randomBytes(32);
  const a = await Z.codeFor(h, "anna@beispiel.at");
  assert.equal(a, await Z.codeFor(h, "  ANNA@beispiel.AT"));
  assert.equal(Z.ALPHABET.length, 32);
  assert.match(a, /^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{8}$/);
  for (let i = 0; i < 200; i++) assert.equal((await Z.codeFor(h, `n${i}@x.at`)).length, 8);
  assert.notEqual(a, await Z.codeFor(h, "ben@beispiel.de"));
  assert.notEqual(a, await Z.codeFor(Z.randomBytes(32), "anna@beispiel.at"));
  assert.equal(Z.formatCode(a.toLowerCase()), `${a.slice(0, 4)}-${a.slice(4)}`);
  assert.equal(Z.cleanCode(" k7qm-xpa4 "), "K7QMXPA4");
});

test("Zugangscode: E-Mail + Code öffnen Website und App, falscher Code oder fremde E-Mail nicht", async () => {
  const v = await vault();
  const pub = await Z.buildPublic(v);
  assert.equal(pub.users.length, 2);
  assert.ok(!JSON.stringify(pub).includes("beispiel"), "keine E-Mail in zugang.json");
  const code = await Z.codeFor(Z.unb64(v.hmac), "anna@beispiel.at");
  const siteRaw = await Z.siteFromPersonal(pub, " ANNA@beispiel.at", Z.formatCode(code).toLowerCase());
  assert.equal(Z.b64(siteRaw), v.siteKey);
  assert.equal(Z.b64(await Z.appFromSite(pub, siteRaw)), v.appKey);
  const wrong = code.slice(0, 7) + (code[7] === "A" ? "B" : "A");
  await assert.rejects(Z.siteFromPersonal(pub, "anna@beispiel.at", wrong));
  await assert.rejects(Z.siteFromPersonal(pub, "carla@beispiel.at", code), /unbekannt/);
});

test("Zugangscode: gemeinsamer Website-Code öffnet die App weiterhin (parallel)", async () => {
  const v = await vault();
  const pub = await Z.buildPublic(v);
  const siteRaw = await Z.siteKeyFromShared("gemeinsam", pub.site.s, pub.site.n);
  assert.equal(Z.b64(await Z.appFromSite(pub, siteRaw)), v.appKey);
  await assert.rejects(Z.appFromSite(pub, await Z.siteKeyFromShared("falsch", pub.site.s, pub.site.n)));
});

test("Zugangscode: Programm der App ver- und entschlüsseln", async () => {
  const k = Z.randomBytes(32);
  const box = await Z.sealBundle(k, "export const x = 1; // äöü");
  assert.equal(await Z.openBundle(k, box), "export const x = 1; // äöü");
  await assert.rejects(Z.openBundle(Z.randomBytes(32), box));
});
