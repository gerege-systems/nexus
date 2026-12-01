"use client";

/**
 * OAuth scopes — the vocabulary, and who asks for what.
 *
 * The descriptions here are the exact strings the consent screen renders, read
 * from the same API the picker uses, so what a developer selects and what a
 * user is asked to approve cannot drift apart.
 */

import { ListChecks } from "lucide-react";
import { useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { Spinner } from "@/components/ui/spinner";
import { api, type OAuth2Client, type OAuth2Scope } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { DevPage, DevSide, Label, Notice, SideCode, SideHint, SideInfo, SideTitle, Table } from "@/features/dev/dev-kit";

export default function OAuthScopesPage() {
  const { t, locale } = useI18n();
  const say = (mn: string, en: string) => (locale === "mn" ? mn : en);
  const path = usePathname();
  const [error, setError] = useState("");
  const [picked, setPicked] = useState("");
  const { data, loading } = useResource<{ scopes: OAuth2Scope[]; clients: OAuth2Client[] }>(
    async () => {
      const [vocabulary, apps] = await Promise.all([api.getSSOClientScopes(), api.getSSOClients()]);
      return { scopes: vocabulary.scopes || [], clients: apps || [] };
    },
    {
      initial: { scopes: [], clients: [] },
      onError: (err) => setError(describeError(err, t, t("base.message.error"))),
    },
  );
  const { scopes, clients } = data;

  const usage = useMemo(() => {
    const map = new Map<string, OAuth2Client[]>();
    for (const client of clients) {
      for (const scope of client.scopes) {
        map.set(scope, [...(map.get(scope) || []), client]);
      }
    }
    return map;
  }, [clients]);

  const describe = (s: OAuth2Scope) => (locale === "mn" ? s.description_mn : s.description);
  const kind = (s: OAuth2Scope) => (s.sensitive ? t("oauth.consent.sensitive") : say("Ердийн", "Standard"));
  const sel = scopes.find((s) => s.name === picked);
  const selUsers = sel ? usage.get(sel.name) || [] : [];

  return (
    <DevPage
      path={path}
      title={say("Хамрах хүрээ", "Scopes")}
      sub={say(
        "OAuth scope — апп хэрэглэгчээс юу гуйж болох, тэдгээрийг хэн ашиглаж байгаа.",
        "OAuth scopes — what an app may ask a user for, and which of yours ask for it.",
      )}
    >
      {error && <Notice tone="danger">{error}</Notice>}
      <Notice>{t("sso_clients.scopes.sensitive_note")}</Notice>

      {loading ? (
        <p className="flex items-center justify-center gap-2 p-12 text-subtle" role="status">
          <Spinner size="md" decorative />
          {t("sso_clients.message.loading")}
        </p>
      ) : (
        <>
          <Label>
            {say("Scope-ууд", "Scopes")} · {scopes.length}
          </Label>
          <Table
            cols={["Scope", say("Тайлбар", "Description"), t("sso_clients.scopes.used_by"), say("Төрөл", "Kind")]}
            rows={scopes.map((s) => {
              const n = (usage.get(s.name) || []).length;
              return {
                id: s.name,
                title: <span className="font-mono text-[13px]">{s.name}</span>,
                mark: <ListChecks className="size-4" aria-hidden />,
                tone: s.sensitive ? "amber" : "gray",
                c2: describe(s),
                c3: n ? say(`${n} апп`, `${n} app${n === 1 ? "" : "s"}`) : t("sso_clients.scopes.unused"),
                pill: { tone: s.sensitive ? "amber" : "gray", label: kind(s) },
              };
            })}
            picked={picked}
            onPick={setPicked}
            empty={say("Одоогоор бүртгэгдсэн зүйл алга.", "Nothing registered yet.")}
          />
        </>
      )}

      <DevSide>
        {sel ? (
          <>
            <SideTitle title={<span className="font-mono">{sel.name}</span>} sub={describe(sel)} />
            <SideInfo
              rows={[
                [say("Төрөл", "Kind"), kind(sel)],
                [
                  t("sso_clients.scopes.used_by"),
                  selUsers.length ? selUsers.map((c) => c.client_name).join(", ") : t("sso_clients.scopes.unused"),
                ],
              ]}
            />
            <SideCode title={t("sso_clients.scopes.consent_preview")}>
              {say(
                `«${selUsers[0]?.client_name ?? "Таны апп"}» таны дараах мэдээллийг авахыг хүсэж байна:\n\n  ✓ ${describe(sel)}${sel.sensitive ? "   (эмзэг)" : ""}\n\n[ Татгалзах ]   [ Зөвшөөрөх ]`,
                `“${selUsers[0]?.client_name ?? "Your app"}” would like to access:\n\n  ✓ ${describe(sel)}${sel.sensitive ? "   (sensitive)" : ""}\n\n[ Deny ]   [ Allow ]`,
              )}
            </SideCode>
          </>
        ) : (
          <SideHint>
            {say(
              "Scope сонгоход хэн ашиглаж буй, хэрэглэгч зөвшөөрлийн дэлгэц дээр юу харахыг энд үзнэ.",
              "Pick a scope to see who asks for it and what a user reads on the consent screen.",
            )}
          </SideHint>
        )}
      </DevSide>
    </DevPage>
  );
}
