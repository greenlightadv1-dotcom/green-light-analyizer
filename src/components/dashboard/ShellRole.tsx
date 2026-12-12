"use client";

import { createContext, useContext } from "react";
import type { Role } from "@/lib/types/database";

/**
 * The signed-in role, handed down from the app shell so small client pieces
 * (the page heading's section label) can name sections the way the sidebar
 * does without each page passing the role along. Display only: every page
 * still checks the role on the server.
 */
const ShellRoleContext = createContext<Role | null>(null);

export function ShellRole({ role, children }: { role: Role; children: React.ReactNode }) {
  return <ShellRoleContext.Provider value={role}>{children}</ShellRoleContext.Provider>;
}

export function useShellRole(): Role | null {
  return useContext(ShellRoleContext);
}
