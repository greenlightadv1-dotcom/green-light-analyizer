"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@/components/LocaleProvider";
import { GLamp, type GLampState } from "@/components/g/GLamp";
import { pageTipKey } from "@/lib/g/page-tips";
import { perch, springStep, type Spring } from "@/lib/g/flight";

export const TIPS_OFF_KEY = "gl.g.pageTips.off";
export const TIPS_SEEN_KEY = "gl.g.pageTips.seen";
const VISITS_KEY = "gl.g.visits";

/** True when the user asked the system for less motion. */
export function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduce(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduce;
}

function readList(store: Storage, key: string): string[] {
  try {
    return JSON.parse(store.getItem(key) ?? "[]") as string[];
  } catch {
    return [];
  }
}
function addToList(store: Storage, key: string, value: string) {
  try {
    store.setItem(key, JSON.stringify([...readList(store, key), value].slice(-60)));
  } catch {
    /* storage blocked */
  }
}
function tipsOff(): boolean {
  try {
    return window.localStorage.getItem(TIPS_OFF_KEY) === "1";
  } catch {
    return false;
  }
}

/** The visible "nest" G lives in: the Ask G pill on wide screens, the tab bar on phones. */
function findNest(): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>("[data-g-nest]")) {
    const b = el.getBoundingClientRect();
    if (b.width > 0 && b.height > 0) return el;
  }
  return null;
}

type Trip = {
  el: Element;
  /** Dictionary key of what G says there; empty for a quiet look. */
  say: string;
  /** The page tip carries "ask / hide / stop" buttons on wide screens. */
  tip: boolean;
  /** How long G stays once it has landed (ms). */
  stay: number;
};

/**
 * G flies, as in the approved demo. It lives in its nest (the Ask G pill or
 * the phone tab bar). When a page opens it flies out to the page heading and
 * says the page's one line; as you scroll, it perches on the edge of a card
 * that has something worth a word (each once per session), then flies home.
 * It perches on card borders, so it never sits on a button, and on phones
 * its speech bubble lets taps pass through. Tapping G opens the assistant.
 * Page tips "off" keeps G home; reduced motion never mounts this at all.
 */
