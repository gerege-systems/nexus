"use client";

/**
 * Every organisation on the deployment.
 *
 * The console's front page was this list until CP-4 gave it a health summary;
 * the list moved here rather than being squeezed onto it, because they answer
 * different questions — "is the platform well" and "who is on it" — and a
 * screen that tries to do both does neither at a glance.
 */

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Building2, Plus, Search } from "lucide-react";

import { useConsole } from "@/portals/admin/console/console";
import { AllowedAppsPicker, type AllowedAppsValue } from "@/portals/admin/console/allowed-apps";
import EIDWidget from "@/features/auth/eid-widget";
import Stat from "@/portals/admin/console/stat";
import {
  BASE,
  cp,
  type DirectoryOrganisation,
  type OrganisationApp,
  type TenantSummary,
  type VerifiedPerson,
} from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { keepTypedInput } from "@/shared/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input, type InputProps } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatMoment } from "@/shared/datetime";
import { useUrlState } from "@/shared/hooks/url-state";
import { usePhone } from "@/shared/hooks/use-phone";
import TenantsPhone from "@/portals/admin/console/phone/tenants-phone";

export default function Tenants() {
  const { t } = useI18n();
  const { operator } = useConsole();
  const phone = usePhone();
  const canCreate = operator.role === "superadmin" || operator.role === "operator";
  const [creating, setCreating] = useState(false);
  // Хайлт нь хаягт үлдэнэ: refresh, back, линк хуваалцах гурвуулаа ажиллана.
  // Бичихэд шууд хариу өгөхийн тулд талбар нь локал төлөвтэй, хаяг руу нь
  // ачаалалттай хамт debounce-оор бичигдэнэ.
  const [urlState, setUrlState] = useUrlState({ q: "" });
  const [search, setSearch] = useState(urlState.q);
  const [tenants, setTenants] = useState<TenantSummary[]>([]);
  const [state, setState] = useState<TenantState | "">("");
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState("");

  const load = useCallback(
    async (query: string, signal?: AbortSignal) => {
      setLoading(true);
      try {
        const result = await cp.tenants(query);
        // An answer to a query already typed past must not replace the newer one.
        if (signal?.aborted) return;
        setTenants(result.tenants);
        setFailure("");
      } catch (error) {
        if (signal?.aborted) return;
        setFailure(describeError(error, t));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    // Debounced, so typing a registration number is one query rather than
    // eleven.
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setUrlState({ q: search });
      void load(search, controller.signal);
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, load, setUrlState]);

  const counts = { active: 0, suspended: 0, deleting: 0 };
  for (const tenant of tenants) counts[tenantState(tenant)]++;
  const shown = state ? tenants.filter((tenant) => tenantState(tenant) === state) : tenants;
  const dialog = creating && (
    <NewTenantDialog
      onClose={() => setCreating(false)}
      onCreated={() => {
        setCreating(false);
        void load(search);
      }}
    />
  );
  const onCreate = canCreate ? () => setCreating(true) : undefined;
  if (phone) return <TenantsPhone {...{ shown, counts, state, setState, search, setSearch, loading, failure, onCreate, dialog }} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold text-foreground">{t("cp.section.tenants")}</h1>
          <p className="mt-1 text-sm text-muted">{t("cp.view.subtitle")}</p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-on-accent hover:brightness-105 max-md:h-12 max-md:w-full max-md:justify-center max-md:rounded-2xl max-md:font-bold"
          >
            <Plus className="w-4 h-4" />
            {t("cp.action.new_tenant")}
          </button>
        )}
      </div>

      {/* The organisations found, by the three states one can be in; a
          figure is also the filter for its rows. */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={t("base.label.all")} value={loading ? undefined : tenants.length} />
        <Stat label={t("cp.state.active")} value={loading ? undefined : counts.active} tone="success" />
        <Stat
          label={t("cp.state.suspended")}
          value={loading ? undefined : counts.suspended}
          tone={counts.suspended ? "warning" : undefined}
        />
        <Stat label={t("cp.state.deleting")} value={loading ? undefined : counts.deleting} tone={counts.deleting ? "danger" : undefined} />
      </div>

      <div
        role="group"
        aria-label={t("cp.field.state")}
        className="flex w-max max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1"
      >
        {(["", "active", "suspended", "deleting"] as const).map((value) => (
          <button
            key={value || "all"}
            type="button"
            aria-pressed={state === value}
            onClick={() => setState(value)}
            className={cn(
              "h-8 rounded-full px-3.5 text-sm whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring",
              state === value
                ? "bg-accent-soft font-bold text-accent-subtle-foreground"
                : "font-semibold text-muted hover:bg-background-muted",
            )}
          >
            {value ? t(`cp.state.${value}`) : t("base.label.all")}{" "}
            <span className="tabular-nums text-subtle">{value ? counts[value] : tenants.length}</span>
          </button>
        ))}
      </div>

      <Field>
        <FieldLabel htmlFor="tenants-search" className="sr-only">
          {t("cp.field.search")}
        </FieldLabel>
        <Input
          id="tenants-search"
          type="search"
          prefix={<Search className="size-4" />}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("cp.field.search")}
        />
      </Field>

      {failure && (
        <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
          {t("cp.message.load_failed")}
        </p>
      )}

      <Card padding="none" className="overflow-hidden">
        <Table containerClassName="rounded-none border-0">
          <TableHeader>
            <TableRow>
              <TableHead>{t("cp.field.organisation")}</TableHead>
              <TableHead>{t("cp.field.registration")}</TableHead>
              <TableHead className="text-end">{t("cp.field.users")}</TableHead>
              <TableHead className="text-end">{t("cp.field.apps")}</TableHead>
              <TableHead>{t("cp.field.last_activity")}</TableHead>
              <TableHead>{t("cp.field.state")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((tenant) => (
              <TableRow key={tenant.id}>
                <TableCell>
                  <Link href={`/cp/tenants/${tenant.id}`} className="flex items-center gap-2 font-medium text-foreground hover:underline">
                    <Building2 className="w-4 h-4 text-muted" />
                    {tenant.name}
                    {tenant.root && <Badge tone="accent">{t("cp.state.root")}</Badge>}
                  </Link>
                  <span className="text-xs text-muted">{tenant.slug}</span>
                </TableCell>
                <TableCell className="text-muted">{tenant.registration_number || "—"}</TableCell>
                <TableCell className="text-end tabular-nums">{tenant.user_count}</TableCell>
                <TableCell className="text-end tabular-nums">{tenant.app_count}</TableCell>
                <TableCell className="text-muted">{formatMoment(tenant.last_activity_at) || t("cp.message.never")}</TableCell>
                <TableCell>
                  {tenant.deletion_scheduled_at ? (
                    <Badge tone="danger">{t("cp.state.deleting")}</Badge>
                  ) : tenant.suspended_at ? (
                    <Badge tone="warning">{t("cp.state.suspended")}</Badge>
                  ) : (
                    <Badge tone="success">{t("cp.state.active")}</Badge>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {shown.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-foreground-muted">
                  {loading ? (
                    <span role="status" className="inline-flex items-center gap-2">
                      <Spinner size="sm" decorative />
                      {t("base.message.loading")}
                    </span>
                  ) : (
                    t("cp.message.no_tenants")
                  )}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
      {dialog}
    </div>
  );
}

/**
 * Opening an organisation.
 *
 * Two things here are read rather than typed. The organisation's details come
 * from the Gerege Core register — a name typed from a form is a name that is
 * nearly right, and "nearly" is what makes two records of the same company.
 * The first administrator is chosen from the people this deployment has
 * already watched sign in with e-ID, so the account that ends up running an
 * organisation is one somebody proved they hold, rather than an address
 * somebody typed. The apps are the deployment's own list (GET /tenants/apps):
 * which the organisation is allowed, and which to install now; a deployment
 * that lists none keeps the comma-separated slugs.
 */
function NewTenantDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { t } = useI18n();
  // An organisation is opened from its registration number alone: the name,
  // the legal name and the slug (the number itself) come from the register.
  const [registration, setRegistration] = useState("");
  const [apps, setApps] = useState("");
  // The deployment's organisation apps; empty keeps the typed list above.
  const [offered, setOffered] = useState<OrganisationApp[]>([]);
  const [access, setAccess] = useState<AllowedAppsValue>({ all: true, allowed: [] });
  const [install, setInstall] = useState<string[]>([]);
  const [failure, setFailure] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  // The register.
  const [looking, setLooking] = useState(false);
  const [found, setFound] = useState<DirectoryOrganisation | null>(null);

  // The administrator.
  const [people, setPeople] = useState<VerifiedPerson[]>([]);
  const [directory, setDirectory] = useState(true);
  const [search, setSearch] = useState("");
  const [admin, setAdmin] = useState<VerifiedPerson | null>(null);
  // Somebody not on the list yet, filed by register number (people.Create).
  const [filing, setFiling] = useState(false);
  const [newReg, setNewReg] = useState("");
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [filingBusy, setFilingBusy] = useState(false);
  // Or the person themselves, in front of the screen: they scan the console's
  // e-ID QR code with their own phone (POST /people/eid). Offered only where
  // the console has e-ID.
  const [eidEnabled, setEIDEnabled] = useState(false);
  const [scanning, setScanning] = useState(false);
  useEffect(() => {
    cp.eidAvailable()
      .then((a) => setEIDEnabled(a.enabled))
      .catch(() => setEIDEnabled(false));
    cp.organisationApps()
      .then((a) => setOffered(a.apps))
      .catch(() => setOffered([]));
  }, []);
  // Every keystroke asks; only the latest question's answer may land.
  const peopleQuery = useRef(0);

  const loadPeople = useCallback(
    async (query: string) => {
      const asked = ++peopleQuery.current;
      try {
        const answer = await cp.verifiedPeople(query);
        if (asked !== peopleQuery.current) return;
        setPeople(answer.people);
        setDirectory(answer.directory);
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

  async function lookUp() {
    if (!registration.trim()) return;
    setLooking(true);
    setFailure("");
    try {
      const org = await cp.findOrganisation(registration.trim());
      setFound(org);
      setRegistration(org.registration_number);
    } catch (error) {
      setFound(null);
      setFailure(describeError(error, t));
    } finally {
      setLooking(false);
    }
  }

  async function fileNewAdmin() {
    setFilingBusy(true);
    setFailure("");
    try {
      const reg = newReg.trim().toUpperCase();
      const created = await cp.createPerson({ reg_number: reg, name: newName.trim(), email: newEmail.trim() || undefined });
      setAdmin({
        user_id: created.user_id,
        name: newName.trim(),
        email: newEmail.trim(),
        reg_number: reg,
        linked_at: "",
        last_seen_at: "",
        organisations: 0,
      } as VerifiedPerson);
      setFiling(false);
      setNewReg("");
      setNewName("");
      setNewEmail("");
      void loadPeople(search);
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setFilingBusy(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      const created = await cp.createTenant({
        registration_number: registration.trim(),
        apps: offered.length
          ? offered.filter((app) => install.includes(app.id)).map((app) => app.slug)
          : apps
              .split(",")
              .map((app) => app.trim())
              .filter(Boolean),
        allowed_apps: offered.length && !access.all ? access.allowed : null,
        admin_user_id: admin?.user_id,
      });
      // An organisation created with an app that would not install, or an
      // invitation that could not be sent, is still an organisation — and the
      // operator has to be told which parts did not land rather than finding
      // out when the customer calls.
      // A chosen administrator is not invited — they already have a way in —
      // so a missing invitation is only worth reporting when one was meant.
      // An invited administrator gets a mailed code and no link, so the
      // operator is shown where to send them.
      if (created.failed.length || created.invited || !created.admin_existed) {
        setNotice(
          [
            created.failed.length ? `${t("cp.field.apps")}: ${created.failed.join(", ")}` : "",
            created.invited ? t("cp.message.invited_code", { url: created.set_password_url ?? "" }) : created.invite_error || "",
          ]
            .filter(Boolean)
            .join(" · "),
        );
        return;
      }
      onCreated();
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
          <DialogTitle>{t("cp.action.new_tenant")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {failure && (
            <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
              {failure}
            </p>
          )}
          {notice && (
            <div className="space-y-2">
              <p className="text-sm rounded-lg bg-warning-soft text-warning border border-warning-border px-3 py-2">{notice}</p>
              <Button onClick={onCreated}>{t("cp.action.back")}</Button>
            </div>
          )}

          {!notice && (
            <>
              {/* The registration number is the only thing typed: the register
                (the Gerege API Gateway) answers with the rest. */}
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <TextField
                    label={t("cp.field.registration")}
                    value={registration}
                    onChange={(value) => {
                      setRegistration(value);
                      setFound(null);
                    }}
                    required
                  />
                </div>
                <Button
                  variant="outline"
                  onClick={() => void lookUp()}
                  disabled={!registration.trim()}
                  loading={looking}
                  leadingIcon={<Search />}
                >
                  {t("cp.action.look_up")}
                </Button>
              </div>
              {found && (
                <p className="text-xs rounded-lg bg-accent-soft text-accent px-3 py-2">
                  {t("cp.message.from_the_register", { name: found.legal_name || found.name })}
                  {found.address ? ` · ${found.address}` : ""}
                  {` · ${t("cp.field.slug")}: ${found.registration_number.toLowerCase()}`}
                </p>
              )}
              {offered.length ? (
                <AllowedAppsPicker apps={offered} value={access} onChange={setAccess} install={install} onInstallChange={setInstall} />
              ) : (
                <TextField label={t("cp.field.install_apps")} value={apps} onChange={setApps} />
              )}

              {/* The first administrator, chosen rather than typed. */}
              <div className="space-y-2">
                <p className="text-sm font-medium text-foreground">{t("cp.field.admin")}</p>
                <p className="text-xs text-muted">{t("cp.hint.admin_is_chosen")}</p>
                {admin ? (
                  <div className="flex items-center gap-3 rounded-lg border border-accent bg-accent-soft px-3 py-2">
                    <span className="min-w-0 flex-1">
                      <strong className="block text-sm text-foreground truncate">{admin.name}</strong>
                      <span className="block text-xs text-muted truncate">
                        {[admin.email, admin.reg_number].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <Button variant="outline" size="sm" onClick={() => setAdmin(null)}>
                      {t("cp.action.change")}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Field>
                      <FieldLabel htmlFor="new-tenant-admin-search" className="sr-only">
                        {t("cp.field.search_people")}
                      </FieldLabel>
                      <Input
                        id="new-tenant-admin-search"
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
                      {people.map((person) => (
                        <button
                          key={person.user_id}
                          type="button"
                          onClick={() => setAdmin(person)}
                          className="w-full text-start px-3 py-2 hover:bg-surface-hover"
                        >
                          <strong className="block text-sm text-foreground truncate">{person.name}</strong>
                          <span className="block text-xs text-muted truncate">
                            {person.email}
                            {person.reg_number ? ` · ${person.reg_number}` : ""}
                            {" · "}
                            {t("cp.message.already_in", { count: String(person.organisations) })}
                            {" · "}
                            {formatMoment(person.last_seen_at)}
                          </span>
                        </button>
                      ))}
                      {people.length === 0 && <p className="px-3 py-3 text-sm text-muted">{t("cp.message.no_verified_people")}</p>}
                    </div>
                    {filing ? (
                      <div className="space-y-2 rounded-lg border border-line p-3">
                        <p className="m-0 text-xs text-muted">{t("cp.hint.file_person")}</p>
                        <TextField label={t("cp.field.reg_number")} value={newReg} onChange={setNewReg} placeholder="АА00112233" />
                        <TextField label={t("cp.field.name")} value={newName} onChange={setNewName} />
                        <TextField label={t("cp.field.email_optional")} type="email" value={newEmail} onChange={setNewEmail} />
                        <div className="flex justify-end gap-2">
                          <Button type="button" variant="ghost" size="sm" onClick={() => setFiling(false)}>
                            {t("cp.action.cancel")}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            loading={filingBusy}
                            disabled={!newReg.trim() || !newName.trim()}
                            onClick={() => void fileNewAdmin()}
                          >
                            {t("cp.action.file_person")}
                          </Button>
                        </div>
                      </div>
                    ) : scanning ? (
                      <div className="space-y-2 rounded-lg border border-line p-3">
                        <p className="m-0 text-xs text-muted">{t("cp.hint.scan_eid")}</p>
                        <EIDWidget
                          api={BASE}
                          options={{
                            startPath: "/session/eid/start",
                            pollPath: "/people/eid",
                            qrPath: "/session/eid/qr",
                            mockApprovePath: "/session/eid/mock-approve",
                            registration: false,
                            label: t("cp.action.show_eid_qr"),
                          }}
                          kind="cp-signin"
                          next="/cp/tenants"
                          onSuccess={(result) => {
                            const person = result as { user_id?: string; name?: string; reg_number?: string };
                            if (!person.user_id) return;
                            setAdmin({
                              user_id: person.user_id,
                              name: person.name ?? "",
                              email: "",
                              reg_number: person.reg_number ?? "",
                              linked_at: "",
                              last_seen_at: "",
                              organisations: 0,
                            } as VerifiedPerson);
                            setScanning(false);
                            void loadPeople(search);
                          }}
                        />
                        <div className="flex justify-end">
                          <Button type="button" variant="ghost" size="sm" onClick={() => setScanning(false)}>
                            {t("cp.action.cancel")}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {eidEnabled && (
                          <Button type="button" size="sm" onClick={() => setScanning(true)}>
                            {t("cp.action.scan_eid")}
                          </Button>
                        )}
                        <Button type="button" variant="outline" size="sm" onClick={() => setFiling(true)}>
                          {t("cp.action.file_new_person")}
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={onClose}>
                  {t("cp.action.cancel")}
                </Button>
                <Button type="submit" disabled={!admin || !found} loading={busy} title={admin ? undefined : t("cp.hint.admin_is_chosen")}>
                  {t("cp.action.create")}
                </Button>
              </div>
            </>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TextField({
  label,
  value,
  onChange,
  required,
  type = "text",
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: InputProps["type"];
  placeholder?: string;
}) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        type={type}
        required={required}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

type TenantState = "active" | "suspended" | "deleting";
/** A deletion outranks a suspension: an organisation awaiting deletion is on its way out either way. */
function tenantState(tenant: TenantSummary): TenantState {
  if (tenant.deletion_scheduled_at) return "deleting";
  return tenant.suspended_at ? "suspended" : "active";
}
