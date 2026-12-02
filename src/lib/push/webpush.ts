import {
  createECDH,
  createPrivateKey,
  createCipheriv,
  hkdfSync,
  randomBytes,
  sign as cryptoSign,
} from "node:crypto";

/**
 * Web Push, implemented on Node's built-in crypto — no `web-push` dependency.
 *
 * Why hand-rolled: this project installs packages through a locked allowlist,
 * and adding a dependency means a lockfile change we can't make here. The spec
 * is small and stable: VAPID (RFC 8292) for the Authorization header, and
 * aes128gcm (RFC 8188) keyed per RFC 8291 for the encrypted payload. Node's
 * crypto has every primitive (P-256 ECDH, HKDF-SHA-256, AES-128-GCM, ES256),
 * so this is ~120 lines rather than a library. `webpush.test.ts` round-trips a
 * real encrypt→decrypt against a generated UA keypair to prove it.
 *
 * This module is pure (no I/O): it builds the request; send.ts does the fetch.
 */

export type PushSubscriptionKeys = { endpoint: string; p256dh: string; auth: string };
export type VapidConfig = { publicKey: string; privateKey: string; subject: string };
export type PushRequest = { endpoint: string; headers: Record<string, string>; body: Buffer };

// ---- base64url helpers -----------------------------------------------------

export function toBase64Url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64Url(value: string): Buffer {
  return Buffer.from(value, "base64url");
}

/**
 * Env values pasted into a dashboard often carry a trailing newline, quotes or
 * standard-base64 characters. Normalise them to plain base64url so a harmless
 * paste artefact never breaks signing.
 */
export function cleanVapidKey(value: string): string {
  return value
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\s+/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

// ---- VAPID (RFC 8292) ------------------------------------------------------

/** The push-service origin, which is the JWT `aud`. */
function endpointAudience(endpoint: string): string {
  const u = new URL(endpoint);
  return `${u.protocol}//${u.host}`;
}

/**
 * The public key is a pure function of the private key, so derive it instead of
 * trusting a second env var. A VAPID_PUBLIC_KEY that does not belong to the
 * private key makes the push service answer VapidPkHashMismatch forever.
 */
export function derivePublicKey(privateKey: string): string {
  const priv = fromBase64Url(privateKey);
  if (priv.length !== 32) {
    throw new Error(`VAPID_PRIVATE_KEY must decode to 32 bytes (got ${priv.length} bytes)`);
  }
  const ecdh = createECDH("prime256v1");
  ecdh.setPrivateKey(priv);
  return toBase64Url(ecdh.getPublicKey());
}

/** Imports a raw base64url VAPID keypair (65-byte public point, 32-byte d) as a Node private key. */
function vapidPrivateKey(publicKey: string, privateKey: string) {
  const pub = fromBase64Url(publicKey); // 0x04 || x(32) || y(32)
  const priv = fromBase64Url(privateKey);
  // Report only lengths, never key material, so the log can say which one is wrong.
  if (pub.length !== 65 || pub[0] !== 0x04) {
    throw new Error(`VAPID_PUBLIC_KEY must decode to 65 bytes starting 0x04 (got ${pub.length} bytes)`);
  }
  if (priv.length !== 32) {
    throw new Error(`VAPID_PRIVATE_KEY must decode to 32 bytes (got ${priv.length} bytes)`);
  }
  return createPrivateKey({
    format: "jwk",
    key: {
      kty: "EC",
      crv: "P-256",
      d: toBase64Url(fromBase64Url(privateKey)),
      x: toBase64Url(pub.subarray(1, 33)),
      y: toBase64Url(pub.subarray(33, 65)),
    },
  });
}

/** `Authorization` + `Crypto-Key` VAPID headers for one endpoint. Expiry capped well under 24h. */
export function vapidHeaders(endpoint: string, vapid: VapidConfig, now = Date.now()): Record<string, string> {
  const header = toBase64Url(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payload = toBase64Url(
    Buffer.from(
      JSON.stringify({
        aud: endpointAudience(endpoint),
        exp: Math.floor(now / 1000) + 12 * 60 * 60,
        sub: vapid.subject,
      }),
    ),
  );
  const signingInput = `${header}.${payload}`;
  const signature = cryptoSign("sha256", Buffer.from(signingInput), {
    key: vapidPrivateKey(vapid.publicKey, vapid.privateKey),
    dsaEncoding: "ieee-p1363", // JOSE r||s, not DER
  });
  const jwt = `${signingInput}.${toBase64Url(signature)}`;
  return { Authorization: `vapid t=${jwt}, k=${vapid.publicKey}` };
}

// ---- Payload encryption (RFC 8291 keying + RFC 8188 aes128gcm) --------------

function hkdf(ikm: Buffer, salt: Buffer, info: Buffer, length: number): Buffer {
  return Buffer.from(hkdfSync("sha256", ikm, salt, info, length));
}

/**
 * Encrypts `payload` for a subscription, producing the aes128gcm body:
 *   salt(16) | rs(4) | idlen(1) | serverPublicKey(65) | ciphertext
 */
export function encryptPayload(sub: PushSubscriptionKeys, payload: string): Buffer {
  const uaPublic = fromBase64Url(sub.p256dh); // 65 bytes
  const authSecret = fromBase64Url(sub.auth); // 16 bytes

  const server = createECDH("prime256v1");
  server.generateKeys();
  const serverPublic = server.getPublicKey(); // uncompressed, 65 bytes
  const sharedSecret = server.computeSecret(uaPublic); // 32 bytes

  // RFC 8291: derive the input keying material from the ECDH secret + auth secret.
  const keyInfo = Buffer.concat([
    Buffer.from("WebPush: info\x00"),
    uaPublic,
    serverPublic,
  ]);
  const ikm = hkdf(sharedSecret, authSecret, keyInfo, 32);

  // RFC 8188: per-message salt, then CEK and nonce.
  const salt = randomBytes(16);
  const cek = hkdf(ikm, salt, Buffer.from("Content-Encoding: aes128gcm\x00"), 16);
  const nonce = hkdf(ikm, salt, Buffer.from("Content-Encoding: nonce\x00"), 12);

  // Single record: plaintext || 0x02 (last-record delimiter), no extra padding.
  const plaintext = Buffer.concat([Buffer.from(payload, "utf8"), Buffer.from([0x02])]);
  const cipher = createCipheriv("aes-128-gcm", cek, nonce);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);

  const recordSize = Buffer.alloc(4);
  recordSize.writeUInt32BE(4096, 0);
  return Buffer.concat([
    salt,
    recordSize,
    Buffer.from([serverPublic.length]), // idlen = 65
    serverPublic,
    ciphertext,
  ]);
}

/** Builds the full HTTP request (headers + body) to POST to the push service. */
export function buildPushRequest(
  sub: PushSubscriptionKeys,
  payload: string,
  vapid: VapidConfig,
  ttlSeconds = 24 * 60 * 60,
): PushRequest {
  const body = encryptPayload(sub, payload);
  return {
    endpoint: sub.endpoint,
    headers: {
      ...vapidHeaders(sub.endpoint, vapid),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(ttlSeconds),
      Urgency: "normal",
    },
    body,
  };
}