export function GFlyer({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation();
  const pathname = usePathname() ?? "/";
  const wrap = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [out, setOut] = useState(false);
  const [lamp, setLamp] = useState<GLampState>("idle");
  const [bubble, setBubble] = useState<{ key: string; tip: boolean } | null>(null);
  const [wide, setWide] = useState(true);

  // The flight lives in refs so the animation never waits on React.
  const g = useRef<Spring>({ x: 0, y: 0, vx: 0, vy: 0 });
  const trip = useRef<Trip | null>(null);
  const phase = useRef<"home" | "going" | "landed" | "returning">("home");
  const landedAt = useRef(0);
  const raf = useRef(0);
  const visited = useRef(new Set<string>());

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const size = wide ? 38 : 30;

  // ---- the animation loop: runs only while G is away from its nest ----
  const tick = useRef<(now: number) => void>(() => {});
  useEffect(() => {
    let last = performance.now();
    tick.current = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const W = window.innerWidth;
      const H = window.innerHeight;
      const nest = findNest();
      const home = nest
        ? (() => {
            const b = nest.getBoundingClientRect();
            return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
          })()
        : null;

      let target = home;
      const p = phase.current;
      const cur = trip.current;
      if ((p === "going" || p === "landed") && cur) {
        const b = cur.el.getBoundingClientRect();
        const gone = !cur.el.isConnected || b.bottom < 40 || b.top > H - 60;
        if (gone) {
          sendHome();
        } else {
          const rtl = document.documentElement.dir === "rtl";
          const v = { W, H, r: size / 2, rtl, wide: W >= 1024 };
          if (cur.el.tagName === "H1") {
            const range = document.createRange();
            range.selectNodeContents(cur.el);
            // A heading that mixes Arabic and English splits each line into
            // runs, so take the whole last line: every run on its row.
            const runs = [...range.getClientRects()].filter((q) => q.width > 0);
            let lastLine: { left: number; right: number; top: number; bottom: number } | null = null;
            if (runs.length) {
              const bottom = Math.max(...runs.map((q) => q.bottom));
              const row = runs.filter((q) => q.bottom > bottom - 8);
              lastLine = {
                left: Math.min(...row.map((q) => q.left)),
                right: Math.max(...row.map((q) => q.right)),
                top: Math.min(...row.map((q) => q.top)),
                bottom,
              };
            }
            target = perch("heading", b, lastLine, v);
          } else target = perch("card", b, null, v);
          if (p === "landed") target = { x: target.x, y: target.y + Math.sin(now / 380) * 2.2 };
        }
      }
      if (!target) {
        // No nest on screen (the window changed size mid-flight): just land.
        phase.current = "home";
        trip.current = null;
        setOut(false);
        setBubble(null);
        document.documentElement.removeAttribute("data-g-out");
        return;
      }

      g.current = springStep(g.current, target, dt);
      const s = g.current;
      const dist = Math.hypot(target.x - s.x, target.y - s.y);
      const speed = Math.hypot(s.vx, s.vy);

      if (phase.current === "going" && dist < 6 && speed < 120) {
        phase.current = "landed";
        landedAt.current = now;
        if (cur?.say) {
          setBubble({ key: cur.say, tip: cur.tip });
          setLamp("speaking");
          window.setTimeout(() => setLamp((v) => (v === "speaking" ? "idle" : v)), 1600);
        } else setLamp("idle");
      }
      if (phase.current === "landed" && cur && now - landedAt.current > cur.stay) sendHome();
      if (phase.current === "returning" && dist < 1.5 && speed < 40) {
        phase.current = "home";
        setOut(false);
        setLamp("idle");
        document.documentElement.removeAttribute("data-g-out");
        return; // back in the nest: stop animating
      }

      // tilt into the direction of travel, stretch a little with speed
      const tilt = Math.max(-0.35, Math.min(0.35, s.vx / 2400));
      const stretch = Math.min(0.18, speed / 4000);
      const el = wrap.current;
      if (el) {
        el.style.transform = `translate(${s.x - size / 2}px, ${s.y - size / 2}px) rotate(${tilt}rad) scale(${1 - stretch * 0.5}, ${1 + stretch * 0.4})`;
      }
      const bb = bubbleRef.current;
      if (bb) {
        const bw = bb.offsetWidth;
        const bh = bb.offsetHeight;
        const gap = size / 2 + 12;
        const rtl = document.documentElement.dir === "rtl";
        // Beside G on the reading side first, then above, then below.
        let bx = rtl ? s.x - gap - bw : s.x + gap;
        let by = s.y - bh / 2;
        if (bx < 12 || bx + bw > W - 12) {
          bx = s.x - bw / 2;
          // Phones keep the header's buttons clear: below G first, then above.
          const below = s.y + gap;
          const above = s.y - gap - bh;
          if (W < 1024) by = below + bh <= H - 96 ? below : above;
          else by = above >= 72 ? above : below;
        }
        bx = Math.min(Math.max(bx, 12), W - bw - 12);
        by = Math.min(Math.max(by, 12), H - bh - (W >= 1024 ? 12 : 96));
        bb.style.transform = `translate(${bx}px, ${by}px)`;
      }
      raf.current = requestAnimationFrame((n) => tick.current(n));
    };
  });

  function sendHome() {
    if (phase.current === "home") return;
    phase.current = "returning";
    trip.current = null;
    setBubble(null);
    setLamp("happy");
  }

  function fly(next: Trip) {
    if (phase.current !== "home") return;
    const nest = findNest();
    if (!nest) return;
    const b = nest.getBoundingClientRect();
    g.current = { x: b.left + b.width / 2, y: b.top + b.height / 2, vx: 0, vy: 0 };
    trip.current = next;
    phase.current = "going";
    setLamp("happy");
    setOut(true);
    document.documentElement.setAttribute("data-g-out", "");
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame((n) => tick.current(n));
  }

  // ---- when a page opens: fly to its heading and say the page's line ----
  useEffect(() => {
    visited.current = new Set();
    if (tipsOff()) return;
    const key = pageTipKey(pathname);
    const start = window.setTimeout(() => {
      const heading = document.querySelector("main h1");
      if (!heading) return;
      const b = heading.getBoundingClientRect();
      if (b.top < 40 || b.top > window.innerHeight * 0.7) return;
      const seen = readList(window.sessionStorage, TIPS_SEEN_KEY).includes(key);
      if (!seen) addToList(window.sessionStorage, TIPS_SEEN_KEY, key);
      fly({ el: heading, say: seen ? "" : key, tip: !seen, stay: seen ? 1800 : window.innerWidth >= 1024 ? 8000 : 5500 });
    }, 900);
    return () => {
      window.clearTimeout(start);
      trip.current = null;
      if (phase.current !== "home") {
        phase.current = "returning";
        setBubble(null);
      }
    };
  }, [pathname]);

  // ---- while scrolling: perch on a card that has something to say ----
  useEffect(() => {
    let timer = 0;
    const look = () => {
      if (phase.current !== "home" || tipsOff()) return;
      const H = window.innerHeight;
      const done = readList(window.sessionStorage, VISITS_KEY);
      for (const el of document.querySelectorAll<HTMLElement>("main [data-g-say]")) {
        const say = el.dataset.gSay ?? "";
        const id = `${pageTipKey(pathname)}|${say}`;
        if (!say || visited.current.has(id) || done.includes(id)) continue;
        const b = el.getBoundingClientRect();
        if (b.width === 0 || b.top < H * 0.15 || b.top > H * 0.62) continue;
        visited.current.add(id);
        addToList(window.sessionStorage, VISITS_KEY, id);
        fly({ el, say, tip: false, stay: 5200 });
        return;
      }
    };
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(look, 650);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    // Also look now and then without scrolling, once G is back home.
    const every = window.setInterval(look, 3000);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
      window.clearInterval(every);
    };
  }, [pathname]);

  // Stop the loop and give the nest its G back when this unmounts.
  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current);
      document.documentElement.removeAttribute("data-g-out");
    },
    [],
  );

  return (
    <>
      <div
        ref={wrap}
        className="g-flyer pointer-events-none fixed left-0 top-0 z-40 flex"
        style={{ width: size, height: size, opacity: out ? 1 : 0, visibility: out ? "visible" : "hidden" }}
        aria-hidden={!out}
      >
        <button
          type="button"
          tabIndex={-1}
          aria-label={t("g.open")}
          onClick={() => {
            sendHome();
            onOpen();
          }}
          className="pointer-events-auto absolute -inset-1.5 rounded-full"
          disabled={!out}
        />
        <GLamp size={size} state={lamp} className="pointer-events-none" />
      </div>
      {bubble ? (
        <div
          ref={bubbleRef}
          role="status"
          className={`g-say fixed left-0 top-0 z-40 max-w-[min(300px,calc(100vw-24px))] rounded-[20px] border border-line bg-surface/95 p-3 ps-4 text-sm leading-relaxed text-fg shadow-overlay backdrop-blur-xl ${
            wide && bubble.tip ? "" : "pointer-events-none"
          }`}
        >
          <p className="text-[11px] font-semibold tracking-wide text-accent">G</p>
          <TypedLine key={bubble.key} line={t(bubble.key)} />
          {wide && bubble.tip ? (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  sendHome();
                  onOpen();
                }}
                className="rounded-full bg-brand-green px-3 py-1 text-xs font-semibold text-ink hover:bg-[#57d61d] focus-visible:focus-ring"
              >
                {t("appShell.askAbout")}
              </button>
              <button type="button" onClick={sendHome} className="rounded-full px-2.5 py-1 text-xs font-medium text-fg-muted hover:bg-surface-hover hover:text-fg focus-visible:focus-ring">
                {t("appShell.hideTip")}
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    window.localStorage.setItem(TIPS_OFF_KEY, "1");
                  } catch {
                    /* ignore */
                  }
                  sendHome();
                }}
                className="rounded-full px-2.5 py-1 text-xs font-medium text-fg-muted hover:bg-surface-hover hover:text-fg focus-visible:focus-ring"
              >
                {t("appShell.muteTips")}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

/** G "types" its line, like on the landing; reduced motion shows it whole. */
export function TypedLine({ line }: { line: string }) {
  const [n, setN] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? line.length : 0,
  );
  useEffect(() => {
    const id = window.setInterval(() => {
      setN((v) => {
        if (v >= line.length) {
          window.clearInterval(id);
          return v;
        }
        return v + 2;
      });
    }, 24);
    return () => window.clearInterval(id);
  }, [line]);
  return <p className="mt-0.5 min-h-[1.5em]">{line.slice(0, n)}</p>;
}
