import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { roleForJourney } from "@/lib/access-requests";
import { CreateUserForm, type CreateUserPrefill } from "./CreateUserForm";
import { deleteUserAccount, setBan, updateProfile } from "./actions";
import { ResetPasswordButton } from "./ResetPasswordButton";
import { ConfirmActionForm } from "@/components/ui/ConfirmActionForm";
import { T } from "@/components/ui/T";
import { TInput } from "@/components/ui/TField";

export const metadata: Metadata = { title: "Accounts" };

const selectClass =
  "h-9 rounded-control border border-line-strong bg-surface px-2.5 text-xs text-fg transition focus:border-forest focus:ring-3 focus:ring-brand-green/30 dark:focus:border-brand-green focus:outline-none";
const inputClass =
  "h-9 w-full rounded-control border border-line-strong bg-surface px-2.5 text-xs text-fg placeholder:text-fg-subtle transition focus:border-forest focus:ring-3 focus:ring-brand-green/30 dark:focus:border-brand-green focus:outline-none";
const saveButtonClass =
  "h-9 shrink-0 rounded-lg border border-brand-green/30 bg-brand-green/10 px-3 text-xs font-medium text-accent transition hover:bg-brand-green/20";
const banButtonClass =
  "h-9 shrink-0 rounded-lg border border-danger/30 bg-danger/10 px-3 text-xs font-medium text-danger transition hover:bg-danger/20";
const unbanButtonClass =
  "h-9 shrink-0 rounded-lg border border-fg/10 bg-fg/5 px-3 text-xs text-fg/60 transition hover:bg-fg/10 hover:text-fg";

/**
 * Admin account management — §4.1. Admins are the only ones who can bring an
 * account into existence, so this page is the front door to the whole product.
 *
 * Every row but the calling admin's own gets a "Manage" disclosure (plain
 * <details>, no client JS) to edit plan/region/role or ban/unban — closing
 * the gap where an account was frozen at whatever was set on creation, with
 * no way to apply a plan upgrade confirmed via Discord (§4.3).
 */
