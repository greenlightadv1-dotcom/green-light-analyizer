"use client";

import { AnimatePresence, motion } from "framer-motion";
import { GLamp, type GLampState } from "@/components/g/GLamp";

/**
 * G with one line beside it, the guide from the landing page. The line slides
 * in afresh whenever it changes (a new step), so G "speaks" once per step.
 */
export function GSays({ line, state = "happy", size = 52, tone = "light" }: { line: string; state?: GLampState; size?: number; tone?: "light" | "forest" }) {
  return (
    <div className="flex items-end gap-3">
      <motion.div initial={{ y: 6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.4 }} className="shrink-0">
        <GLamp size={size} state={state} />
      </motion.div>
      <AnimatePresence mode="wait">
        <motion.p
          key={line}
          initial={{ opacity: 0, y: 6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className={
            tone === "forest"
              ? "max-w-sm rounded-[18px] rounded-es-md border border-white/15 bg-white/10 px-4 py-3 text-sm leading-relaxed text-white/90 backdrop-blur"
              : "max-w-sm rounded-[18px] rounded-es-md border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-fg shadow-[0_12px_30px_-22px_rgba(14,18,16,0.5)]"
          }
        >
          {line}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}
