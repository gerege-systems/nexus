"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useState } from "react";
import { IdCard } from "lucide-react";
import { Button, Card } from "@gerege-systems/ui";
import EIDLogin from "@/features/auth/eid-login";
import { MyApps } from "@/features/profile/my-apps";
import { OrganisationsSection } from "@/features/profile/organisations-section";
import { ProfileDetails } from "@/features/profile-detail/profile-detail";
import { SecurityCard } from "@/features/profile/security-card";
import { useSay } from "@/shared/landing-kit";
import { HomeCardHead } from "./cards";
import type { PersonHomeData } from "./use-person-home";

/**
 * «Миний мэдээлэл» (Google's «Personal info»): every detail of the person, edited in place, their e-ID, the
 * organisations they belong to, and how they sign in (features/profile/security-card).
 */
export function ProfileScreen({ home }: { home: PersonHomeData }) {
  const say = useSay();
  const profile = home.profile!;
  const [linking, setLinking] = useState(false);
  const linked = profile.identities.some((identity) => identity.kind === "eid");
  return (
    <div className="w-full space-y-5">
      <header className="space-y-1.5">
        <h1 className="text-[28px] leading-[1.1] tracking-[-0.03em] text-foreground">{say("Миний мэдээлэл", "Personal info")}</h1>
        <p className="text-sm text-subtle">
          {say("Таны мэдээлэл, харьяалагдах байгууллага, нэвтрэх арга.", "Your details, your organisations and how you sign in.")}
        </p>
      </header>
      {/* Every detail, how complete, edited in place (features/profile-detail): one screen, not a profile and a details page. */}
      <ProfileDetails />
      {/* One column, full width: the e-ID's own record left for the e-ID platform, the organisations in two. */}
      <div className="flex flex-col gap-4">
        <div className="space-y-4">
          {/* The e-ID record itself (certificates, devices, sign-ins) is the e-ID platform's to show; here only the way to link. */}
          {linked ? null : (
            <Card asChild padding="none" className="overflow-hidden rounded-3xl border-line shadow-none">
              <section>
                <HomeCardHead
                  tone="amber"
                  icon={<IdCard />}
                  title={say("Миний e-ID", "My e-ID")}
                  action={
                    <span className="tone-amber rounded-full bg-[var(--tone-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--tone-ink)]">
                      {say("Холбоогүй", "Not linked")}
                    </span>
                  }
                />
                {linking ? (
                  <div className="p-4">
                    <EIDLogin
                      link
                      variant="signin"
                      onLinked={() => {
                        setLinking(false);
                        void home.load();
                      }}
                    />
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3 px-5 py-4">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <b className="text-sm text-foreground">
                        {say("e-ID-ээ холбож бүртгэлээ баталгаажуул", "Link your e-ID to verify your account")}
                      </b>
                      <span className="text-xs text-subtle">
                        {say(
                          "Холбосны дараа гэрчилгээ, төлөөлөл энд харагдана",
                          "Once linked, your certificate and representations show here",
                        )}
                      </span>
                    </span>
                    <Button onClick={() => setLinking(true)}>{say("e-ID-ээ холбох", "Link e-ID")}</Button>
                  </div>
                )}
              </section>
            </Card>
          )}
        </div>
        <OrganisationsSection organisations={profile.organisations} askToJoin />
        <SecurityCard username={profile.username ?? ""} hasPassword={!!profile.has_password} onChange={() => void home.load()} />
        <MyApps />
      </div>
    </div>
  );
}
