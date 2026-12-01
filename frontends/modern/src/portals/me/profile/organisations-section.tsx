"use client";

import { useId, useEffect, useState } from "react";
import { Building2, ChevronRight, FlaskConical, Plus } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { HomeCardHead } from "@/portals/me/home/cards";
import { keepTypedInput } from "@/shared/dialog";

import { api } from "@/shell/api";
import type { MySandbox } from "@/shared/api/client";
import { describeError } from "@/shared/api/error";
import { useI18n, type DictionaryKey } from "@/shared/i18n";
import type { Profile } from "./types";
import { AskToJoinDialog } from "./join-dialog";
import { InvitationOffers } from "./invitation-offers";

/**
 * «Харьяалагдах байгууллага» — /profile-оос гарсан, өөрчлөлтгүй.
 *
 * `askToJoin` нь зөвхөн /me дээр, гэрийн хэрэглэгчид үнэн: байгууллагын
 * гишүүн өөрийн байгууллагаараа асуудаг тул энэ товч тэдэнд утгагүй. Форм
 * нь `api.askToJoin`, `api.searchDirectory`. Хүний гэр жагсаалтад орохгүй (энэ нь байгууллага биш), нэгдэх
 * хүсэлтүүд энд биш «Харилцагчид» › «Хүсэлт»-д (features/messages).
 */
export function OrganisationsSection({ organisations, askToJoin }: Pick<Profile, "organisations"> & { askToJoin?: boolean }) {
  const { t } = useI18n();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [foundOpen, setFoundOpen] = useState(false);
  // The person's sandbox (backend/internal/workspace/person/sandbox.go): undefined while
  // asked, null when they have none. A failed read is "none" — the button then
  // opens or answers the existing one, so nothing is lost by guessing.
  const [sandbox, setSandbox] = useState<MySandbox | null | undefined>(undefined);
  const [sandboxBusy, setSandboxBusy] = useState(false);
  const [sandboxFailed, setSandboxFailed] = useState("");

  useEffect(() => {
    let alive = true;
    api.mySandbox().then(
      (answer) => alive && setSandbox(answer),
      () => alive && setSandbox(null),
    );
    return () => {
      alive = false;
    };
  }, []);

  async function enter(id: string) {
    setSandboxBusy(true);
    setSandboxFailed("");
    try {
      await api.switchTenant(id);
      window.location.assign(homeAfterSwitch());
    } catch (err: unknown) {
      setSandboxFailed(describeError(err, t));
      setSandboxBusy(false);
    }
  }

  // Opens the sandbox if there is none yet, then moves the session into it —
  // the same landing as a freshly founded organisation.
  async function enterSandbox() {
    setSandboxBusy(true);
    setSandboxFailed("");
    try {
      const opened = sandbox ?? (await api.openSandbox());
      await api.switchTenant(opened.workspace_id);
      window.location.assign(homeAfterSwitch());
    } catch (err: unknown) {
      setSandboxFailed(describeError(err, t));
      setSandboxBusy(false);
    }
  }

  return (
    <Card asChild padding="none" className="overflow-hidden rounded-3xl border-line shadow-none">
      <section>
        <HomeCardHead tone="blue" icon={<Building2 />} title={t("profile.organisations")} />
        <div className="p-4">
          {/* One row, two halves: the header beside the title is too narrow for both. */}
          {askToJoin && (
            <div className="mb-3 grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" leadingIcon={<Plus />} onClick={() => setFoundOpen(true)}>
                {t("me.view.found_short")}
              </Button>
              <Button variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
                {t("me.view.ask_short")}
              </Button>
            </div>
          )}
          <ul className="profile__list md:grid-cols-2">
            {organisations.map((o) => (
              <li key={o.id}>
                {/* The whole row opens it: the session moves into the organisation, at its dashboard. */}
                <button
                  type="button"
                  disabled={sandboxBusy}
                  onClick={() => void (o.id === sandbox?.workspace_id ? enterSandbox() : enter(o.id))}
                  aria-label={`${o.name} — ${t("me.action.open_workspace")}`}
                  className="profile__row w-full cursor-pointer text-start outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="profile__icon">{o.id === sandbox?.workspace_id ? <FlaskConical /> : <Building2 />}</span>
                  <div className="profile__grow">
                    <b className="truncate">{o.name}</b>
                    <span>{o.slug}</span>
                  </div>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-subtle" />
                </button>
              </li>
            ))}
            {organisations.length === 0 && <li className="text-sm text-muted">{t("profile.message.no_organisations")}</li>}
          </ul>
        </div>
        <InvitationOffers />

        {/* A sandbox for somebody without a legal entity: test mode in an
            organisation of their own. Offered until they have one; afterwards
            it is a row above with its badge. */}
        {sandbox === null && (
          <div className="border-t border-line px-4 py-3">
            <div className="flex flex-wrap items-start gap-3">
              <span className="profile__icon">
                <FlaskConical />
              </span>
              {/* At least 12rem of text before the button wraps below it: a phone never squeezes the words to a letter a line. */}
              <div className="min-w-0 flex-1 basis-48 space-y-0.5">
                <p className="text-sm font-semibold text-foreground">{t("me.view.sandbox_title")}</p>
                <p className="text-xs leading-relaxed text-muted">{t("me.view.sandbox_subtitle")}</p>
              </div>
              <Button size="sm" variant="outline" leadingIcon={<FlaskConical />} loading={sandboxBusy} onClick={() => void enterSandbox()}>
                {t("me.action.found_sandbox")}
              </Button>
            </div>
          </div>
        )}
        {sandboxFailed && (
          <div className="px-4 pb-3">
            <Alert variant="danger" live>
              {sandboxFailed}
            </Alert>
          </div>
        )}

        {foundOpen && <FoundOrganisationDialog onClose={() => setFoundOpen(false)} />}

        {dialogOpen && <AskToJoinDialog onClose={() => setDialogOpen(false)} onAsked={() => undefined} />}
      </section>
    </Card>
  );
}

