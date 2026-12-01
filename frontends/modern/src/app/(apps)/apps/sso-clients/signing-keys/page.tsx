"use client";

/**
 * Signing keys — what the JWKS publishes.
 *
 * An integrator verifying an id_token reads the header's kid and looks it up in
 * the JWKS. This screen is the other side of that lookup: which kid is signing
 * right now, which are kept around only so older tokens still verify. Public
 * metadata only — the API that feeds this never selects the private half.
 */

import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { Spinner } from "@/components/ui/spinner";
import { api, type SigningKey } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { formatDay, formatMoment } from "@/shared/datetime";
import { Bullets, DevPage, DevSide, KV, Label, Notice, SideAction, SideHint, SideInfo, SideTitle, Table } from "@/features/dev/dev-kit";
import { CopyButton, useCopy } from "../shared";

export default function SigningKeysPage() {
  const { t, locale } = useI18n();
  const say = (mn: string, en: string) => (locale === "mn" ? mn : en);
  const path = usePathname();
  const { copied, copy } = useCopy();
  const [error, setError] = useState("");
  const [picked, setPicked] = useState("");
  const { data, loading } = useResource<{ keys: SigningKey[]; jwksURI: string }>(
    async () => {
      const res = await api.getSSOSigningKeys();
      return { keys: res.keys || [], jwksURI: res.jwks_uri || "" };
    },
    {
      initial: { keys: [], jwksURI: "" },
      onError: (err) => setError(describeError(err, t, t("base.message.error"))),
    },
  );
  const { keys, jwksURI } = data;
  const active = keys.find((k) => k.active);
  const sel = keys.find((k) => k.kid === picked);
  const state = (k: SigningKey) => (k.active ? say("Идэвхтэй", "Active") : say("Тэтгэвэрт", "Retired"));

  return (
    <DevPage
      path={path}
      title={t("sso_clients.signing.title")}
      sub={`${t("sso_clients.signing.subtitle")}. ${t("sso_clients.signing.explainer")}`}
    >
      {error && <Notice tone="danger">{error}</Notice>}

      {jwksURI && (
        <>
          <Label>JWKS</Label>
          <KV
            rows={[
              [
                say("JWKS хаяг", "JWKS URL"),
                <span key="jwks" className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 break-all">{jwksURI}</span>
                  <CopyButton value={jwksURI} id="jwks" copied={copied} onCopy={copy} />
                </span>,
                { mono: true },
              ],
              ...(active ? [[say("Алгоритм", "Algorithm"), active.algorithm, { mono: true }] as [string, string, { mono: boolean }]] : []),
            ]}
          />
        </>
      )}

      {loading ? (
        <p className="flex items-center justify-center gap-2 p-12 text-subtle" role="status">
          <Spinner size="md" decorative />
          {t("sso_clients.message.loading")}
        </p>
      ) : (
        <>
          <Label>
            {say("Түлхүүрүүд", "Keys")} · {keys.length}
          </Label>
          <Table
            cols={["kid", say("Алгоритм", "Algorithm"), t("sso_clients.field.created"), say("Төлөв", "Status")]}
            rows={keys.map((k) => ({
              id: k.kid,
              title: <span className="font-mono text-[13px]">{k.kid}</span>,
              mark: <ShieldCheck className="size-4" aria-hidden />,
              tone: k.active ? "green" : "gray",
              c2: <span className="font-mono">{k.algorithm}</span>,
              c3: formatDay(k.created_at),
              pill: { tone: k.active ? "green" : "gray", label: state(k) },
            }))}
            picked={picked}
            onPick={setPicked}
            empty={t("sso_clients.signing.none")}
          />
        </>
      )}

      <Label>{say("Тэмдэглэл", "Notes")}</Label>
      <Bullets
        items={[
          t("sso_clients.signing.retired_note"),
          say("JWKS-ийг кэшлээд, танихгүй kid ирвэл дахин татна.", "Cache the JWKS, and fetch it again when an unknown kid arrives."),
        ]}
      />

      <DevSide>
        {sel ? (
          <>
            <SideTitle
              title={<span className="font-mono">{sel.kid}</span>}
              sub={t(sel.active ? "sso_clients.signing.active" : "sso_clients.signing.retired")}
            />
            <SideInfo
              rows={[
                [say("Алгоритм", "Algorithm"), sel.algorithm],
                [t("sso_clients.field.created"), formatMoment(sel.created_at)],
                ...(sel.retired_at ? [[say("Тэтгэвэрт гарсан", "Retired"), formatMoment(sel.retired_at)] as [string, string]] : []),
                ["use", "sig"],
              ]}
            />
            <SideAction onClick={() => void navigator.clipboard?.writeText(sel.kid)}>{say("kid хуулах", "Copy kid")}</SideAction>
          </>
        ) : (
          <SideHint>
            {say("Түлхүүр сонгоход төлөв, хэзээ үүссэн нь энд гарна.", "Pick a key to see its state and when it was made.")}
          </SideHint>
        )}
      </DevSide>
    </DevPage>
  );
}
