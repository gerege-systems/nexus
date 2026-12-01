"use client";

/**
 * Redirect policies — every registered callback, and the rules behind them.
 *
 * The authorization endpoint matches a redirect_uri exactly against this list,
 * so the list is the security boundary. Seeing it in one place is how you
 * notice the loopback URI somebody left on a production integration.
 */

import { Link2 } from "lucide-react";
import { useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { Spinner } from "@/components/ui/spinner";
import { api, type OAuth2Client } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/permissions";
import { SideConfirm } from "../shared";
import {
  Bullets,
  DevPage,
  DevSide,
  Label,
  Notice,
  SideAction,
  SideHint,
  SideInfo,
  SideTitle,
  Table,
  type Tone,
} from "@/features/dev/dev-kit";

type Kind = "https" | "loopback" | "custom";
type Entry = { id: string; client: OAuth2Client; uri: string; kind: Kind };

function classify(uri: string): Kind {
  try {
    const parsed = new URL(uri);
    if (parsed.protocol === "https:") return "https";
    if (parsed.protocol === "http:") return "loopback";
    return "custom";
  } catch {
    return "custom";
  }
}

export default function RedirectPoliciesPage() {
  const { t, locale } = useI18n();
  const say = (mn: string, en: string) => (locale === "mn" ? mn : en);
  const path = usePathname();
  const { allowed: canManage } = useAccess("sso_clients.manage");
  const [error, setError] = useState("");
  const [picked, setPicked] = useState("");
  const [confirming, setConfirming] = useState(false);
  const {
    data: clients,
    loading,
    reload,
  } = useResource<OAuth2Client[]>(async () => (await api.getSSOClients()) || [], {
    initial: [],
    onError: (err) => setError(describeError(err, t, t("base.message.error"))),
  });

  const entries = useMemo<Entry[]>(
    () =>
      clients.flatMap((client) =>
        client.redirect_uris.map((uri) => ({ id: `${client.client_id}:${uri}`, client, uri, kind: classify(uri) })),
      ),
    [clients],
  );
  // A client registered only for client_credentials never receives a redirect,
  // so its absence from the table is correct rather than a gap.
  const machineOnly = clients.filter((c) => c.redirect_uris.length === 0);

  const kinds: Record<Kind, { tone: Tone; label: string; long?: string }> = {
    https: { tone: "green", label: say("Хүчинтэй", "Valid") },
    loopback: { tone: "amber", label: "Loopback", long: t("sso_clients.redirects.loopback") },
    custom: { tone: "blue", label: say("Өөрийн scheme", "Custom scheme") },
  };
  const clientType = (c: OAuth2Client) => (c.client_type === "public" ? say("Нээлттэй", "Public") : say("Нууцлагдсан", "Confidential"));
  const rules = [
    t("sso_clients.redirects.rule_exact"),
    t("sso_clients.redirects.rule_https"),
    t("sso_clients.redirects.rule_fragment"),
    t("sso_clients.redirects.rule_custom"),
  ];
  const sel = entries.find((e) => e.id === picked);

  async function remove({ client, uri }: Entry) {
    setConfirming(false);
    setError("");
    try {
      // The server reads only the draft's fields, so the client as listed is the draft.
      await api.updateSSOClient(client.client_id, { ...client, redirect_uris: client.redirect_uris.filter((u) => u !== uri) });
      setPicked("");
      await reload();
    } catch (err) {
      setError(describeError(err, t, t("base.message.error")));
    }
  }

  return (
    <DevPage
      path={path}
      title={say("Буцах хаягууд", "Redirect URIs")}
      sub={say(
        "Redirect бодлого — бүртгэлтэй бүх redirect URI ба тэдгээрийн дагах ёстой дүрэм. Нэвтэрсний дараа хэрэглэгч зөвхөн бүртгэсэн хаяг руу буцна.",
        "Redirect policy — every registered redirect URI and the rules it has to satisfy. After signing in, a user returns only to a registered address.",
      )}
    >
      {error && <Notice tone="danger">{error}</Notice>}

      <Label note={say(`${rules.length} дүрэм`, `${rules.length} rules`)}>{t("sso_clients.redirects.rules_title")}</Label>
      <Bullets items={rules} />

      {loading ? (
        <p className="flex items-center justify-center gap-2 p-12 text-subtle" role="status">
          <Spinner size="md" decorative />
          {t("sso_clients.message.loading")}
        </p>
      ) : (
        <>
          <Label>
            {say("Бүртгэлтэй redirect URI", "Registered redirect URIs")} · {entries.length}
          </Label>
          <Table
            cols={[say("Хаяг", "Address"), say("Апп", "App"), say("Клиент", "Client"), say("Дүрэм", "Rule")]}
            rows={entries.map((e) => ({
              id: e.id,
              title: <span className="font-mono text-[13px]">{e.uri}</span>,
              mark: <Link2 className="size-4" aria-hidden />,
              tone: kinds[e.kind].tone,
              c2: e.client.client_name,
              c3: clientType(e.client),
              pill: { tone: kinds[e.kind].tone, label: kinds[e.kind].label },
            }))}
            picked={picked}
            onPick={(id) => {
              setPicked(id);
              setConfirming(false);
            }}
            empty={t("sso_clients.redirects.none")}
          />
        </>
      )}

      <Label>{say("Тэмдэглэл", "Note")}</Label>
      <Bullets
        items={[
          say(
            "Зөвхөн машины урсгалтай клиентэд (client_credentials) redirect шаардлагагүй.",
            "A machine-only client (client_credentials) needs no redirect.",
          ) + (machineOnly.length ? ` ${machineOnly.map((c) => c.client_name).join(", ")}` : ""),
        ]}
      />

      <DevSide>
        {sel ? (
          <>
            <SideTitle title={<span className="font-mono text-base">{sel.uri}</span>} sub={sel.client.client_name} />
            <SideInfo
              rows={[
                [say("Дүрэм", "Rule"), kinds[sel.kind].long ?? kinds[sel.kind].label],
                [say("Клиент", "Client"), clientType(sel.client)],
                [say("Тааруулалт", "Matching"), say("Яг тэнцүү", "Exact")],
              ]}
            />
            <SideAction tone="primary" href={path.replace(/\/redirects$/, "")}>
              {say("Аппыг нээх", "Open the app")}
            </SideAction>
            <SideAction onClick={() => void navigator.clipboard?.writeText(sel.uri)}>{t("base.action.copy")}</SideAction>
            {canManage &&
              (confirming ? (
                <SideConfirm
                  text={say("Энэ хаягаар буцаж байсан нэвтрэлт ажиллахаа болино.", "Sign-ins returning to this address will stop working.")}
                  label={say("Хаягийг хасах", "Remove the address")}
                  onConfirm={() => void remove(sel)}
                  onCancel={() => setConfirming(false)}
                />
              ) : (
                <SideAction tone="danger" onClick={() => setConfirming(true)}>
                  {say("Хаягийг хасах", "Remove the address")}
                </SideAction>
              ))}
          </>
        ) : (
          <SideHint>
            {say(
              "Хаяг сонгоход аль аппынх, ямар дүрэмд хамаарахыг энд харна.",
              "Pick an address to see which app it belongs to and which rule it falls under.",
            )}
          </SideHint>
        )}
      </DevSide>
    </DevPage>
  );
}