// «Байгууллагад нэгдэх» is a dialog of its own (./join-dialog), kept importable from here.
export { AskToJoinDialog };

/** "NTRMN-1234567" эсвэл "1234567" → "1234567". */
function slugOf(register: string) {
  return register
    .trim()
    .toLowerCase()
    .replace(/^ntr[a-z]*-/, "")
    .replace(/[^a-z0-9-]/g, "");
}

type Representation = {
  register: string;
  name: string;
  role: string;
  right_type: string;
  can_found: boolean;
  registered: boolean;
  workspace_id?: string;
};

/** Why a representation has no register button, if it has none. */
/** Where an organisation opens: «Work» stays in Work (a native app's window), elsewhere its dashboard (app/(auth)/dashboard). */
function homeAfterSwitch() {
  return window.location.pathname.startsWith("/work") ? "/work" : "/dashboard";
}

function representationNote(rep: Representation, t: (key: DictionaryKey) => string) {
  if (rep.registered) return rep.workspace_id ? "" : t("me.message.already_registered");
  return rep.can_found ? "" : t("me.message.not_admin_right");
}

/**
 * Байгууллага бүртгүүлэх — e-ID-д төлөөлөгч гэж бүртгэгдсэн байгууллагаа нээж,
 * анхны админ нь болно. Нотолгоог сервер e-ID-ээс дахин асууна; энд зөвхөн
 * аль байгууллагыг сонгосныг илгээнэ.
 */
