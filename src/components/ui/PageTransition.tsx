"use client";

import { motion } from "framer-motion";
import { useEffect, type ReactNode } from "react";

/**
 * Route/panel transition (CLAUDE.md §2.2): fade + slight translate, never
 * abrupt. Wrap page bodies in this so navigation feels continuous. The
 * app-page class lets each block of the page rise in after the other
 * (globals.css, the 2026-12-12 redesign).
 */
export function PageTransition({ children }: { children: ReactNode }) {
  // The shell's first page keeps the full rise-in; once it has played, later
  // pages arrive with a short fade (globals.css, data-shell-seen). Set after
  // the first paint, and cleared when the shell unmounts (sign-out).
  useEffect(() => {
    const root = document.documentElement;
    const id = window.setTimeout(() => root.setAttribute("data-shell-seen", ""), 700);
    return () => {
      window.clearTimeout(id);
      root.removeAttribute("data-shell-seen");
    };
  }, []);
  return (
    <motion.div
      className="app-page"
      initial={{ opacity: 0, y: 12, scale: 0.995 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
