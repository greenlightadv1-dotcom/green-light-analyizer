"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { GLamp, type GLampState } from "@/components/g/GLamp";
import { siteUrl } from "@/lib/constants/site";
import {
  DISCORD_COMMUNITY_URL,
  INSTAGRAM_URL,
  SOCIAL_HANDLE,
  TIKTOK_URL,
  WHATSAPP_MESSAGE_URL,
  YOUTUBE_URL,
} from "@/lib/constants/social";
import "./links.css";

/* ------------------------------------------------------------------ icons */

function GlobeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3Z" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M17.5 14.4c-.3-.1-1.7-.8-1.9-.9-.3-.1-.4-.1-.6.1-.2.3-.7.9-.8 1-.1.2-.3.2-.6.1-.3-.1-1.2-.4-2.2-1.4-.8-.7-1.4-1.6-1.5-1.9-.2-.3 0-.5.1-.6l.4-.5c.1-.1.2-.3.2-.4.1-.2 0-.3 0-.4L10 7.7c-.1-.3-.3-.3-.5-.3h-.4c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2s1 2.5 1.1 2.7c.1.2 2 3 4.7 4.2.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.5-.1 1.7-.7 1.9-1.4.2-.6.2-1.2.2-1.3-.1-.2-.3-.2-.6-.4Z" />
      <path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3.1.8.8-3-.2-.3A8.2 8.2 0 1 1 12 20.2Z" />
    </svg>
  );
}

function DiscordIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M20.3 5.4A17.6 17.6 0 0 0 15.9 4c-.2.4-.4.9-.6 1.3a16.3 16.3 0 0 0-4.7 0A8.2 8.2 0 0 0 10 4a17.6 17.6 0 0 0-4.4 1.4C2.9 9.1 2.2 12.7 2.5 16.3a17.7 17.7 0 0 0 5.4 2.7c.4-.6.8-1.2 1.1-1.9-.6-.2-1.2-.5-1.8-.9l.4-.3a12.6 12.6 0 0 0 10.8 0l.4.3c-.6.4-1.2.7-1.8.9.3.7.7 1.3 1.1 1.9a17.6 17.6 0 0 0 5.4-2.7c.4-4.2-.7-7.7-2.2-10.9ZM9.7 14.2c-.8 0-1.5-.8-1.5-1.7s.7-1.7 1.5-1.7 1.5.8 1.5 1.7-.7 1.7-1.5 1.7Zm4.6 0c-.8 0-1.5-.8-1.5-1.7s.7-1.7 1.5-1.7 1.5.8 1.5 1.7-.7 1.7-1.5 1.7Z" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5.2" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function TikTokIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12.53.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07Z" />
    </svg>
  );
}

function YouTubeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <rect x="1.5" y="4.5" width="21" height="15" rx="4.5" fill="currentColor" />
      <path d="M10 8.8v6.4l5.6-3.2L10 8.8Z" fill="#fff" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M7 17 17 7M9 7h8v8" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" />
      <path d="M5 12.5V18a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-5.5" />
    </svg>
  );
}

/* ------------------------------------------------------------------ data */

type LinkItem = {
  id: string;
  href: string;
  title: string;
  /** Second line: the handle or the English name. Always left-to-right. */
  sub: string;
  icon: ReactNode;
  /** Class that colours the icon chip and the hover glow. */
  tone: string;
  featured?: boolean;
};

function siteHost() {
  try {
    return new URL(siteUrl()).host.replace(/^www\./, "");
  } catch {
    return "greenlightadvs.com";
  }
}

const LINKS: LinkItem[] = [
  {
    id: "site",
    href: "/",
    title: "ادخل موقع Green Light",
    sub: siteHost(),
    icon: <GlobeIcon />,
    tone: "tone-site",
    featured: true,
  },
  { id: "whatsapp", href: WHATSAPP_MESSAGE_URL, title: "كلّمنا واتساب", sub: "WhatsApp", icon: <WhatsAppIcon />, tone: "tone-whatsapp" },
  { id: "discord", href: DISCORD_COMMUNITY_URL, title: "انضم لمجتمعنا على ديسكورد", sub: "Discord", icon: <DiscordIcon />, tone: "tone-discord" },
  { id: "instagram", href: INSTAGRAM_URL, title: "إنستجرام", sub: SOCIAL_HANDLE, icon: <InstagramIcon />, tone: "tone-instagram" },
  { id: "tiktok", href: TIKTOK_URL, title: "تيك توك", sub: SOCIAL_HANDLE, icon: <TikTokIcon />, tone: "tone-tiktok" },
  { id: "youtube", href: YOUTUBE_URL, title: "يوتيوب", sub: SOCIAL_HANDLE, icon: <YouTubeIcon />, tone: "tone-youtube" },
];