export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ request?: string }>;
}) {
  const admin = await requireRole("admin");

  // ?request=<id>: prefill from a pending Get Started application. Read with
  // the service role (access_requests has no client policies), after the
  // admin check above.
  const { request: requestId } = await searchParams;
  let prefill: CreateUserPrefill | null = null;
  if (requestId && /^[0-9a-f-]{36}$/i.test(requestId)) {
    const { data: req } = await createAdminClient()
      .from("access_requests")
      .select("id, journey, full_name, email, company_name, status")
      .eq("id", requestId)
      .maybeSingle();
    if (req && req.status === "pending") {
      const role = roleForJourney(req.journey);
      prefill = {
        requestId: req.id,
        // A company account is named after the company; a creator or a
        // representative after the person.
        full_name: req.journey === "company" && req.company_name ? req.company_name : req.full_name,
        email: req.email,
        role,
        note:
          req.journey === "company_representative"
            ? `representative of ${req.company_name ?? "a company"} — link them under Applications after creating`
            : req.journey,
      };
    }
  }

  const supabase = await createClient();
  const { data: profiles } = await supabase
    .from("profiles")
    .select(
      "id, full_name, primary_email, role, region, subscription_plan, subscription_expires_at, must_change_password, banned_at, banned_reason",
    )
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <>
      <SectionHeader
        title={<T k="adminPages.users.title" />}
        description={<T k="adminPages.users.description" />}
      />

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <CreateUserForm prefill={prefill} />
        </div>

        <GlassPanel className="overflow-hidden lg:col-span-3">
          <ul className="divide-y divide-fg/5">
            {(profiles ?? []).map((p) => (
              <li key={p.id} className="px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-fg">
                      {p.full_name}
                    </span>
                    <span className="block truncate text-xs text-fg-muted">
                      {p.primary_email}
                    </span>
                  </div>
                  <span className="text-xs text-fg/60 capitalize">
                    <T k={`adminPages.users.role${p.role.charAt(0).toUpperCase()}${p.role.slice(1)}`} />
                  </span>
                  <span className="text-xs text-fg/60">
                    {p.subscription_plan}
                    {p.subscription_expires_at ? (
                      <>
                        {" "}
                        · <T k="adminPages.users.ends" />{" "}
                        {new Date(p.subscription_expires_at).toLocaleDateString()}
                      </>
                    ) : null}
                  </span>
                  {p.banned_at ? (
                    <span className="text-danger"><T k="adminPages.users.banned" /></span>
                  ) : p.must_change_password ? (
                    <span className="text-xs text-warning/80">
                      <T k="adminPages.users.resetPending" />
                    </span>
                  ) : (
                    <span className="text-xs text-accent"><T k="adminPages.users.active" /></span>
                  )}
                </div>

                {p.id === admin.id ? (
                  <p className="mt-2 text-xs text-fg-muted"><T k="adminPages.users.you" /></p>
                ) : (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs text-fg-muted transition select-none hover:text-fg/80">
                      <T k="adminPages.users.manage" />
                    </summary>

                    <div className="mt-3 space-y-4 rounded-control border border-line bg-surface-soft p-4">
                      <form
                        action={updateProfile}
                        className="flex flex-wrap items-end gap-3"
                      >
                        <input type="hidden" name="profile_id" value={p.id} />

                        <div className="space-y-1">
                          <label className="block text-xs tracking-wide text-fg-muted uppercase">
                            <T k="adminPages.users.legacyPlan" />
                          </label>
                          <select
                            name="subscription_plan"
                            defaultValue={p.subscription_plan ?? "Starter"}
                            className={selectClass}
                          >
                            <option value="Starter">Starter</option>
                            <option value="Pro">Pro</option>
                            <option value="Elite">Elite</option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="block text-xs tracking-wide text-fg-muted uppercase">
                            <T k="adminPages.users.region" />
                          </label>
                          <select
                            name="region"
                            defaultValue={p.region ?? "MENA"}
                            className={selectClass}
                          >
                            <option value="MENA"><T k="adminPages.users.mena" /></option>
                            <option value="International">
                              <T k="adminPages.users.international" />
                            </option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="block text-xs tracking-wide text-fg-muted uppercase">
                            <T k="adminPages.users.role" />
                          </label>
                          <select
                            name="role"
                            defaultValue={p.role}
                            className={selectClass}
                          >
                            <option value="creator"><T k="adminPages.users.roleCreator" /></option>
                            <option value="company"><T k="adminPages.users.roleCompany" /></option>
                            <option value="admin"><T k="adminPages.users.roleAdmin" /></option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="block text-xs tracking-wide text-fg-muted uppercase">
                            <T k="adminPages.users.renew" />
                          </label>
                          <select
                            name="duration_preset"
                            defaultValue="none"
                            className={selectClass}
                          >
                            <option value="none"><T k="adminPages.users.noChange" /></option>
                            <option value="30"><T k="adminPages.users.monthly" /></option>
                            <option value="90"><T k="adminPages.users.quarterly" /></option>
                            <option value="365"><T k="adminPages.users.yearly" /></option>
                            <option value="custom"><T k="adminPages.users.custom" /></option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="block text-xs tracking-wide text-fg-muted uppercase">
                            <T k="adminPages.users.customDays" />
                          </label>
                          <TInput
                            type="number"
                            name="custom_days"
                            min={1}
                            phKey="adminPages.users.customPlaceholder"
                            className={`${inputClass} h-9 w-24`}
                          />
                        </div>

                        <button type="submit" className={saveButtonClass}>
                          <T k="adminPages.users.save" />
                        </button>
                      </form>

                      <p className="text-xs leading-relaxed text-fg-muted">
                        <T k="adminPages.users.note" />
                      </p>

                      <div className="flex flex-wrap items-start gap-3 border-t border-fg/8 pt-3.5">
                        <ResetPasswordButton profileId={p.id} className={saveButtonClass} />
                        {p.role === "creator" ? (
                          <Link href={`/admin/users/${p.id}/deals`} className={saveButtonClass}>
                            <T k="adminAccounts.dealsLink" />
                          </Link>
                        ) : null}
                        <ConfirmActionForm
                          action={deleteUserAccount}
                          hidden={{ profile_id: p.id }}
                          trigger={{ labelKey: "adminAccounts.deleteTrigger" }}
                          triggerClassName={banButtonClass}
                          titleKey="adminAccounts.deleteTitle"
                          bodyKey="adminAccounts.deleteBody"
                          confirmKey="adminAccounts.deleteConfirm"
                          successKey="adminAccounts.deleteDone"
                          tone="danger"
                          className="flex flex-wrap items-center gap-2"
                        />
                      </div>

                      <div className="border-t border-fg/8 pt-3.5">
                        {p.banned_at ? (
                          <div className="flex flex-wrap items-center gap-3">
                            <p className="min-w-0 flex-1 text-xs text-fg-muted">
                              <T k="adminPages.users.bannedOn" vars={{ date: new Date(p.banned_at).toLocaleDateString() }} />{" "}
                              {p.banned_reason}
                            </p>
                            <ConfirmActionForm
                              action={setBan}
                              hidden={{ profile_id: p.id, action: "unban" }}
                              trigger={{ labelKey: "admin.users.unbanTrigger" }}
                              triggerClassName={unbanButtonClass}
                              titleKey="admin.users.unbanTitle"
                              bodyKey="admin.users.unbanBody"
                              confirmKey="admin.users.unbanConfirm"
                              successKey="admin.users.unbanDone"
                              className="flex flex-wrap items-center gap-2"
                            />
                          </div>
                        ) : (
                          <ConfirmActionForm
                            action={setBan}
                            hidden={{ profile_id: p.id, action: "ban" }}
                            trigger={{ labelKey: "admin.users.banTrigger" }}
                            triggerClassName={banButtonClass}
                            titleKey="admin.users.banTitle"
                            bodyKey="admin.users.banBody"
                            confirmKey="admin.users.banConfirm"
                            successKey="admin.users.banDone"
                            tone="danger"
                            className="flex flex-wrap items-end gap-3"
                          >
                            <div className="min-w-[220px] flex-1 space-y-1">
                              <label
                                htmlFor={`ban-reason-${p.id}`}
                                className="block text-xs tracking-wide text-fg-muted uppercase"
                              >
                                <T k="adminPages.users.banReason" />
                              </label>
                              <TInput
                                id={`ban-reason-${p.id}`}
                                name="reason"
                                required
                                phKey="adminPages.users.banPlaceholder"
                                className={inputClass}
                              />
                            </div>
                          </ConfirmActionForm>
                        )}
                      </div>
                    </div>
                  </details>
                )}
              </li>
            ))}
            {!profiles?.length ? (
              <li className="px-5 py-8 text-sm text-fg-muted">
                <T k="adminPages.users.empty" />
              </li>
            ) : null}
          </ul>
        </GlassPanel>
      </div>
    </>
  );
}
