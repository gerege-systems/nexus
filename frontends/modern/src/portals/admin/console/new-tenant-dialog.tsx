"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";

import { AllowedAppsPicker, type AllowedAppsValue } from "@/portals/admin/console/allowed-apps";
import EIDWidget from "@/features/auth/eid-widget";
import { BASE, cp, type DirectoryOrganisation, type OrganisationApp, type VerifiedPerson } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { keepTypedInput } from "@/shared/dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input, type InputProps } from "@/components/ui/input";
import { formatMoment } from "@/shared/datetime";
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
export function NewTenantDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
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
