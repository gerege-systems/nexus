"use client";

import { createContext, useContext } from "react";
import { Card } from "@gerege-systems/ui";

import { HomeCardHead } from "@/features/home/cards";
import type { Tone } from "@/shared/tones";

/**
 * Which frame the person's settings sections draw: the home's cards (the Classic screens) or the
 * board's (features/board, which provides "board"). The section inside — its form, its checks —
 * is the same either way.
 */
export const ProfileCardLook = createContext<"home" | "board">("home");

export function ProfileCard({
  tone,
  icon,
  title,
  sub,
  children,
}: {
  tone: Tone;
  icon: React.ReactNode;
  title: string;
  sub?: string;
  children: React.ReactNode;
}) {
  if (useContext(ProfileCardLook) === "board")
    return (
      <section className="flex min-w-0 flex-col overflow-hidden rounded-[18px] border border-line bg-surface">
        <div className="border-b border-line px-[22px] pt-5 pb-3.5">
          <h2 className="m-0 text-[17px] font-extrabold">{title}</h2>
          {sub ? <p className="m-0 mt-1 text-[12.5px] text-subtle">{sub}</p> : null}
        </div>
        <div className="px-1.5">{children}</div>
      </section>
    );
  return (
    <Card asChild padding="none" className="overflow-hidden rounded-3xl border-line shadow-none">
      <section>
        <HomeCardHead tone={tone} icon={icon} title={title} sub={sub} />
        {children}
      </section>
    </Card>
  );
}
