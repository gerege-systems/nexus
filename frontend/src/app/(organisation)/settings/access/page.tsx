"use client";

import React, { Fragment, useEffect, useMemo, useState } from "react";
import { useLoadOnMount } from "@/shared/hooks/use-resource";
import { api } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/permissions";
import {
  Alert,
  Button,
  Checkbox,
  EmptyState,
  IconButton,
  Spinner,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  cn,
  toast,
  ConfirmationDialog,
} from "@gerege-systems/ui";
import {
  Briefcase,
  Building2,
  Check,
  DoorOpen,
  FileText,
  Info,
  KeyRound,
  Landmark,
  Plus,
  Puzzle,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { initialsOf } from "@/shell/user-menu";
import { toneFor, type Tone } from "@/shared/tones";

type Role = { id: string; code: string; name: string; description: string; active: boolean; system: boolean; permissions: string[] };
type Permission = { code: string; name: string; description: string; app: string };
type Member = { membership_id: string; user_id: string; name: string; email: string; is_admin: boolean; roles: string[] };
type JoinRequest = {
  id: string;
  user_id: string;
  name: string;
  email: string;
  message: string;
  status: string;
  created_at: string;
  answers?: Array<{ label: string; value: string }>;
};
type Tab = "roles" | "members" | "requests";

// The identity is answered after the first render — useAccess starts every
// mount at isAdmin=false. The screen loads once, on mount, so mounting it
// before that answer loaded the manager's queue alone for an administrator
// too: the tabs appeared, the roles and members behind them never arrived.
export default function AccessSettingsPage() {
  const { t } = useI18n();
  const { loading, isAdmin } = useAccess();
  if (loading)
    return (
      <div className="p-8 flex items-center gap-2 text-sm text-muted" role="status">
        <Spinner size="md" decorative />
        {t("access.message.loading")}
      </div>
    );
  return <AccessSettings isAdmin={isAdmin} />;
}

function AccessSettings({ isAdmin }: { isAdmin: boolean }) {
  const { t } = useI18n();
  // A manager reaches this screen for the queue alone (join_requests.manage):
  // the overview behind the other two tabs is admin-only, and asking for it
  // would turn the one tab they may use into an error banner.
  const [roles, setRoles] = useState<Role[]>([]),
    [permissions, setPermissions] = useState<Permission[]>([]),
    [members, setMembers] = useState<Member[]>([]);
  const [queue, setQueue] = useState<JoinRequest[]>([]);
  const [selected, setSelected] = useState(""),
    [tab, setTab] = useState<Tab>(isAdmin ? "roles" : "requests"),
    [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  const [draft, setDraft] = useState<string[]>([]),
    [newRole, setNewRole] = useState({ code: "", name: "", description: "" });
  const [confirming, setConfirming] = useState<{ kind: "delete"; role: Role } | { kind: "admin"; member: Member; roleID: string } | null>(
    null,
  );
  const current = roles.find((r) => r.id === selected);
  const grouped = useMemo(
    () =>
      Object.entries(
        permissions.reduce<Record<string, Permission[]>>((all, p) => {
          (all[p.app] ??= []).push(p);
          return all;
        }, {}),
      ),
    [permissions],
  );

  async function load() {
    setLoading(true);
    setError("");
    try {
      if (!isAdmin) {
        setQueue((await api.getJoinRequests()).requests || []);
        return;
      }
      const data = await api.getAccessOverview();
      setRoles(data.roles);
      setPermissions(data.permissions);
      setMembers(data.members);
      // Дараалал нь тусдаа хүсэлт: хоосон байх нь ердийн байдал тул түүний
      // алдаа энэ дэлгэцийг бүхэлд нь унагаах ёсгүй.
      void api
        .getJoinRequests()
        .then((answer) => setQueue(answer.requests || []))
        .catch(() => setQueue([]));
      setSelected((cur) =>
        cur && data.roles.some((r) => r.id === cur) ? cur : (data.roles.find((r) => r.code === "manager") || data.roles[0])?.id || "",
      );
    } catch (e) {
      setError(describeError(e, t, t("access.message.error_load")));
    } finally {
      setLoading(false);
    }
  }
  useLoadOnMount(load);
  // Joined into one string so the dependency is a value the rule can check, and so
  // the draft is rebuilt when the role's permissions actually change rather than
  // whenever the array is rebuilt with the same contents.
  const currentPermissions = current?.permissions.join("|");
  useEffect(() => {
    setDraft(currentPermissions ? currentPermissions.split("|") : []);
  }, [selected, currentPermissions]);

  function flash(message: string) {
    toast({ title: message, variant: "success" });
  }
  // Хариулсны дараа бүхэлд нь дахин ачаална: зөвшөөрөх нь гишүүн нэмдэг тул
  // «Гишүүд» таб мөн хуучирдаг — нэг мөрийг жагсаалтаас хасаад орхивол
  // дэлгэцийн хоёр хагас зөрнө.
  async function decide(request: JoinRequest, accept: boolean) {
    setSaving(true);
    setError("");
    try {
      await api.decideJoinRequest(request.id, accept);
      await load();
      flash(t(accept ? "access.message.request_accepted" : "access.message.request_declined", { name: request.name }));
    } catch (e) {
      setError(describeError(e, t, t("access.message.error_decide")));
    } finally {
      setSaving(false);
    }
  }
  function togglePermission(code: string) {
    if (current?.code === "admin") return;
    setDraft((v) => (v.includes(code) ? v.filter((x) => x !== code) : [...v, code]));
  }
  async function savePermissions() {
    if (!current) return;
    setSaving(true);
    setError("");
    try {
      await api.setRolePermissions(current.id, draft);
      await load();
      flash(t("access.message.saved"));
    } catch (e) {
      setError(describeError(e, t, t("access.message.error_save")));
    } finally {
      setSaving(false);
    }
  }
  async function createRole() {
    setSaving(true);
    setError("");
    try {
      const created = await api.createRole(newRole);
      setNewRole({ code: "", name: "", description: "" });
      await load();
      setSelected(created.id);
      flash(t("access.message.role_created"));
    } catch (e) {
      setError(describeError(e, t, t("access.message.error_create")));
    } finally {
      setSaving(false);
    }
  }
  function removeRole(role: Role) {
    if (role.system) return;
    setConfirming({ kind: "delete", role });
  }
  async function deleteRole(role: Role) {
    setSaving(true);
    try {
      await api.deleteRole(role.id);
      await load();
      flash(t("access.message.role_deleted"));
    } catch (e) {
      setError(describeError(e, t, t("access.message.error_delete")));
    } finally {
      setSaving(false);
    }
  }
  // Granting `admin` is asked about; every other role is one click.
  //
  // These chips sit side by side and the strongest of them used to be as easy
  // to press by accident as the weakest. Two people on open.gerege.mn became
  // administrators of organisations they had just been let into, twenty
  // seconds after their requests were approved, and nothing on the screen had
  // asked whether that was meant.
  function toggleMemberRole(member: Member, roleID: string) {
    const role = roles.find((r) => r.id === roleID);
    const adding = !member.roles.includes(roleID);
    if (adding && role?.code === "admin") {
      setConfirming({ kind: "admin", member, roleID });
      return;
    }
    void applyMemberRole(member, roleID);
  }
  async function applyMemberRole(member: Member, roleID: string) {
    const next = member.roles.includes(roleID) ? member.roles.filter((id) => id !== roleID) : [...member.roles, roleID];
    setMembers((all) => all.map((m) => (m.membership_id === member.membership_id ? { ...m, roles: next } : m)));
    try {
      await api.setMembershipRoles(member.membership_id, next);
      flash(t("access.message.member_updated"));
    } catch (e) {
      setError(describeError(e, t, t("access.message.error_assign")));
      await load();
    }
  }

  if (loading)
    return (
      <div className="p-8 flex items-center gap-2 text-sm text-muted" role="status">
        <Spinner size="md" decorative />
        {t("access.message.loading")}
      </div>
    );
  const tabClass = "org-tab motion-press after:hidden! h-9! gap-2! rounded-full! px-4! text-sm! font-semibold text-muted shadow-none!";
  const count = (n: number, alert?: boolean) => (
    <span
      className={cn(
        "grid h-[22px] min-w-6 place-items-center rounded-full px-[7px] font-mono text-xs",
        alert ? "bg-[#d4442f] font-bold text-white" : "bg-background-muted font-semibold text-subtle",
      )}
    >
      {n}
    </span>
  );
  return (
    <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)} className="w-full space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <p className="text-[11px] font-extrabold tracking-[0.1em] text-accent-subtle-foreground uppercase">{t("access.view.eyebrow")}</p>
          <h1 className="flex items-center gap-3 text-[28px] leading-[1.1] text-foreground">
            <span aria-hidden className="grid size-10 place-items-center rounded-[12px] bg-accent-soft text-accent [&>svg]:size-5">
              <ShieldCheck />
            </span>
            {t("access.view.title")}
          </h1>
          <p className="text-sm text-subtle">{t("access.view.subtitle")}</p>
        </div>
        <TabsList className="flex h-auto! w-max max-w-full gap-1 overflow-x-auto rounded-full! border border-line bg-surface! p-1! shadow-none!">
          {isAdmin && (
            <>
              <TabsTrigger value="roles" className={tabClass}>
                <ShieldCheck />
                {t("access.view.tab_roles")}
                {count(roles.length)}
              </TabsTrigger>
              <TabsTrigger value="members" className={tabClass}>
                <Users />
                {t("access.view.tab_members")}
                {count(members.length)}
              </TabsTrigger>
            </>
          )}
          <TabsTrigger value="requests" className={tabClass}>
            <DoorOpen />
            {t("access.view.tab_requests")}
            {count(queue.length, queue.length > 0)}
          </TabsTrigger>
        </TabsList>
      </header>
      {error && (
        <Alert variant="danger" live>
          {error}
        </Alert>
      )}
      <TabsContent value="requests" className="mt-0">
        <section className="overflow-hidden rounded-3xl border border-line bg-surface">
          <div className="border-b border-line px-6 py-5">
            <h2 className="text-base font-bold text-foreground">{t("access.view.requests_title")}</h2>
            <p className="text-sm text-subtle">{t("access.view.requests_hint")}</p>
          </div>
          {queue.length === 0 ? (
            <EmptyState title={t("access.message.no_requests")} className="m-4" />
          ) : (
            <div className="divide-y divide-line">
              {queue.map((request) => (
                <div key={request.id} className="flex flex-wrap items-start justify-between gap-3 px-6 py-4">
                  <div className="flex min-w-0 gap-3">
                    <span aria-hidden className="initials grid size-10 shrink-0 place-items-center text-xs">
                      {initialsOf(request.name || request.email)}
                    </span>
                    <div className="min-w-0">
                      <strong className="block text-sm text-foreground">{request.name}</strong>
                      <span className="text-xs text-subtle">{request.email}</span>
                      {/* Хүн юу гэж бичсэн нь шийдвэрийн гол мэдээлэл тул тайрахгүй. */}
                      {request.message && <p className="mt-1 text-sm text-foreground">{request.message}</p>}
                      {/* The organisation's join form, as the person answered it (00153). */}
                      {request.answers && request.answers.length > 0 && (
                        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
                          {request.answers.map((a) => (
                            <Fragment key={a.label}>
                              <dt className="text-subtle">{a.label}</dt>
                              <dd className="text-foreground">{a.value}</dd>
                            </Fragment>
                          ))}
                        </dl>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" disabled={saving} leadingIcon={<Check />} onClick={() => void decide(request, true)}>
                      {t("access.action.accept")}
                    </Button>
                    <Button size="sm" variant="outline" disabled={saving} leadingIcon={<X />} onClick={() => void decide(request, false)}>
                      {t("access.action.decline")}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </TabsContent>
      {isAdmin && (
        <TabsContent value="roles" className="mt-0">
          <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
            <aside className="flex flex-col gap-3">
              <section className="flex flex-col gap-1 rounded-3xl border border-line bg-surface p-2">
                <span className="flex items-center justify-between px-3 pt-2.5 pb-1.5">
                  <b className="text-sm text-foreground">{t("access.view.roles_list")}</b>
                  <span className="org-faint font-mono text-xs font-semibold">{roles.length}</span>
                </span>
                {roles.map((role, index) => {
                  const on = selected === role.id,
                    look = roleLook(role, index);
                  return (
                    <button
                      key={role.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setSelected(role.id)}
                      className={cn(
                        "flex items-center gap-3 rounded-2xl border p-2.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        on ? "border-[#c9d6ff] bg-accent-soft dark:border-accent/40" : "border-transparent hover:bg-background-subtle",
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "grid size-10 shrink-0 place-items-center rounded-[12px] bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-[18px]",
                          `tone-${look.tone}`,
                        )}
                      >
                        {look.icon}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                        <span className="flex items-center justify-between gap-2">
                          <b className={cn("truncate text-sm", on ? "text-accent-subtle-foreground" : "text-foreground")}>{role.name}</b>
                          <code className="org-faint shrink-0 font-mono text-[11px] font-semibold">{role.code}</code>
                        </span>
                        <span className="truncate text-xs text-subtle">
                          {role.code === "admin"
                            ? t("access.message.role_meta_admin")
                            : `${t("access.message.role_summary", { count: role.permissions.length })} · ${role.active ? t("base.state.active") : t("base.state.inactive")}`}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </section>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void createRole();
                }}
                className="flex flex-col gap-2.5 rounded-3xl border border-line bg-surface p-4"
              >
                <span className="flex items-center gap-2.5">
                  <span aria-hidden className="grid size-[30px] place-items-center rounded-[9px] bg-accent-soft text-accent [&>svg]:size-4">
                    <Plus />
                  </span>
                  <h2 className="text-sm font-bold text-foreground">{t("access.view.create_role")}</h2>
                </span>
                <Field label={t("access.field.code")}>
                  <input
                    required
                    value={newRole.code}
                    onChange={(e) => setNewRole({ ...newRole, code: e.target.value })}
                    placeholder={t("access.field.code_placeholder")}
                    className={cn(FIELD, "font-mono font-medium")}
                  />
                </Field>
                <Field label={t("access.field.name")}>
                  <input
                    required
                    value={newRole.name}
                    onChange={(e) => setNewRole({ ...newRole, name: e.target.value })}
                    placeholder={t("access.field.name_placeholder")}
                    className={FIELD}
                  />
                </Field>
                <Field label={t("access.field.description")}>
                  <textarea
                    value={newRole.description}
                    onChange={(e) => setNewRole({ ...newRole, description: e.target.value })}
                    placeholder={t("access.field.description_placeholder")}
                    rows={2}
                    className={cn(FIELD, "h-16 resize-none py-2.5")}
                  />
                </Field>
                <button
                  type="submit"
                  disabled={saving}
                  className="motion-press inline-flex h-10 items-center justify-center gap-2 rounded-full bg-accent-soft text-sm font-bold text-accent-subtle-foreground disabled:opacity-60 [&>svg]:size-4"
                >
                  <Plus aria-hidden />
                  {t("access.action.create_role")}
                </button>
              </form>
              <p className="flex gap-2.5 rounded-2xl border border-dashed border-[#dce2ef] bg-surface px-3.5 py-3 text-xs leading-normal text-subtle dark:border-line-strong">
                <Info className="org-faint mt-px size-4 shrink-0" aria-hidden />
                <span>
                  {t("access.message.additive")
                    .split("{strong}")
                    .flatMap((part, i) =>
                      i
                        ? [
                            <b key={i} className="text-foreground">
                              {t("access.message.additive_strong")}
                            </b>,
                            part,
                          ]
                        : [part],
                    )}
                </span>
              </p>
            </aside>
            {current && (
              <Editor
                role={current}
                look={roleLook(current, roles.indexOf(current))}
                permissions={permissions}
                grouped={grouped}
                draft={draft}
                saving={saving}
                onToggle={togglePermission}
                onGroup={(codes, on) => setDraft((v) => (on ? [...new Set([...v, ...codes])] : v.filter((c) => !codes.includes(c))))}
                onReset={() => setDraft(current.permissions)}
                onSave={() => void savePermissions()}
                onDelete={() => removeRole(current)}
              />
            )}
          </div>
        </TabsContent>
      )}
      {isAdmin && (
        <TabsContent value="members" className="mt-0">
          <section className="overflow-hidden rounded-3xl border border-line bg-surface">
            <div className="border-b border-line px-6 py-5">
              <h2 className="text-base font-bold text-foreground">{t("access.view.members_title")}</h2>
              <p className="text-sm text-subtle">{t("access.view.members_hint")}</p>
            </div>
            <div className="divide-y divide-line">
              {members.map((member) => (
                <div key={member.membership_id} className="grid items-center gap-3 px-6 py-4 lg:grid-cols-[minmax(200px,1fr)_2fr]">
                  <div className="flex min-w-0 items-center gap-3">
                    <span aria-hidden className="initials grid size-10 shrink-0 place-items-center text-xs">
                      {initialsOf(member.name || member.email)}
                    </span>
                    <div className="min-w-0">
                      <strong className="block truncate text-sm text-foreground">
                        {member.name}
                        {member.is_admin && (
                          <span className="tone-violet ms-2 rounded-md bg-[var(--tone-soft)] px-1.5 py-px align-middle text-[11px] font-bold text-[var(--tone-ink)]">
                            {t("web.role.admin")}
                          </span>
                        )}
                      </strong>
                      <span className="block truncate text-xs text-subtle">{member.email}</span>
                    </div>
                  </div>
                  <fieldset className="flex flex-wrap gap-2">
                    <legend className="sr-only">{t("access.view.tab_roles")}</legend>
                    {roles
                      .filter((r) => r.active)
                      .map((role) => (
                        <Checkbox
                          key={role.id}
                          className={cn(
                            "rounded-full border px-3 py-1.5 text-sm font-semibold",
                            member.roles.includes(role.id)
                              ? "border-[#c9d6ff] bg-accent-soft text-accent-subtle-foreground dark:border-accent/40"
                              : "border-line text-muted",
                          )}
                          checked={member.roles.includes(role.id)}
                          onCheckedChange={() => toggleMemberRole(member, role.id)}
                          label={role.name}
                        />
                      ))}
                  </fieldset>
                </div>
              ))}
            </div>
          </section>
        </TabsContent>
      )}
      {confirming?.kind === "delete" && (
        <ConfirmationDialog
          open
          title={confirming.role.name}
          description={t("access.message.confirm_delete", { name: confirming.role.name })}
          confirmLabel={t("base.action.delete")}
          confirmVariant="destructive"
          onOpenChange={(open) => {
            if (!open) setConfirming(null);
          }}
          cancelLabel={t("base.action.cancel")}
          onConfirm={() => {
            const { role } = confirming;
            setConfirming(null);
            void deleteRole(role);
          }}
        />
      )}
      {confirming?.kind === "admin" && (
        <ConfirmationDialog
          open
          title={confirming.member.name || confirming.member.email}
          description={t("access.message.confirm_admin", { name: confirming.member.name || confirming.member.email })}
          confirmLabel={t("access.action.make_admin")}
          onOpenChange={(open) => {
            if (!open) setConfirming(null);
          }}
          cancelLabel={t("base.action.cancel")}
          onConfirm={() => {
            const { member, roleID } = confirming;
            setConfirming(null);
            void applyMemberRole(member, roleID);
          }}
        />
      )}
    </Tabs>
  );
}

const FIELD =
  "h-10 w-full rounded-[12px] border border-[#e3e8f2] bg-surface px-3 text-sm text-foreground outline-none placeholder:text-[#b4bbd0] focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-ring/30 dark:border-line";
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-[5px]">
      <span className="text-xs font-bold text-muted">{label}</span>
      {children}
    </label>
  );
}

// A role's mark: the three the platform ships in the tones the design gives
// them, any other in a tone of its own.
const OTHER_ROLE_TONES: Tone[] = ["amber", "sky", "red"];
function roleLook(role: Role, index: number): { tone: Tone; icon: React.ReactNode } {
  if (role.code === "admin") return { tone: "violet", icon: <ShieldCheck /> };
  if (role.code === "manager") return { tone: "teal", icon: <Briefcase /> };
  if (role.code === "user") return { tone: "blue", icon: <UserRound /> };
  return { tone: OTHER_ROLE_TONES[index % OTHER_ROLE_TONES.length], icon: <KeyRound /> };
}

// Each app's rights under its own mark: the ones the platform knows by name,
// anything else by what its code says.
const APP_LOOK: Record<string, { tone: Tone; icon: React.ReactNode }> = {
  documents: { tone: "blue", icon: <FileText /> },
  egov: { tone: "sky", icon: <Landmark /> },
  hrms: { tone: "amber", icon: <Users /> },
  join_requests: { tone: "red", icon: <DoorOpen /> },
  organisation: { tone: "teal", icon: <Building2 /> },
};

type Filter = "all" | "on" | "off";

/** One role's rights, by app: a switch per app, a box per right, and what is not saved yet marked as such. */
function Editor({
  role,
  look,
  permissions,
  grouped,
  draft,
  saving,
  onToggle,
  onGroup,
  onReset,
  onSave,
  onDelete,
}: {
  role: Role;
  look: { tone: Tone; icon: React.ReactNode };
  permissions: Permission[];
  grouped: [string, Permission[]][];
  draft: string[];
  saving: boolean;
  onToggle: (code: string) => void;
  onGroup: (codes: string[], on: boolean) => void;
  onReset: () => void;
  onSave: () => void;
  onDelete: () => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState<Filter>("all");
  const admin = role.code === "admin";
  const has = (code: string) => admin || draft.includes(code);
  const saved = new Set(role.permissions);
  const changes = admin ? 0 : permissions.filter((p) => draft.includes(p.code) !== saved.has(p.code)).length;
  const held = permissions.filter((p) => has(p.code)).length;
  const needle = query.trim().toLowerCase();
  const visible = grouped
    .map(
      ([app, items]) =>
        [
          app,
          items.filter(
            (p) =>
              (!needle || `${p.name} ${p.code}`.toLowerCase().includes(needle)) && (filter === "all" || (filter === "on") === has(p.code)),
          ),
        ] as [string, Permission[]],
    )
    .filter(([, items]) => items.length > 0);
  const appName = (app: string) => {
    const key = `access.app.${app}`;
    const text = t(key);
    return text === key ? app : text;
  };
  return (
    <section className="overflow-hidden rounded-3xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-6 py-5">
        <span className="flex min-w-0 items-center gap-3.5">
          <span
            aria-hidden
            className={cn(
              "grid size-12 shrink-0 place-items-center rounded-[14px] bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-[22px]",
              `tone-${look.tone}`,
            )}
          >
            {look.icon}
          </span>
          <span className="flex min-w-0 flex-col gap-1">
            <span className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-extrabold tracking-[-0.02em] text-foreground">{role.name}</h2>
              <code className="rounded-md bg-background-muted px-2 py-0.5 font-mono text-xs font-semibold text-muted">{role.code}</code>
            </span>
            <span className="text-sm text-subtle">{role.description || t("access.message.no_description")}</span>
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-2.5">
          <span className="flex flex-col items-end gap-1.5">
            <span className="text-xs text-subtle">
              <b className="text-sm text-foreground">{held}</b> {t("access.message.of_rights", { total: permissions.length })}
            </span>
            <span className="h-1.5 w-[120px] overflow-hidden rounded-full bg-background-muted" role="presentation">
              <span
                className="block h-full bg-[#0f9e8a]"
                style={{ width: `${permissions.length ? Math.round((held / permissions.length) * 100) : 0}%` }}
              />
            </span>
          </span>
          <span aria-hidden className="mx-1.5 h-8 w-px bg-line" />
          {!role.system && (
            <IconButton
              variant="outline"
              className="border-danger-border text-danger hover:bg-danger-soft"
              disabled={saving}
              onClick={onDelete}
              aria-label={t("base.action.delete")}
              icon={<Trash2 />}
            />
          )}
          <button
            type="button"
            onClick={onReset}
            disabled={changes === 0 || saving}
            className="motion-press inline-flex h-10 items-center rounded-full border border-[#e3e8f2] px-4 text-sm font-semibold text-muted hover:bg-background-muted disabled:opacity-50 dark:border-line"
          >
            {t("base.action.cancel")}
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={admin || changes === 0 || saving}
            className="motion-press inline-flex h-10 items-center gap-2 rounded-full bg-accent px-[18px] text-sm font-bold text-on-accent disabled:opacity-50"
          >
            {saving ? <Spinner size="sm" decorative /> : null}
            {t("base.action.save")}
            {changes > 0 && <span className="rounded-full bg-white/20 px-[7px] py-px font-mono text-xs font-bold">{changes}</span>}
          </button>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-b border-line bg-[#fbfcfe] px-6 py-3.5 dark:bg-background-subtle">
        <label className="flex h-10 max-w-[360px] flex-1 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-sm max-sm:max-w-none max-sm:basis-full">
          <Search className="org-faint size-4 shrink-0" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("access.field.search")}
            aria-label={t("access.field.search")}
            className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-[#8a93b0]"
          />
        </label>
        <span className="flex gap-1 rounded-full border border-line bg-surface p-1" role="group">
          {(["all", "on", "off"] as Filter[]).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={cn(
                "h-8 rounded-full px-3.5 text-sm",
                filter === value
                  ? "bg-accent-soft font-bold text-accent-subtle-foreground"
                  : "font-semibold text-muted hover:text-foreground",
              )}
            >
              {t(`access.filter.${value}`)}
            </button>
          ))}
        </span>
        {changes > 0 && (
          <span className="tone-amber ms-auto flex items-center gap-2 rounded-full bg-[var(--tone-soft)] px-3 py-1.5 text-xs font-bold text-[var(--tone-ink)]">
            <i aria-hidden className="size-[7px] rounded-full bg-[var(--tone-fg)]" />
            {t("access.message.unsaved", { n: changes })}
          </span>
        )}
      </div>

      <div className="space-y-4 px-6 pt-5 pb-6">
        {admin && <Alert variant="warning">{t("access.message.admin_note")}</Alert>}
        {visible.length === 0 ? (
          <p className="py-10 text-center text-sm text-subtle">{t("access.message.no_match")}</p>
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
            {visible.map(([app, items]) => {
              const all = grouped.find(([a]) => a === app)?.[1] ?? items;
              const on = all.filter((p) => has(p.code)).length,
                full = on === all.length;
              const appLook = APP_LOOK[app] ?? { tone: toneFor(app), icon: <Puzzle /> };
              return (
                <fieldset key={app} className="overflow-hidden rounded-[18px] border border-line">
                  <legend className="sr-only">{appName(app)}</legend>
                  <div className="flex items-center gap-3 border-b border-line bg-background-subtle px-3.5 py-3">
                    <span
                      aria-hidden
                      className={cn(
                        "grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-4",
                        `tone-${appLook.tone}`,
                      )}
                    >
                      {appLook.icon}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-px">
                      <b className="truncate text-sm text-foreground">{appName(app)}</b>
                      <code className="org-faint font-mono text-[11px] font-semibold">{app}</code>
                    </span>
                    <span className={cn("font-mono text-xs font-semibold", full ? "text-[#0b7a6b]" : "text-[#9a5a00]")}>
                      {on} / {all.length}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={full}
                      aria-label={t("access.action.toggle_group", { name: appName(app) })}
                      disabled={admin}
                      onClick={() =>
                        onGroup(
                          all.map((p) => p.code),
                          !full,
                        )
                      }
                      className={cn(
                        "flex h-5 w-9 shrink-0 rounded-full p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                        full ? "justify-end bg-[#0f9e8a]" : "justify-start bg-[#cbd3e6] dark:bg-line-strong",
                      )}
                    >
                      <span className="size-4 rounded-full bg-white" />
                    </button>
                  </div>
                  {items.map((p) => {
                    const checked = has(p.code),
                      changed = !admin && draft.includes(p.code) !== saved.has(p.code);
                    return (
                      <label
                        key={p.code}
                        className={cn(
                          "flex cursor-pointer gap-3 border-t border-line px-3.5 py-3 first-of-type:border-t-0",
                          changed ? "bg-[#fffcf4] dark:bg-[var(--tone-soft)] tone-amber" : "bg-surface",
                          admin && "cursor-default",
                        )}
                      >
                        <input
                          type="checkbox"
                          className="peer sr-only"
                          checked={checked}
                          disabled={admin}
                          onChange={() => onToggle(p.code)}
                        />
                        <span
                          aria-hidden
                          className={cn(
                            "mt-px grid size-[18px] shrink-0 place-items-center rounded-[5px] border-[1.5px] peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                            checked ? "border-accent bg-accent text-on-accent" : "border-[#cbd3e6] bg-surface dark:border-line-strong",
                          )}
                        >
                          {checked && <Check className="size-3" strokeWidth={3} />}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <b className={cn("text-sm", checked ? "text-foreground" : "text-muted")}>{p.name}</b>
                            <code className="rounded-[5px] bg-background-muted px-1.5 py-px font-mono text-[11px] font-semibold text-subtle">
                              {p.code}
                            </code>
                            {changed && (
                              <span className="tone-amber rounded-[5px] bg-[var(--tone-soft)] px-1.5 py-px text-[11px] font-bold text-[var(--tone-ink)]">
                                {t("access.message.changed")}
                              </span>
                            )}
                          </span>
                          {p.description && <span className="text-xs leading-normal text-subtle">{p.description}</span>}
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
