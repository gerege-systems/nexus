"use client";

import { useEffect, useState } from "react";
import { Building2, FlaskConical, House, Landmark, Plus, Search, Send } from "lucide-react";
import { Alert, Button, Card, Input, Dialog, DialogContent, DialogTitle, DialogDescription } from "@gerege-systems/ui";
import { HomeCardHead } from "@/features/home/cards";
import { SandboxBadge } from "@/shell/tenant-choices";
import { keepTypedInput } from "@/shared/dialog";

import { api } from "@/shell/api";
import type { MySandbox } from "@/shared/api/client";
import { describeError } from "@/shared/api/error";
import { useI18n, type DictionaryKey } from "@/shared/i18n";
import { formatDay } from "@/shared/datetime";
import type { Profile } from "./types";

function when(iso: string) {
  const at = new Date(iso);
  return Number.isNaN(at.getTime()) ? "—" : formatDay(at);
}

type MyItem = {
  id: string;
  code: string;
  provider: string;
  status: string;
  answer: string;
  updated_at: string;
};

/**
 * «Харьяалагдах байгууллага» — /profile-оос гарсан, өөрчлөлтгүй.
 *
 * `askToJoin` нь зөвхөн /me дээр, гэрийн хэрэглэгчид үнэн: байгууллагын
 * гишүүн өөрийн байгууллагаараа асуудаг тул энэ товч тэдэнд утгагүй. Форм
 * болон жагсаалт нь устсан «Миний хүсэлтүүд» дэлгэцээс сэргээгдсэн логик —
 * `api.askToJoin`, `api.searchDirectory`, `api.getMyItems` өөрчлөлтгүй.
 */
