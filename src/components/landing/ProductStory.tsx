"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { useTranslation } from "@/components/LocaleProvider";

const SCENES = [
  { title: "landing.how1Title", body: "landing.how1Body" },
  { title: "landing.how2Title", body: "landing.how2Body" },
  { title: "landing.how3Title", body: "landing.how3Body" },
] as const;

const SCENE_MS = 5000;

/** A grey placeholder line. Bars stand in for text so no figure can be mistaken for real data. */
function Bar({ w, className = "" }: { w: string; className?: string }) {
  return <span aria-hidden className={`block h-2 rounded-full bg-line ${className}`} style={{ width: w }} />;
}

/** Scene 1: an email arrives and becomes a deal room. */
function EmailToRoom({ still }: { still: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="flex h-full items-center justify-center gap-3 sm:gap-6">
      <motion.div
        initial={still ? false : { x: -24, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.6 }}
        className="w-[42%] max-w-[200px] rounded-2xl border border-line bg-surface p-4 shadow-sm"
      >
        <p className="text-[11px] font-semibold text-fg-muted">{t("landing.sceneEmail")}</p>
        <div className="mt-3 space-y-2">
          <Bar w="70%" />
          <Bar w="95%" />
          <Bar w="55%" />
        </div>
      </motion.div>
      <motion.span
        aria-hidden
        initial={still ? false : { opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.7, duration: 0.4 }}
        className="text-2xl text-accent rtl:-scale-x-100"
      >
        →
      </motion.span>
      <motion.div
        initial={still ? false : { x: 24, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ delay: 1, duration: 0.6 }}
        className="w-[42%] max-w-[200px] rounded-2xl bg-forest p-4 text-white"
      >
        <p className="text-[11px] font-semibold text-white/70">{t("landing.sceneRoom")}</p>
        <div className="mt-3 space-y-2">
          <span aria-hidden className="block h-2 w-[80%] rounded-full bg-white/30" />
          <span aria-hidden className="block h-2 w-[60%] rounded-full bg-white/30" />
          <span aria-hidden className="ms-auto block h-2 w-[45%] rounded-full bg-brand-green" />
        </div>
      </motion.div>
    </div>
  );
}

/** Scene 2: a price is recommended and the risk light settles on green. */
function PriceAndRisk({ still }: { still: boolean }) {
  const { t } = useTranslation();
  const lights = ["bg-danger", "bg-warning", "bg-brand-green"];
  return (
    <div className="flex h-full items-center justify-center">
      <div className="w-full max-w-[320px] rounded-2xl border border-line bg-surface p-5 shadow-sm">
        <p className="text-[11px] font-semibold text-fg-muted">{t("landing.scenePrice")}</p>
        <motion.span
          aria-hidden
          initial={still ? false : { width: 0 }}
          animate={{ width: "55%" }}
          transition={{ duration: 0.9 }}
          className="mt-3 block h-5 rounded-full bg-lime-soft ring-1 ring-brand-green/40"
        />
        <p className="mt-5 text-[11px] font-semibold text-fg-muted">{t("landing.sceneRisk")}</p>
        <div className="mt-3 flex gap-3">
          {lights.map((c, i) => (
            <motion.span
              key={c}
              aria-hidden
              initial={still ? false : { opacity: 0.2, scale: 0.9 }}
              animate={
                i === 2
                  ? { opacity: 1, scale: [0.9, 1.15, 1], boxShadow: "0 0 18px 4px rgba(98,232,35,0.55)" }
                  : { opacity: 0.25, scale: 1 }
              }
              transition={{ delay: i === 2 ? 1.1 : 0.2 * i, duration: 0.6 }}
              className={`h-8 w-8 rounded-full ${c}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Scene 3: a phone number typed into the chat is replaced by a lock chip. */
function MaskedChat({ still }: { still: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="flex h-full items-center justify-center">
      <div className="w-full max-w-[320px] space-y-3">
        <motion.div
          initial={still ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-[75%] rounded-2xl rounded-es-sm border border-line bg-surface p-3"
        >
          <Bar w="85%" />
          <Bar w="60%" className="mt-2" />
        </motion.div>
        <motion.div
          initial={still ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7, duration: 0.4 }}
          className="ms-auto w-[80%] rounded-2xl rounded-ee-sm bg-forest p-3 text-white"
        >
          <span aria-hidden className="block h-2 w-[70%] rounded-full bg-white/30" />
          <motion.span
            initial={still ? false : { opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 1.5, duration: 0.35 }}
            className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-brand-green px-3 py-1 text-xs font-semibold text-ink"
          >
            <span aria-hidden>🔒</span>
            {t("landing.sceneMasked")}
          </motion.span>
        </motion.div>
      </div>
    </div>
  );
}

/**
 * The product in three short animated scenes: an offer arrives, it is priced and
 * risk-rated, the chat stays masked. It is drawn with shapes and placeholder
 * bars on purpose: nothing here is sample data, so nothing can read as a real
 * number or a real person. Scenes advance on their own, can be picked by hand,
 * and sit still for visitors who ask their device to reduce motion.
 */
export function ProductStory() {
  const { t } = useTranslation();
  const reduce = useReducedMotion() ?? false;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (reduce || paused) return;
    const id = setTimeout(() => setI((n) => (n + 1) % SCENES.length), SCENE_MS);
    return () => clearTimeout(id);
  }, [i, reduce, paused]);

  const Scene = [EmailToRoom, PriceAndRisk, MaskedChat][i];

  return (
    <section
      aria-labelledby="story-title"
      className="mx-auto max-w-4xl px-4 pb-16 sm:px-6"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <h2 id="story-title" className="text-center text-2xl font-semibold text-fg sm:text-3xl">
        {t("landing.howTitle")}
      </h2>

      <div className="mt-8 overflow-hidden rounded-3xl border border-line bg-canvas p-4 sm:p-8">
        <div className="h-52 sm:h-64">
          <AnimatePresence mode="wait">
            <motion.div
              key={i}
              className="h-full"
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reduce ? undefined : { opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <Scene still={reduce} />
            </motion.div>
          </AnimatePresence>
        </div>

        <ol className="mt-6 grid gap-2 sm:grid-cols-3">
          {SCENES.map((s, n) => (
            <li key={s.title}>
              <button
                type="button"
                onClick={() => setI(n)}
                aria-current={n === i ? "step" : undefined}
                className={`w-full rounded-2xl p-4 text-start transition-colors focus-visible:focus-ring ${
                  n === i ? "bg-forest text-white" : "bg-surface text-fg hover:bg-surface-hover"
                }`}
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <span
                    aria-hidden
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-green text-xs font-bold text-ink tabular-nums"
                  >
                    {n + 1}
                  </span>
                  {t(s.title)}
                </span>
                <span className={`mt-1 block text-xs leading-relaxed ${n === i ? "text-white/70" : "text-fg-muted"}`}>
                  {t(s.body)}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