/** Fixed positions so the server and client render the same sparks. */
const SPARKS = Array.from({ length: 14 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  delay: (i * 1.7) % 9,
  duration: 9 + ((i * 5) % 7),
  size: 2 + (i % 3),
}));

/* ------------------------------------------------------------------ view */

export function LinksView() {
  const reduce = useReducedMotion();
  const [gState, setGState] = useState<GLampState>("idle");
  const [shared, setShared] = useState<"idle" | "copied">("idle");
  const resetTimer = useRef<number | null>(null);

  // G says hello once it has landed.
  useEffect(() => {
    const hello = window.setTimeout(() => setGState("wake"), reduce ? 0 : 900);
    const settle = window.setTimeout(() => setGState("idle"), reduce ? 0 : 1700);
    return () => {
      window.clearTimeout(hello);
      window.clearTimeout(settle);
    };
  }, [reduce]);

  const pulse = useCallback((state: GLampState, ms: number) => {
    setGState(state);
    if (resetTimer.current) window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => setGState("idle"), ms);
  }, []);

  useEffect(() => () => {
    if (resetTimer.current) window.clearTimeout(resetTimer.current);
  }, []);

  const share = useCallback(async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Green Light", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShared("copied");
      window.setTimeout(() => setShared("idle"), 2000);
    } catch {
      // The person closed the share sheet, or the clipboard is blocked: nothing to do.
    }
  }, []);

  const spotlight = (e: ReactPointerEvent<HTMLAnchorElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  const list: Variants = {
    hidden: {},
    show: { transition: { staggerChildren: reduce ? 0 : 0.07, delayChildren: reduce ? 0 : 0.55 } },
  };
  const item: Variants = reduce
    ? { hidden: { opacity: 0 }, show: { opacity: 1 } }
    : {
        hidden: { opacity: 0, y: 22, filter: "blur(8px)" },
        show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { type: "spring", stiffness: 260, damping: 24 } },
      };

  return (
    <div className="gl-links" dir="rtl" lang="ar">
      {/* Ambient background: drifting light, a faint grid and rising sparks. */}
      <div className="gl-links-bg" aria-hidden>
        <span className="aurora aurora-a" />
        <span className="aurora aurora-b" />
        <span className="aurora aurora-c" />
        <span className="grid" />
        {SPARKS.map((s, i) => (
          <span
            key={i}
            className="spark"
            style={{
              left: `${s.left}%`,
              width: s.size,
              height: s.size,
              animationDelay: `${s.delay}s`,
              animationDuration: `${s.duration}s`,
            }}
          />
        ))}
      </div>

      <main className="gl-links-main">
        <div className="gl-links-top">
          <button type="button" onClick={share} className="gl-share" aria-label="شارك الصفحة">
            <ShareIcon />
            <span>{shared === "copied" ? "اتنسخ اللينك" : "شارك"}</span>
          </button>
        </div>

        <motion.button
          type="button"
          className="gl-hero-g"
          aria-label="G"
          onClick={() => pulse("happy", 1400)}
          initial={reduce ? false : { scale: 0.3, opacity: 0, rotate: -25, y: 30 }}
          animate={{ scale: 1, opacity: 1, rotate: 0, y: 0 }}
          transition={{ type: "spring", stiffness: 180, damping: 14, delay: 0.1 }}
        >
          <span className="halo" aria-hidden />
          <span className="halo halo-2" aria-hidden />
          <GLamp size={112} state={gState} ring surface="dark" />
        </motion.button>

        <motion.div
          className="gl-id"
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          <h1 dir="ltr">
            Green <span>Light</span>
          </h1>
          <p className="tagline">مدير أعمال ذكي لكل صانع محتوى</p>
          <p className="tagline-en" dir="ltr">Your personal business manager</p>
        </motion.div>

        <motion.ul className="gl-list" variants={list} initial="hidden" animate="show">
          {LINKS.map((l) => {
            const external = /^https?:/.test(l.href);
            return (
              <motion.li key={l.id} variants={item}>
                <a
                  href={l.href}
                  {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  className={`gl-link ${l.tone}${l.featured ? " is-featured" : ""}`}
                  onPointerMove={spotlight}
                  onPointerEnter={() => setGState(l.featured ? "happy" : "listening")}
                  onPointerLeave={() => setGState("idle")}
                  onClick={() => pulse("happy", 1200)}
                >
                  <span className="chip">{l.icon}</span>
                  <span className="text">
                    <span className="title">{l.title}</span>
                    <span className="sub" dir="ltr">{l.sub}</span>
                  </span>
                  <span className="go">
                    <ArrowIcon />
                  </span>
                </a>
              </motion.li>
            );
          })}
        </motion.ul>

        <motion.footer
          className="gl-links-foot"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2, duration: 0.8 }}
        >
          <span className="dot" aria-hidden />
          <span dir="ltr">© {new Date().getFullYear()} Green Light</span>
        </motion.footer>
      </main>
    </div>
  );
}
