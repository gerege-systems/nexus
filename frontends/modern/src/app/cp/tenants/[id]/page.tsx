"use client";

/**
 * One organisation, and everything an operator may do to it.
 *
 * The read half is metadata: apps, people, the two audit trails, who has been
 * inside. The write half is the lifecycle — suspend, resume, ask for deletion,
 * cancel one, set limits, step inside — and every button on it goes through
 * useAction's confirmation.
 */

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AppWindow,
  ArrowLeft,
  BarChart3,
  Building2,
  Download,
  Eye,
  Gauge,
  Pause,
  Play,
  ShieldCheck,
  Trash2,
  Undo2,
  UserPlus,
  Wrench,
} from "lucide-react";

import { useConsole } from "@/portals/admin/console/console";
import { useAction } from "@/portals/admin/console/action";
import { AllowedAppsPicker, type AllowedAppsValue } from "@/portals/admin/console/allowed-apps";
import { cp, type AppAccess, type Quota, type TenantDetail, type VerifiedPerson } from "@/portals/admin/console/api";
import { describeError, errorStatus } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { auditAction, auditReason } from "@/shared/audit-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMoment } from "@/shared/datetime";
import { keepTypedInput } from "@/shared/dialog";

export default function Detail() {
  const { t } = useI18n();
  const { operator } = useConsole();
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const action = useAction();

  const [tenant, setTenant] = useState<TenantDetail | null>(null);
  const [failure, setFailure] = useState("");
  const [quotaOpen, setQuotaOpen] = useState(false);
  // Which apps it may have (GET /tenants/{id}/apps); null until read, and on a
  // core that does not answer it the card simply goes without.
  const [access, setAccess] = useState<AppAccess | null>(null);
  const [accessOpen, setAccessOpen] = useState(false);
  const [addingPerson, setAddingPerson] = useState(false);
  const [editingRoles, setEditingRoles] = useState<TenantDetail["members"][number] | null>(null);

  const load = useCallback(async () => {
    try {
      setTenant(await cp.tenant(id));
      setFailure("");
      setAccess(await cp.tenantApps(id).catch(() => null));
    } catch (error) {
      setFailure(describeError(error, t));
    }
  }, [id, t]);

  useEffect(() => {
    if (id) void load();
  }, [id, load]);

  if (failure) {
    return (
      <div className="space-y-4">
        <BackLink label={t("cp.action.back")} />
        <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
          {t("cp.message.load_failed")}
        </p>
      </div>
    );
  }
  if (!tenant) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-muted">
        <Spinner size="md" decorative />
        {t("base.message.loading")}
      </p>
    );
  }

  const suspended = !!tenant.suspended_at;
  const deleting = !!tenant.deletion_scheduled_at;
  const may = (capability: string) => allowed(operator.role, capability);

  return (
    <div className="space-y-6">
      <BackLink label={t("cp.action.back")} />

      <div className="flex flex-wrap items-start gap-3">
        <Building2 className="w-6 h-6 text-muted mt-1" />
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2">
            {tenant.name}
            <StateBadge tenant={tenant} /> {tenant.root && <Badge tone="accent">{t("cp.state.root")}</Badge>}
          </h1>
          <p className="text-sm text-muted">
            {tenant.slug}
            {tenant.legal_name ? ` · ${tenant.legal_name}` : ""}
          </p>
          {suspended && tenant.suspension_reason && <p className="mt-1 text-sm text-warning">{tenant.suspension_reason}</p>}
          {deleting && <p className="mt-1 text-sm text-danger">{formatMoment(tenant.deletion_scheduled_at)}</p>}
        </div>
      </div>

      <section className="bg-surface rounded-lg border border-line p-4">
        <h2 className="text-sm font-medium text-muted mb-3">{t("cp.section.actions")}</h2>
        <div className="flex flex-wrap gap-2">
          {may("tenant.suspend") && !suspended && !tenant.root && (
            <ActionButton
              icon={<Pause className="w-4 h-4" />}
              label={t("cp.action.suspend")}
              onClick={() =>
                action.run({
                  title: t("cp.action.suspend"),
                  detail: tenant.name,
                  danger: true,
                  perform: () => cp.suspend(tenant.id),
                  onDone: load,
                })
              }
            />
          )}
          {may("tenant.suspend") && suspended && !deleting && (
            <ActionButton
              icon={<Play className="w-4 h-4" />}
              label={t("cp.action.resume")}
              onClick={() =>
                action.run({
                  title: t("cp.action.resume"),
                  detail: tenant.name,
                  perform: () => cp.resume(tenant.id),
                  onDone: load,
                })
              }
            />
          )}
          {may("quota.write") && (
            <ActionButton icon={<Gauge className="w-4 h-4" />} label={t("cp.action.quota")} onClick={() => setQuotaOpen(true)} />
          )}
          {may("settings.write") && (
            <ActionButton
              icon={<Wrench className="w-4 h-4" />}
              label={tenant.maintenance_at ? t("cp.action.maintenance_off") : t("cp.action.maintenance_on")}
              onClick={() =>
                action.run({
                  title: tenant.maintenance_at ? t("cp.action.maintenance_off") : t("cp.action.maintenance_on"),
                  detail: tenant.name,
                  perform: () => cp.maintenance(tenant.id, !tenant.maintenance_at, ""),
                  onDone: load,
                })
              }
            />
          )}
          {may("tenant.delete") && !deleting && !tenant.root && (
            <ActionButton
              icon={<Trash2 className="w-4 h-4" />}
              label={t("cp.action.delete")}
              danger
              onClick={() =>
                action.run({
                  title: t("cp.action.delete"),
                  detail: t("cp.message.deletion_requested"),
                  danger: true,
                  perform: () => cp.requestDeletion(tenant.id),
                  onDone: load,
                })
              }
            />
          )}
          {may("tenant.suspend") && deleting && (
            <ActionButton
              icon={<Undo2 className="w-4 h-4" />}
              label={t("cp.action.cancel_deletion")}
              onClick={() =>
                action.run({
                  title: t("cp.action.cancel_deletion"),
                  detail: tenant.name,
                  perform: () => cp.cancelDeletion(tenant.id),
                  onDone: load,
                })
              }
            />
          )}
          <Link
            href={`/cp/tenants/${tenant.id}/usage`}
            className="inline-flex items-center gap-2 rounded-lg border border-input px-3 py-2 text-sm text-foreground hover:bg-surface-hover"
          >
            <BarChart3 className="w-4 h-4" />
            {t("cp.action.usage")}
          </Link>
          {may("tenant.delete") && (
            <a
              href={cp.exportURL(tenant.id)}
              className="inline-flex items-center gap-2 rounded-lg border border-input px-3 py-2 text-sm hover:bg-surface-hover"
            >
              <Download className="w-4 h-4" />
              {t("cp.action.export")}
            </a>
          )}
        </div>
      </section>

      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Fact label={t("cp.field.registration")} value={tenant.registration_number || "—"} />
        <Fact label={t("cp.field.tax_number")} value={tenant.tax_number || "—"} />
        <Fact label={t("cp.field.created")} value={formatMoment(tenant.created_at)} />
        <Fact
          label={t("cp.field.users")}
          value={tenant.quota.max_users === null ? String(tenant.quota.users) : `${tenant.quota.users} / ${tenant.quota.max_users}`}
        />
      </dl>

      <Card padding="none" className="overflow-hidden">
        <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("cp.section.apps")}</h2>
          {access && (
            <Badge tone={access.all ? "neutral" : "accent"}>
              {access.all
                ? t("cp.allowed_apps.summary_all")
                : t("cp.allowed_apps.summary_chosen", { count: String(access.allowed.length) })}
            </Badge>
          )}
          {access && may("tenant.create") && (
            <Button variant="outline" size="sm" onClick={() => setAccessOpen(true)} leadingIcon={<AppWindow />}>
              {t("cp.action.allowed_apps")}
            </Button>
          )}
        </CardHeader>
        <Table containerClassName="rounded-none border-0">
          <TableHeader>
            <TableRow>
              <TableHead>{t("cp.field.apps")}</TableHead>
              <TableHead>{t("cp.field.version")}</TableHead>
              <TableHead>{t("cp.field.status")}</TableHead>
              <TableHead>{t("cp.field.installed")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tenant.apps.map((app) => (
              <TableRow key={app.name}>
                <TableCell>{app.name}</TableCell>
                <TableCell>{app.version}</TableCell>
                <TableCell>{app.enabled ? app.status : `${app.status} · ${t("cp.state.off")}`}</TableCell>
                <TableCell>{formatMoment(app.installed_at)}</TableCell>
              </TableRow>
            ))}
            {tenant.apps.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-foreground-muted">
                  {t("cp.message.no_activity")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("cp.section.members")}</h2>
          {!suspended && (
            <Button variant="outline" size="sm" onClick={() => setAddingPerson(true)} leadingIcon={<UserPlus />}>
              {t("cp.action.add_person")}
            </Button>
          )}
        </CardHeader>
        <Table containerClassName="rounded-none border-0">
          <TableHeader>
            <TableRow>
              <TableHead>{t("cp.field.email")}</TableHead>
              <TableHead>{t("cp.field.person")}</TableHead>
              <TableHead>{t("cp.field.roles")}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {tenant.members.map((member) => (
              <TableRow key={member.user_id}>
                <TableCell>{member.email}</TableCell>
                <TableCell>{member.name}</TableCell>
                <TableCell>{member.roles.length ? member.roles.join(", ") : "—"}</TableCell>
                <TableCell className="flex flex-wrap gap-2">
                  {may("tenant.create") && !suspended && (
                    <Button variant="outline" size="sm" onClick={() => setEditingRoles(member)} leadingIcon={<ShieldCheck />}>
                      {t("cp.action.member_roles")}
                    </Button>
                  )}
                  {/* Looking at the platform as somebody is a decision about *which*
                      somebody. It used to be a button on the action bar above that took
                      tenant.members[0] — whoever the list happened to start with — so the
                      operator got an arbitrary person and the reason they typed named a
                      different one. */}
                  {may("user.impersonate") && !suspended && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        action.run({
                          title: t("cp.action.impersonate"),
                          detail: member.email,
                          perform: async () => {
                            const { url } = await cp.impersonate(tenant.id, member.user_id);
                            // A new tab, so the console stays where it is: the operator is
                            // about to be two people at once and should not lose the window
                            // that can end it.
                            window.open(url, "_blank", "noopener");
                          },
                        })
                      }
                      leadingIcon={<Eye />}
                    >
                      {t("cp.action.impersonate")}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {tenant.members.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-foreground-muted">
                  {t("cp.message.no_activity")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("cp.section.impersonations")}</h2>
        </CardHeader>
        <Table containerClassName="rounded-none border-0">
          <TableHeader>
            <TableRow>
              <TableHead>{t("cp.field.when")}</TableHead>
              <TableHead>{t("cp.field.operator")}</TableHead>
              <TableHead>{t("cp.field.person")}</TableHead>
              <TableHead>{t("cp.field.reason")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tenant.impersonations.map((visit, index) => (
              <TableRow key={index}>
                <TableCell>{formatMoment(visit.created_at)}</TableCell>
                <TableCell>{visit.operator_email}</TableCell>
                <TableCell>{visit.user_email}</TableCell>
                <TableCell>{visit.reason}</TableCell>
              </TableRow>
            ))}
            {tenant.impersonations.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-foreground-muted">
                  {t("cp.message.no_activity")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("cp.section.activity")}</h2>
        </CardHeader>
        <Table containerClassName="rounded-none border-0">
          <TableHeader>
            <TableRow>
              <TableHead>{t("cp.field.when")}</TableHead>
              <TableHead>{t("cp.field.action")}</TableHead>
              <TableHead>{t("cp.field.resource")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tenant.activity.map((entry, index) => (
              <TableRow key={index}>
                <TableCell>{formatMoment(entry.created_at)}</TableCell>
                <TableCell>{auditAction(entry.action, t)}</TableCell>
                <TableCell>{entry.resource}</TableCell>
              </TableRow>
            ))}
            {tenant.activity.length === 0 && (
              <TableRow>
                <TableCell colSpan={3} className="py-8 text-center text-foreground-muted">
                  {t("cp.message.no_activity")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("cp.section.operator_actions")}</h2>
        </CardHeader>
        <Table containerClassName="rounded-none border-0">
          <TableHeader>
            <TableRow>
              <TableHead>{t("cp.field.when")}</TableHead>
              <TableHead>{t("cp.field.operator")}</TableHead>
              <TableHead>{t("cp.field.action")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tenant.operator_actions.map((entry, index) => (
              <TableRow key={index}>
                <TableCell>{formatMoment(entry.created_at)}</TableCell>
                <TableCell>{entry.operator_email}</TableCell>
                <TableCell>
                  {auditAction(entry.action, t)}
                  {entry.reason && <span className="block text-xs text-muted">{auditReason(entry.reason, t)}</span>}
                </TableCell>
              </TableRow>
            ))}
            {tenant.operator_actions.length === 0 && (
              <TableRow>
                <TableCell colSpan={3} className="py-8 text-center text-foreground-muted">
                  {t("cp.message.no_activity")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {addingPerson && (
        <AddPersonDialog
          tenantID={tenant.id}
          roles={tenant.roles ?? []}
          memberIDs={tenant.members.map((member) => member.user_id)}
          onClose={() => setAddingPerson(false)}
          onAdded={() => {
            setAddingPerson(false);
            void load();
          }}
        />
      )}
      {editingRoles && (
        <MemberRolesDialog
          tenantID={tenant.id}
          member={editingRoles}
          roles={tenant.roles ?? []}
          onClose={() => setEditingRoles(null)}
          onSaved={() => {
            setEditingRoles(null);
            void load();
          }}
        />
      )}
      {accessOpen && access && (
        <AllowedAppsDialog
          access={access}
          onClose={() => setAccessOpen(false)}
          onSaved={() => {
            setAccessOpen(false);
            void load();
          }}
        />
      )}
      {quotaOpen && (
        <QuotaDialog
          tenantID={tenant.id}
          quota={tenant.quota}
          onClose={() => setQuotaOpen(false)}
          onSaved={() => {
            setQuotaOpen(false);
            void load();
          }}
        />
      )}
      {action.dialog}
    </div>
  );
}

/**
 * What each role may do, mirroring the capability table the server enforces.
 *
 * A copy, and it has to be: the server is the authority and answers 403
 * whatever this says. The copy exists so an operator is not shown buttons that
 * will refuse them — and it is deliberately the same shape as the Go map, so
 * the two can be compared by eye when a capability is added.
 */
const CAPABILITIES: Record<string, string[]> = {
  superadmin: ["tenant.create", "tenant.suspend", "tenant.delete", "quota.write", "support.act", "user.impersonate", "settings.write"],
  operator: ["tenant.create", "tenant.suspend", "quota.write", "support.act", "settings.write"],
  support: ["support.act", "user.impersonate"],
  auditor: [],
};

function allowed(role: string, capability: string): boolean {
  return (CAPABILITIES[role] ?? []).includes(capability);
}

function StateBadge({ tenant }: { tenant: { suspended_at: string | null; deletion_scheduled_at: string | null } }) {
  const { t } = useI18n();
  if (tenant.deletion_scheduled_at) {
    return <Badge tone="danger">{t("cp.state.deleting")}</Badge>;
  }
  if (tenant.suspended_at) {
    return <Badge tone="warning">{t("cp.state.suspended")}</Badge>;
  }
  return <Badge tone="success">{t("cp.state.active")}</Badge>;
}

function ActionButton({ icon, label, onClick, danger }: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition ${
        danger ? "border-danger-border text-danger hover:bg-danger-soft" : "border-input text-foreground hover:bg-surface-hover"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function QuotaDialog({ tenantID, quota, onClose, onSaved }: { tenantID: string; quota: Quota; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const [users, setUsers] = useState(quota.max_users?.toString() ?? "");
  const [storage, setStorage] = useState(quota.max_storage_mb?.toString() ?? "");
  const [ai, setAI] = useState(quota.max_ai_calls_monthly?.toString() ?? "");
  const [enforcement, setEnforcement] = useState<"soft" | "hard">(quota.enforcement);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  // An empty field is no limit at all, which is not the same as zero — the
  // server keeps the distinction and so does this form.
  const number = (raw: string) => (raw.trim() === "" ? null : Number(raw));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      await cp.setQuota(tenantID, {
        max_users: number(users),
        max_storage_mb: number(storage),
        max_ai_calls_monthly: number(ai),
        enforcement,
      });
      onSaved();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent {...keepTypedInput()} aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("cp.section.limits")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {failure && (
            <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
              {failure}
            </p>
          )}

          <NumberField label={t("cp.field.max_users")} value={users} onChange={setUsers} />
          <NumberField label={t("cp.field.max_storage")} value={storage} onChange={setStorage} />
          <NumberField label={t("cp.field.max_ai")} value={ai} onChange={setAI} />

          <Field>
            <FieldLabel htmlFor="quota-enforcement">{t("cp.field.enforcement")}</FieldLabel>
            <Combobox
              id="quota-enforcement"
              value={enforcement}
              onChange={(next) => next && setEnforcement(next as "soft" | "hard")}
              options={[
                { value: "soft", label: t("cp.state.soft") },
                { value: "hard", label: t("cp.state.hard") },
              ]}
            />
          </Field>

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              {t("cp.action.cancel")}
            </Button>
            <Button type="submit" loading={busy}>
              {t("cp.action.confirm")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Which apps the organisation may have. Taking an installed app off the list
 * closes it and keeps its data — the picker says so before the save.
 */
function AllowedAppsDialog({ access, onClose, onSaved }: { access: AppAccess; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const [value, setValue] = useState<AllowedAppsValue>({ all: access.all, allowed: access.allowed });
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const installed = Object.fromEntries(access.apps.filter((app) => app.installed).map((app) => [app.id, app.enabled]));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      await cp.setTenantApps(access.tenant_id, { all: value.all, allowed: value.all ? [] : value.allowed });
      onSaved();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent {...keepTypedInput()} aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("cp.field.allowed_apps")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {failure && (
            <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
              {failure}
            </p>
          )}
          <AllowedAppsPicker apps={access.apps} value={value} onChange={setValue} installed={installed} titled={false} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              {t("cp.action.cancel")}
            </Button>
            <Button type="submit" loading={busy}>
              {t("cp.action.save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input id={id} inputMode="numeric" value={value} onChange={(event) => onChange(event.target.value.replace(/\D/g, ""))} />
    </Field>
  );
}

function BackLink({ label }: { label: string }) {
  return (
    <Link href="/cp/tenants" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
      <ArrowLeft className="w-4 h-4" />
      {label}
    </Link>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface rounded-lg border border-line px-4 py-3">
      <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-1 text-sm text-foreground">{value}</dd>
    </div>
  );
}

/**
 * Adding somebody to an organisation.
 *
 * The same list the first administrator is chosen from — people this
 * deployment has watched sign in with e-ID — and the same reason: an address
 * typed into a dialog is an address, and a choice is a person.
 *
 * Everybody gets `user` from the schema; the operator may tick more of the
 * organisation's own roles on top. `admin` says what it means before it is
 * sent, and the organisation's access screen can take any of it back.
 */
function AddPersonDialog({
  tenantID,
  roles,
  memberIDs,
  onClose,
  onAdded,
}: {
  tenantID: string;
  roles: { code: string; name: string }[];
  // People already in the organisation: shown, but not offered — their roles
  // are changed from the members table instead.
  memberIDs: string[];
  onClose: () => void;
  onAdded: () => void;
}) {
  const { t } = useI18n();
  const [people, setPeople] = useState<VerifiedPerson[]>([]);
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<VerifiedPerson | null>(null);
  const [chosenRoles, setChosenRoles] = useState<string[]>([]);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  // Every keystroke asks; only the latest question's answer may land.
  const peopleQuery = useRef(0);

  const loadPeople = useCallback(
    async (query: string) => {
      const asked = ++peopleQuery.current;
      try {
        const answer = await cp.verifiedPeople(query);
        if (asked !== peopleQuery.current) return;
        setPeople(answer.people);
      } catch (error) {
        if (asked !== peopleQuery.current) return;
        setFailure(describeError(error, t));
      }
    },
    [t],
  );

  useEffect(() => {
    void loadPeople("");
  }, [loadPeople]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!chosen) return;
    setBusy(true);
    setFailure("");
    try {
      await cp.addMember(tenantID, chosen.user_id, "", chosenRoles);
      onAdded();
    } catch (error) {
      setFailure(errorStatus(error) === 409 ? t("cp.message.already_member") : describeError(error, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent {...keepTypedInput()} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("cp.action.add_person")}</DialogTitle>
          <DialogDescription className="text-xs">{t("cp.hint.member_is_chosen")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {failure && (
            <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
              {failure}
            </p>
          )}

          {chosen ? (
            <div className="flex items-center gap-3 rounded-lg border border-accent bg-accent-soft px-3 py-2">
              <span className="min-w-0 flex-1">
                <strong className="block text-sm text-foreground truncate">{chosen.name}</strong>
                <span className="block text-xs text-muted truncate">{chosen.email}</span>
              </span>
              <Button variant="outline" size="sm" onClick={() => setChosen(null)}>
                {t("cp.action.change")}
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              <Field>
                <FieldLabel htmlFor="add-person-search" className="sr-only">
                  {t("cp.field.search_people")}
                </FieldLabel>
                <Input
                  id="add-person-search"
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    void loadPeople(event.target.value);
                  }}
                  placeholder={t("cp.field.search_people")}
                />
              </Field>
              <div className="max-h-48 overflow-y-auto divide-y divide-line rounded-lg border border-line">
                {people.map((person) => {
                  const member = memberIDs.includes(person.user_id);
                  return (
                    <button
                      key={person.user_id}
                      type="button"
                      disabled={member}
                      onClick={() => setChosen(person)}
                      className="w-full text-start px-3 py-2 hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent"
                    >
                      <strong className="block text-sm text-foreground truncate">{person.name}</strong>
                      <span className="block text-xs text-muted truncate">
                        {member ? `${t("cp.message.already_member")} · ` : ""}
                        {person.email}
                        {person.reg_number ? ` · ${person.reg_number}` : ""}
                        {" · "}
                        {formatMoment(person.last_seen_at)}
                      </span>
                    </button>
                  );
                })}
                {people.length === 0 && <p className="px-3 py-3 text-sm text-muted">{t("cp.message.no_verified_people")}</p>}
              </div>
            </div>
          )}

          {/* `user` is not offered: the schema gives it to everybody. */}
          {roles.some((role) => role.code !== "user") && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-foreground">{t("cp.field.member_roles")}</legend>
              <p className="text-xs text-muted">{t("cp.hint.member_roles")}</p>
              <div className="flex flex-wrap gap-2">
                {roles
                  .filter((role) => role.code !== "user")
                  .map((role) => (
                    <Checkbox
                      key={role.code}
                      id={`add-person-role-${role.code}`}
                      className="rounded-md border border-line px-3 py-2"
                      label={role.name}
                      checked={chosenRoles.includes(role.code)}
                      onCheckedChange={(checked) =>
                        setChosenRoles((all) => (checked === true ? [...all, role.code] : all.filter((c) => c !== role.code)))
                      }
                    />
                  ))}
              </div>
              {chosenRoles.includes("admin") && (
                <p role="status" className="text-xs rounded-lg bg-warning-soft text-warning border border-warning-border px-3 py-2">
                  {t("cp.hint.member_admin")}
                </p>
              )}
            </fieldset>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              {t("cp.action.cancel")}
            </Button>
            <Button type="submit" disabled={!chosen} loading={busy}>
              {t("cp.action.add_person")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Changing what somebody already inside the organisation may do.
 *
 * The whole set, `user` included, exactly as the organisation's own access
 * screen shows it: what is ticked is what they hold afterwards. The server
 * keeps the last administrator and asks for the second factor.
 */
function MemberRolesDialog({
  tenantID,
  member,
  roles,
  onClose,
  onSaved,
}: {
  tenantID: string;
  member: TenantDetail["members"][number];
  roles: { code: string; name: string }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [chosen, setChosen] = useState<string[]>(member.roles);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const granting = chosen.includes("admin") && !member.roles.includes("admin");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      await cp.setMemberRoles(tenantID, member.user_id, chosen);
      onSaved();
    } catch (error) {
      // The only 409 here is the last administrator.
      setFailure(errorStatus(error) === 409 ? t("cp.message.last_admin") : describeError(error, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent {...keepTypedInput()} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("cp.action.member_roles")}</DialogTitle>
          <DialogDescription className="text-xs">
            {member.name || member.email} · {member.email}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {failure && (
            <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
              {failure}
            </p>
          )}

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-foreground">{t("cp.field.roles")}</legend>
            <p className="text-xs text-muted">{t("cp.hint.member_roles_edit")}</p>
            <div className="flex flex-wrap gap-2">
              {roles.map((role) => (
                <Checkbox
                  key={role.code}
                  id={`member-role-${role.code}`}
                  className="rounded-md border border-line px-3 py-2"
                  label={role.name}
                  checked={chosen.includes(role.code)}
                  onCheckedChange={(checked) =>
                    setChosen((all) => (checked === true ? [...all, role.code] : all.filter((c) => c !== role.code)))
                  }
                />
              ))}
            </div>
            {granting && (
              <p role="status" className="text-xs rounded-lg bg-warning-soft text-warning border border-warning-border px-3 py-2">
                {t("cp.hint.member_admin")}
              </p>
            )}
          </fieldset>

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              {t("cp.action.cancel")}
            </Button>
            <Button type="submit" loading={busy}>
              {t("base.action.save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
