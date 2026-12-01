"use client";

/**
 * The right panel of a person's screen that picks nothing (./side-menu WithMenu): the account at a glance —
 * who, whether e-ID vouches for them, how much of «Миний мэдээлэл» is filled, how they sign in — each a link
 * to where it is changed. A screen that picks something draws its own panel over it (shared/board-side).
 */

import { useSignInMethods } from "@/shared/hooks/sign-in-methods";
import Link from "next/link";
import { ChevronRight, IdCard, KeyRound, Building2, UserRound } from "lucide-react";

import { detailsApi } from "@/features/profile-detail/api";
import { useResource } from "@/shared/hooks/use-resource";
import { useSay } from "@/shared/landing-kit";
import { api } from "@/shell/api";
import type { Profile } from "@/portals/me/profile/types";
import { initials } from "./frame";
import { menuTitle } from "./side-menu";

export function SideDefault() {
  const say = useSay();
  const methods = useSignInMethods();
  const profile = useResource(() => (api.profile() as Promise<Profile>).catch(() => null), { initial: null as Profile | null });
  // As «Миний мэдээлэл» counts it (features/profile-detail): the person's details, the Gerege ID aside.
  const details = useResource(
    () =>
      Promise.all([detailsApi.catalog(), detailsApi.mine()])
        .then(([c, mine]) => {
          const fields = c.fields.filter((f) => f.party === "person" && f.code !== "person.ge_id");
          const filled = fields.filter((f) => mine.some((v) => v.code === f.code && v.value)).length;
          return { filled, total: fields.length };
        })
        .catch(() => null),
    { initial: null as { filled: number; total: number } | null },
  );
  const p = profile.data;
  const eid = !!p?.identities.some((i) => i.kind === "eid");
  const percent = details.data?.total ? Math.round((details.data.filled * 100) / details.data.total) : 0;

  const rows = [
    {
      href: "/account/profile",
      icon: <UserRound />,
      label: say("Миний мэдээлэл", "Personal info"),
      value: details.data ? `${details.data.filled} / ${details.data.total}` : "…",
      bar: percent,
    },
    {
      href: "/account/eid",
      icon: <IdCard />,
      label: "e-ID",
      value: eid ? say("Холбогдсон", "Linked") : say("Холбоогүй", "Not linked"),
      warn: !eid,
    },
    // A password only where it is a way in (useSignInMethods: off in the core, a distribution's to switch on).
    ...(methods?.password
      ? [
          {
            href: "/account/settings/security",
            icon: <KeyRound />,
            label: say("Нууц үг", "Password"),
            value: p?.has_password ? say("Тохируулсан", "Set") : say("Байхгүй", "None"),
            warn: !!p && !p.has_password,
          },
        ]
      : []),
    {
      href: "/account/settings/organisations",
      icon: <Building2 />,
      label: say("Байгууллага", "Organisations"),
      value: p ? String(p.organisations.length) : "…",
    },
  ];

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-0.5 border-b border-line px-6 pt-3 pb-4">
        <b className={menuTitle}>{say("Миний бүртгэл", "My account")}</b>
        <small className="text-[length:var(--fs-desc)] text-subtle">{say("Тойм", "At a glance")}</small>
      </div>
      <div className="flex items-center gap-3 px-5 py-5">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent-soft text-base font-bold text-accent-subtle-foreground">
          {initials(p?.name)}
        </span>
        <span className="flex min-w-0 flex-col">
          <b className="truncate text-base text-foreground">{p?.name ?? "…"}</b>
          <small className="truncate text-xs text-subtle">{p?.email}</small>
        </span>
      </div>
      <ul className="m-0 flex list-none flex-col border-t border-line p-0">
        {rows.map((r) => (
          <li key={r.href} className="border-b border-line">
            <Link href={r.href} className="flex flex-col gap-2 px-5 py-3 hover:bg-background-subtle">
              <span className="flex items-center gap-3 text-sm">
                <span className="text-subtle [&>svg]:size-4">{r.icon}</span>
                <span className="flex-1 text-foreground">{r.label}</span>
                <b className={r.warn ? "text-warning" : "text-foreground"}>{r.value}</b>
                <ChevronRight aria-hidden className="size-4 text-subtle" />
              </span>
              {r.bar !== undefined ? (
                <span className="h-1.5 overflow-hidden rounded-full bg-background-muted">
                  <span className="block h-full rounded-full bg-accent" style={{ width: `${r.bar}%` }} />
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
      <p className="m-0 px-5 py-4 text-xs leading-relaxed text-subtle">
        {say("Жагсаалтаас зүйл сонгоход дэлгэрэнгүй нь энд гарна.", "Pick something in a list and its details show here.")}
      </p>
    </div>
  );
}
