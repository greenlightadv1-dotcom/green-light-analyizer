import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createECDH,
  createDecipheriv,
  createPublicKey,
  hkdfSync,
  randomBytes,
  verify as cryptoVerify,
} from "node:crypto";
import {
  cleanVapidKey,
  derivePublicKey,
  buildPushRequest,
  encryptPayload,
  fromBase64Url,
  toBase64Url,
  vapidHeaders,
  type VapidConfig,
} from "./webpush.ts";

function b64url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** A fake browser subscription: a real P-256 keypair + 16-byte auth secret. */
function makeSubscription() {
  const ua = createECDH("prime256v1");
  ua.generateKeys();
  const auth = randomBytes(16);
  return {
    uaPrivate: ua,
    sub: {
      endpoint: "https://fcm.googleapis.com/fcm/send/abc123",
      p256dh: b64url(ua.getPublicKey()),
      auth: b64url(auth),
    },
  };
}

function makeVapid(): VapidConfig {
  const v = createECDH("prime256v1");
  v.generateKeys();
  return {
    publicKey: b64url(v.getPublicKey()),
    privateKey: b64url(v.getPrivateKey()),
    subject: "mailto:ops@greenlightadvs.com",
  };
}

/** UA-side decryption of an aes128gcm body — the mirror of encryptPayload. */
function decrypt(uaPrivate: ReturnType<typeof createECDH>, auth: Buffer, uaPublic: Buffer, body: Buffer): string {
  const salt = body.subarray(0, 16);
  const idlen = body.readUInt8(20);
  const serverPublic = body.subarray(21, 21 + idlen);
  const ciphertext = body.subarray(21 + idlen);

  const shared = uaPrivate.computeSecret(serverPublic);
  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\x00"), uaPublic, serverPublic]);
  const ikm = Buffer.from(hkdfSync("sha256", shared, auth, keyInfo, 32));
  const cek = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\x00"), 16));
  const nonce = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\x00"), 12));

  const tag = ciphertext.subarray(ciphertext.length - 16);
  const data = ciphertext.subarray(0, ciphertext.length - 16);
  const decipher = createDecipheriv("aes-128-gcm", cek, nonce);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(data), decipher.final()]);
  // strip the trailing 0x02 last-record delimiter
  let end = plain.length;
  while (end > 0 && plain[end - 1] === 0x00) end--;
  return plain.subarray(0, end - 1).toString("utf8");
}

test("base64url round-trips", () => {
  const b = randomBytes(40);
  assert.deepEqual(fromBase64Url(toBase64Url(b)), b);
});

test("encrypted payload decrypts back to the original on the UA side", () => {
  const { uaPrivate, sub } = makeSubscription();
  const message = JSON.stringify({ title: "صفقة جديدة", body: "عرض رعاية جديد وصل", url: "/inbox" });
  const body = encryptPayload(sub, message);
  const recovered = decrypt(uaPrivate, fromBase64Url(sub.auth), fromBase64Url(sub.p256dh), body);
  assert.equal(recovered, message);
});

test("a fresh salt and server key are used each time (no nonce reuse)", () => {
  const { sub } = makeSubscription();
  const a = encryptPayload(sub, "x");
  const b = encryptPayload(sub, "x");
  assert.notDeepEqual(a.subarray(0, 16), b.subarray(0, 16)); // salt differs
  assert.notDeepEqual(a.subarray(21, 86), b.subarray(21, 86)); // server public differs
});

test("the aes128gcm header is well-formed (rs=4096, idlen=65)", () => {
  const { sub } = makeSubscription();
  const body = encryptPayload(sub, "hi");
  assert.equal(body.readUInt32BE(16), 4096);
  assert.equal(body.readUInt8(20), 65);
});

test("VAPID header is a verifiable ES256 JWT with the right claims", () => {
  const vapid = makeVapid();
  const now = 1_700_000_000_000;
  const { Authorization } = vapidHeaders("https://fcm.googleapis.com/fcm/send/abc", vapid, now);
  const m = /^vapid t=([^,]+), k=(.+)$/.exec(Authorization);
  assert.ok(m, "header shape");
  const [, jwt, k] = m!;
  assert.equal(k, vapid.publicKey);

  const [h, p, s] = jwt.split(".");
  const claims = JSON.parse(fromBase64Url(p).toString("utf8"));
  assert.equal(claims.aud, "https://fcm.googleapis.com");
  assert.equal(claims.sub, vapid.subject);
  assert.equal(claims.exp, Math.floor(now / 1000) + 12 * 60 * 60);

  // verify the signature against the VAPID public key
  const pub = fromBase64Url(vapid.publicKey);
  const keyObj = createPublicKey({
    format: "jwk",
    key: { kty: "EC", crv: "P-256", x: toBase64Url(pub.subarray(1, 33)), y: toBase64Url(pub.subarray(33, 65)) },
  });
  const ok = cryptoVerify("sha256", Buffer.from(`${h}.${p}`), { key: keyObj, dsaEncoding: "ieee-p1363" }, fromBase64Url(s));
  assert.equal(ok, true);
});

test("buildPushRequest carries the required headers", () => {
  const { sub } = makeSubscription();
  const req = buildPushRequest(sub, "hi", makeVapid());
  assert.equal(req.endpoint, sub.endpoint);
  assert.equal(req.headers["Content-Encoding"], "aes128gcm");
  assert.equal(req.headers["Content-Type"], "application/octet-stream");
  assert.ok(req.headers.Authorization.startsWith("vapid t="));
  assert.ok(Buffer.isBuffer(req.body));
});

test("cleanVapidKey strips whitespace, quotes, padding and standard-base64 characters", () => {
  assert.equal(cleanVapidKey('  "ab+c/d==" \n'), "ab-c_d");
  assert.equal(cleanVapidKey("plain-Key_1"), "plain-Key_1");
});

test("derivePublicKey yields the public half of the private key", () => {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const priv = toBase64Url(ecdh.getPrivateKey());
  assert.equal(derivePublicKey(priv), toBase64Url(ecdh.getPublicKey()));
  assert.throws(() => derivePublicKey("abc"), /32 bytes/);
});
