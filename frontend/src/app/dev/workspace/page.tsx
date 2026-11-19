"use client";

import { useEffect, useState } from "react";
import { Building2, FlaskConical } from "lucide-react";

import { api } from "@/shell/api";
import type { MySandbox } from "@/shared/api/client";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { AddRow, DevPage, DevSide, Label, Notice, SideAction, SideHint, SideInfo, SideTitle, Table } from "@/features/dev/dev-kit";

type Tenants = Awaited<ReturnType<typeof api.getTenants>>;

/**
 * Which organisation the developer site works in. Clients and keys
 * belong to an organisation, and this site acts in the session's current one —
 * so this is where a developer moves between theirs, or opens the sandbox
 * (backend/internal/workspace/person/sandbox.go) when they have no legal entity yet.
 */
export default function DeveloperWorkspacePage() {
  const { t } = useI18n();
  const [tenants, setTenants] = useState<Tenants | null>(null);
  const [sandbox, setSandbox] = useState<MySandbox | null | undefined>(undefined);
  const [picked, setPicked] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getTenants()
      .then(setTenants)
      .catch((e: Error) => setError(describeError(e, t)));
    // null (204) until one is opened.
    api.mySandbox().then(setSandbox, () => setSandbox(null));
  }, [t]);

  // A new organisation means new screens: reload so every one reads it.
  async function switchTo(id: string) {
    setBusy(id);
    setError("");
    try {
      await api.switchTenant(id);
      // A full load, not a push: the session changed under every screen.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/dev");
    } catch (e) {
      setError(describeError(e, t));
      setBusy("");
    }
  }

  async function openSandbox() {
    setBusy("sandbox");
    setError("");
    try {
      const opened = sandbox ?? (await api.openSandbox());
      await switchTo(opened.workspace_id);
    } catch (e) {
      setError(describeError(e, t));
      setBusy("");
    }
  }

  const list = tenants?.tenants ?? [];
  const chosen = list.find((x) => x.id === picked);
  const kind = (sb?: boolean) => (sb ? t("developer.workspace.sandbox") : t("developer.workspace.kind_org"));

  return (
    <DevPage path="/dev/workspace" title={t("developer.workspace.title")} sub={t("developer.workspace.lead")}>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Label>
        {t("developer.workspace.organisations")}
        {tenants ? ` · ${list.length}` : ""}
      </Label>
      <Table
        cols={[t("developer.ca.col_org"), undefined, t("developer.workspace.col_kind"), ""]}
        rows={list.map((x) => {
          const current = x.id === tenants?.current;
          return {
            id: x.id,
            title: x.name,
            sub: x.slug,
            mark: x.sandbox ? <FlaskConical className="size-4" aria-hidden /> : <Building2 className="size-4" aria-hidden />,
            tone: x.sandbox ? "amber" : "green",
            c3: kind(x.sandbox),
            pill: current
              ? { tone: "green", label: t("developer.workspace.current") }
              : { tone: "gray", label: t("developer.workspace.switch") },
          };
        })}
        picked={picked}
        onPick={setPicked}
        empty={tenants ? undefined : t("base.message.loading")}
      />
      {sandbox === null ? (
        <AddRow
          label={busy === "sandbox" ? t("base.message.loading") : t("me.action.found_sandbox")}
          sub={t("me.view.sandbox_subtitle")}
          onClick={() => !busy && void openSandbox()}
        />
      ) : null}
      <DevSide>
        {chosen ? (
          <>
            <SideTitle title={chosen.name} sub={kind(chosen.sandbox)} />
            <SideInfo rows={[[t("developer.workspace.slug"), chosen.slug]]} />
            {chosen.id === tenants?.current ? null : (
              <SideAction tone="primary" disabled={!!busy} onClick={() => void switchTo(chosen.id)}>
                {busy === chosen.id ? t("base.message.loading") : t("developer.workspace.switch")}
              </SideAction>
            )}
          </>
        ) : (
          <SideHint>{t("developer.workspace.hint")}</SideHint>
        )}
      </DevSide>
    </DevPage>
  );
}
