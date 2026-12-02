/**
 * Browser-side Web Push helpers (no "use server"): register the service
 * worker, detect platform/install state, subscribe/unsubscribe, and sync the
 * subscription to the server. Kept framework-free so the component stays thin.
 */

export type EnableResult =
  | { ok: true }
  | { ok: false; reason: "denied" | "unsupported" | "unconfigured" | "error" };

export function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/** True when running as an installed PWA (added to home screen / standalone window). */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

/** iOS needs the site added to the home screen before Web Push is available at all. */
export function iosNeedsInstall(): boolean {
  return isIos() && !isStandalone();
}

function vapidPublicKey(): string | undefined {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
}

export function pushAvailable(): boolean {
  return Boolean(vapidPublicKey());
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(normalized);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export async function currentPermission(): Promise<NotificationPermission | "unsupported"> {
  if (!pushSupported()) return "unsupported";
  return Notification.permission;
}

/**
 * A browser subscription is bound to the VAPID public key it was created with;
 * the push service rejects (VapidPkHashMismatch) any send signed with another.
 * After a key rotation the old subscription must be replaced, not reused.
 */
const KEY_MARKER = "gl:push:vapid-key";

function matchesCurrentKey(sub: PushSubscription, key: string): boolean {
  const bound = sub.options?.applicationServerKey;
  if (!bound) {
    // Some browsers (iOS Safari) do not expose the bound key. Fall back to the
    // key we recorded when we subscribed; no record means a pre-rotation
    // subscription, so treat it as stale and replace it once.
    try {
      return localStorage.getItem(KEY_MARKER) === key;
    } catch {
      return false;
    }
  }
  const a = new Uint8Array(bound);
  const b = urlBase64ToUint8Array(key);
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

export async function isSubscribed(): Promise<boolean> {
  if (!pushSupported()) return false;
  const key = vapidPublicKey();
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return false;
  if (!key || matchesCurrentKey(sub, key)) return true;
  // Stale subscription from before a key rotation. Permission is already
  // granted, so re-subscribe silently; otherwise ask again via the card.
  if (Notification.permission === "granted") return (await enablePush()).ok;
  return false;
}

export async function enablePush(): Promise<EnableResult> {
  if (!pushSupported()) return { ok: false, reason: "unsupported" };
  const key = vapidPublicKey();
  if (!key) return { ok: false, reason: "unconfigured" };

  try {
    const reg = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;

    const permission = await Notification.requestPermission();
    if (permission !== "granted") return { ok: false, reason: "denied" };

    let sub = await reg.pushManager.getSubscription();
    if (sub && !matchesCurrentKey(sub, key)) {
      const staleEndpoint = sub.endpoint;
      await sub.unsubscribe();
      await fetch("/api/push/unsubscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ endpoint: staleEndpoint }),
      }).catch(() => undefined);
      sub = null;
    }
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        // Uint8Array is a valid BufferSource; the cast only bridges the TS 5.7
        // ArrayBufferLike-generic mismatch against the DOM lib's signature.
        applicationServerKey: urlBase64ToUint8Array(key) as BufferSource,
      });
    }

    const json = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
    const res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
    });
    if (!res.ok) return { ok: false, reason: "error" };
    try {
      localStorage.setItem(KEY_MARKER, key);
    } catch {
      /* private mode: next load simply re-subscribes once more */
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: "error" };
  }
}

export async function disablePush(): Promise<void> {
  if (!pushSupported()) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    const endpoint = sub.endpoint;
    await sub.unsubscribe();
    await fetch("/api/push/unsubscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ endpoint }),
    });
  } catch {
    /* best effort */
  }
}