export function OrganisationsSection({
  home,
  organisations,
  askToJoin,
}: Pick<Profile, "home" | "organisations"> & { askToJoin?: boolean }) {
  const { t } = useI18n();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [foundOpen, setFoundOpen] = useState(false);
  const [items, setItems] = useState<MyItem[] | null>(null);
  const [round, setRound] = useState(0);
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

  // Opens the sandbox if there is none yet, then moves the session into it —
  // the same landing as a freshly founded organisation.
  async function enterSandbox() {
    setSandboxBusy(true);
    setSandboxFailed("");
    try {
      const opened = sandbox ?? (await api.openSandbox());
      await api.switchTenant(opened.workspace_id);
      window.location.assign("/");
    } catch (err: unknown) {
      setSandboxFailed(describeError(err, t));
      setSandboxBusy(false);
    }
  }

  useEffect(() => {
    if (!askToJoin) return;
    let alive = true;
    void api.getMyItems().then((answer) => alive && setItems(answer.items || []));
    return () => {
      alive = false;
    };
  }, [askToJoin, round]);

  return (
    <Card asChild padding="none" className="overflow-hidden rounded-3xl border-line shadow-none">
      <section>
        <HomeCardHead
          tone="blue"
          icon={<Building2 />}
          title={t("profile.organisations")}
          action={
            askToJoin && (
              <span className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" leadingIcon={<Plus />} onClick={() => setFoundOpen(true)}>
                  {t("me.view.found_title")}
                </Button>
                <Button variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
                  {t("me.view.ask_title")}
                </Button>
              </span>
            )
          }
        />
        <div className="p-4">
          <ul className="profile__list">
            {/* Гэр эхэнд, тусдаа тэмдэгтэйгээ. Slug нь хэрэглэгчийн id-аас гардаг
                тул уншигчид юу ч хэлэхгүй — доод мөрөнд юу болохыг нь бичнэ. */}
            {home && (
              <li key={home.id}>
                <div className="profile__row">
                  <span className="profile__icon">
                    <House />
                  </span>
                  <div className="profile__grow">
                    <b>{home.name}</b>
                    <span>{t("web.label.my_home")}</span>
                  </div>
                </div>
              </li>
            )}
            {organisations.map((o) => (
              <li key={o.id}>
                <div className="profile__row">
                  <span className="profile__icon">{o.id === sandbox?.workspace_id ? <FlaskConical /> : <Building2 />}</span>
                  <div className="profile__grow">
                    <b className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate">{o.name}</span>
                      {o.id === sandbox?.workspace_id && <SandboxBadge />}
                    </b>
                    <span>{o.slug}</span>
                  </div>
                  {o.id === sandbox?.workspace_id && (
                    <Button size="sm" variant="outline" loading={sandboxBusy} onClick={() => void enterSandbox()}>
                      {t("me.action.open_sandbox")}
                    </Button>
                  )}
                </div>
              </li>
            ))}
            {organisations.length === 0 && <li className="text-sm text-muted">{t("profile.message.no_organisations")}</li>}
          </ul>
        </div>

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

        {/* Гуйсан хүсэлтүүд — товч, зөвхөн гэрийн хэрэглэгчид. Хоосон бол юу ч
            зурахгүй: хэн ч хүсээгүй энгийн байдал, алдаа биш. */}
        {askToJoin && items && items.length > 0 && (
          <div className="border-t border-line px-4 py-3 space-y-2">
            <p className="text-xs font-semibold text-muted">{t("me.view.requests_title")}</p>
            <ul className="divide-y divide-line">
              {items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                  <span className="min-w-0 truncate">
                    <b className="text-foreground">{item.code}</b>
                    {item.provider && <span className="text-muted"> · {item.provider}</span>}
                  </span>
                  <span className="shrink-0 text-xs text-muted">
                    {item.status} · {when(item.updated_at)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {foundOpen && <FoundOrganisationDialog onClose={() => setFoundOpen(false)} />}

        {dialogOpen && <AskToJoinDialog onClose={() => setDialogOpen(false)} onAsked={() => setRound((n) => n + 1)} />}
      </section>
    </Card>
  );
}

/**
 * Асуух цонх — устсан /me хуудасны AskToJoin форм, Modal дотор.
 *
 * Байгууллагыг **slug-аар** нэрлэнэ; хайлт нь slug-ийн тусламж, орлуулга биш.
 */
export function AskToJoinDialog({ onClose, onAsked }: { onClose: () => void; onAsked: () => void }) {
  const { t } = useI18n();
  const [slug, setSlug] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");
  const [joined, setJoined] = useState<{ id: string; name: string } | null>(null);
  const [lookingFor, setLookingFor] = useState("");
  const [found, setFound] = useState<{ slug: string; name: string; code: string; title: string }[] | null>(null);

  async function search(event: React.FormEvent) {
    event.preventDefault();
    setFailed("");
    try {
      setFound((await api.searchDirectory(lookingFor.trim())).providers || []);
    } catch (err: unknown) {
      setFailed(describeError(err, t));
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailed("");
    try {
      const answer = await api.askToJoin(slug.trim(), message.trim());
      setSlug("");
      setMessage("");
      if (answer.joined) {
        setJoined({ id: answer.workspace_id, name: answer.workspace_name });
      }
      onAsked();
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
            <DialogTitle>{t("me.view.ask_title")}</DialogTitle>
            <DialogDescription>{t("me.view.ask_subtitle")}</DialogDescription>
          </div>

          {joined && (
            <Alert variant="success" live>
              <span className="flex flex-wrap items-center gap-3">
                <span className="flex-1">{t("me.message.joined", { name: joined.name })}</span>
                <Button
                  size="sm"
                  onClick={() => {
                    void api.switchTenant(joined.id).then(() => window.location.assign("/"));
                  }}
                >
                  {t("me.action.open_workspace")}
                </Button>
              </span>
            </Alert>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder={t("me.field.slug_placeholder")}
              label={t("me.field.slug_placeholder")}
              hideLabel
              className="sm:w-64"
            />
            <Input
              value={message}
              maxLength={500}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t("me.field.message_placeholder")}
              label={t("me.field.message_placeholder")}
              hideLabel
              className="flex-1"
            />
          </div>
          {failed && (
            <Alert variant="danger" live>
              {failed}
            </Alert>
          )}

          <div className="border-t border-line pt-3">
            <p className="text-xs text-muted mb-2">{t("me.view.lookup_hint")}</p>
            <div className="flex gap-2">
              <Input
                type="search"
                value={lookingFor}
                onChange={(e) => setLookingFor(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void search(e)}
                placeholder={t("me.field.lookup_placeholder")}
                label={t("me.field.lookup_placeholder")}
                hideLabel
                className="flex-1"
              />
              <Button variant="outline" leadingIcon={<Search />} onClick={(e) => void search(e)}>
                {t("me.action.lookup")}
              </Button>
            </div>
            {found?.length === 0 && <p className="mt-2 text-xs text-muted">{t("me.message.no_providers")}</p>}
            {found && found.length > 0 && (
              <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
                {found.map((one) => (
                  <li key={one.slug + one.code} className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="min-w-0">
                      <strong className="block text-sm truncate">{one.name}</strong>
                      <small className="text-xs text-muted">{one.title || one.code}</small>
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                      onClick={() => {
                        setSlug(one.slug);
                        setFound(null);
                      }}
                    >
                      {t("me.action.choose")}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={onClose}>
              {t("base.action.close")}
            </Button>
            <Button type="submit" loading={busy} disabled={slug.trim() === ""} leadingIcon={<Send />}>
              {t("me.action.ask")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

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
function representationNote(rep: Representation, t: (key: DictionaryKey) => string) {
  if (rep.registered) return rep.workspace_id ? "" : t("me.message.already_registered");
  return rep.can_found ? "" : t("me.message.not_admin_right");
}

/**
 * Байгууллага бүртгүүлэх — eID-д төлөөлөгч гэж бүртгэгдсэн байгууллагаа нээж,
 * анхны админ нь болно. Нотолгоог сервер eID-ээс дахин асууна; энд зөвхөн
 * аль байгууллагыг сонгосныг илгээнэ.
 */
export function FoundOrganisationDialog({ onClose, register = "" }: { onClose: () => void; register?: string }) {
  const { t } = useI18n();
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
                    void api.switchTenant(founded.id).then(() => window.location.assign("/"));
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
                      <label className="flex items-center gap-3 px-3 py-2 cursor-pointer has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
                        <input
                          type="radio"
                          name="register"
                          value={rep.register}
                          checked={chosen === rep.register}
                          disabled={!rep.can_found}
                          onChange={() => {
                            setChosen(rep.register);
                            setSlug(slugOf(rep.register));
                          }}
                        />
                        <span className="min-w-0">
                          <strong className="block text-sm truncate">{rep.name}</strong>
                          <small className="text-xs text-muted">
                            {rep.register}
                            {rep.role && ` · ${rep.role}`}
                            {representationNote(rep, t) && ` · ${representationNote(rep, t)}`}
                          </small>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              {chosen && (
                <Input
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  pattern="[a-z0-9][a-z0-9\-]{1,62}[a-z0-9]"
                  label={t("me.field.found_slug")}
                  helperText={t("me.field.found_slug_hint")}
                />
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

/**
 * Нүүрний тойм дээрх «eID-тэй холбоотой байгууллага» карт — eID-д таныг
 * төлөөлөгч гэж бүртгэсэн байгууллагууд, бүртгүүлэх товчтой. eID холбоогүй,
 * төлөөлөлгүй эсвэл eID хариулаагүй бол юу ч зурахгүй.
 */
export function RepresentationsCard() {
  const { t } = useI18n();
  const [reps, setReps] = useState<Representation[]>([]);
  const [founding, setFounding] = useState<string | null>(null);
  // Closing the dialog re-reads the list: a registered organisation turns
  // from «Бүртгүүлэх» into «Нээх».
  const [round, setRound] = useState(0);

  useEffect(() => {
    let alive = true;
    api
      .getMyRepresentations()
      .then((answer) => alive && setReps(answer.representations || []))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [round]);

  if (reps.length === 0) return null;
  return (
    <Card padding="none" className="overflow-hidden rounded-3xl border-line shadow-none">
      <HomeCardHead tone="amber" icon={<Landmark />} title={t("me.view.representations_title")} />
      <ul className="divide-y divide-line">
        {reps.map((rep) => (
          <li key={rep.register} className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="min-w-0">
              <strong className="block truncate text-sm text-foreground">{rep.name}</strong>
              <small className="text-xs text-muted">
                {rep.register}
                {rep.role && ` · ${rep.role}`}
                {representationNote(rep, t) && ` · ${representationNote(rep, t)}`}
              </small>
            </span>
            {rep.workspace_id && (
              <Button
                size="sm"
                variant="outline"
                className="shrink-0"
                onClick={() => {
                  void api.switchTenant(rep.workspace_id!).then(() => window.location.assign("/"));
                }}
              >
                {t("me.action.open_organisation")}
              </Button>
            )}
            {rep.can_found && (
              <Button size="sm" className="shrink-0" leadingIcon={<Building2 />} onClick={() => setFounding(rep.register)}>
                {t("me.action.found")}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {founding && (
        <FoundOrganisationDialog
          register={founding}
          onClose={() => {
            setFounding(null);
            setRound((n) => n + 1);
          }}
        />
      )}
    </Card>
  );
}