export function FoundOrganisationDialog({ onClose, register = "" }: { onClose: () => void; register?: string }) {
  const { t } = useI18n();
  const id = useId();
  const [reps, setReps] = useState<Representation[] | null>(null);
  const [chosen, setChosen] = useState(register);
  // Хаяг нь анхдагчаар регистрийн дугаар — хүн өөрчилж болно.
  const [slug, setSlug] = useState(slugOf(register));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");
  const [founded, setFounded] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .getMyRepresentations()
      .then((answer) => alive && setReps(answer.representations || []))
      .catch((err: unknown) => {
        if (!alive) return;
        setReps([]);
        setFailed(describeError(err, t));
      });
    return () => {
      alive = false;
    };
  }, [t]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailed("");
    try {
      const answer = await api.foundOrganisation(chosen, slug.trim().toLowerCase());
      setFounded({ id: answer.workspace_id, name: answer.workspace_name });
    } catch (err: unknown) {
      setFailed(describeError(err, t));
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
      <DialogContent {...keepTypedInput()} showClose={false}>
        <form onSubmit={submit} className="p-5 space-y-3">
          <div>
            <DialogTitle>{t("me.view.found_title")}</DialogTitle>
            <DialogDescription>{t("me.view.found_subtitle")}</DialogDescription>
          </div>

          {founded ? (
            <Alert variant="success" live>
              <span className="flex flex-wrap items-center gap-3">
                <span className="flex-1">{t("me.message.founded", { name: founded.name })}</span>
                <Button
                  size="sm"
                  onClick={() => {
                    void api.switchTenant(founded.id).then(() => window.location.assign(homeAfterSwitch()));
                  }}
                >
                  {t("me.action.open_workspace")}
                </Button>
              </span>
            </Alert>
          ) : (
            <>
              {reps === null && <p className="text-sm text-muted">…</p>}
              {reps?.length === 0 && !failed && <p className="text-sm text-muted">{t("me.message.no_representations")}</p>}
              {reps && reps.length > 0 && (
                <ul className="divide-y divide-line rounded-lg border border-line" role="radiogroup">
                  {reps.map((rep) => (
                    <li key={rep.register}>
                      {rep.registered && rep.workspace_id ? (
                        // Already here, and this person is in it: open it rather than a
                        // radio that cannot be chosen and says nothing.
                        <div className="flex items-center gap-3 px-3 py-2">
                          <span className="min-w-0 flex-1">
                            <strong className="block text-sm truncate">{rep.name}</strong>
                            <small className="text-xs text-muted">
                              {rep.register} · {t("me.message.registered_here")}
                            </small>
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const workspace = rep.workspace_id as string;
                              void api.switchTenant(workspace).then(() => window.location.assign(homeAfterSwitch()));
                            }}
                          >
                            {t("me.action.open_workspace")}
                          </Button>
                        </div>
                      ) : (
                        <Field orientation="horizontal" data-disabled={!rep.can_found || undefined} className="px-3 py-2">
                          <input
                            type="radio"
                            id={`${id}-${rep.register}`}
                            name="register"
                            value={rep.register}
                            checked={chosen === rep.register}
                            disabled={!rep.can_found}
                            onChange={() => {
                              setChosen(rep.register);
                              setSlug(slugOf(rep.register));
                            }}
                          />
                          <FieldLabel htmlFor={`${id}-${rep.register}`} className="min-w-0 flex-col items-start gap-0 font-normal">
                            <strong className="block text-sm truncate">{rep.name}</strong>
                            <small className="text-xs text-muted">
                              {rep.register}
                              {rep.role && ` · ${rep.role}`}
                              {representationNote(rep, t) && ` · ${representationNote(rep, t)}`}
                            </small>
                          </FieldLabel>
                        </Field>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {chosen && (
                <Field>
                  <FieldLabel htmlFor={`${id}-slug`}>{t("me.field.found_slug")}</FieldLabel>
                  <Input
                    id={`${id}-slug`}
                    aria-describedby={`${id}-slug-desc`}
                    required
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    pattern="[a-z0-9][a-z0-9\-]{1,62}[a-z0-9]"
                  />
                  <FieldDescription id={`${id}-slug-desc`}>{t("me.field.found_slug_hint")}</FieldDescription>
                </Field>
              )}
            </>
          )}
          {failed && (
            <Alert variant="danger" live>
              {failed}
            </Alert>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={onClose}>
              {t("base.action.close")}
            </Button>
            {!founded && (
              <Button type="submit" loading={busy} disabled={!chosen || slug.trim() === ""} leadingIcon={<Building2 />}>
                {t("me.action.found")}
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
