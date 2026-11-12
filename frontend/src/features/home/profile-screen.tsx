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
import { SecurityCard } from "@/features/profile/security-card";
import { useSay } from "@/shared/landing-kit";
import { ProfileOverview } from "@/shared/profile-overview";
import { HomeCardHead } from "./cards";
import type { PersonHomeData } from "./use-person-home";

/**
 * «Профайл ба e-ID»: who the person is (their details), their e-ID, and the organisations they belong
 * to, and how they sign in (features/profile/security-card).
 */
export function ProfileScreen({ home }: { home: PersonHomeData }) {
  const say = useSay();
  const profile = home.profile!;
  const [linking, setLinking] = useState(false);
  const linked = profile.identities.some((identity) => identity.kind === "eid");
  return (
    <div className="w-full space-y-5">
      <header className="space-y-1.5">
        <h1 className="text-[28px] leading-[1.1] tracking-[-0.03em] text-foreground">{say("Профайл", "Profile")}</h1>
        <p className="text-sm text-subtle">
          {say(
            "Таны хувийн мэдээлэл, таних тэмдэг, харьяалагдах байгууллагууд.",
            "Your details, your identity and the organisations you belong to.",
          )}
        </p>
      </header>
      {/* Who, how complete, what matters most — from the profile details every form draws on. */}
      <ProfileOverview
        party="person"
        name={profile.name}
        // Everything e-ID says, in its order (registry.profile_of), then how to reach them, where and with whom.
        highlights={[
          "person.surname",
          "person.given_name",
          "person.family_name",
          "person.name_latin",
          "person.reg_number",
          "person.birth_date",
          "person.gender",
          "person.nationality",
          "person.civil_id",
          "person.ge_id",
          "person.eid_certificate",
          "person.phone",
          "person.email",
          "person.address.line",
          "person.employer",
        ]}
        owns
      />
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
        <OrganisationsSection home={profile.home} organisations={profile.organisations} askToJoin />
        <SecurityCard username={profile.username ?? ""} hasPassword={!!profile.has_password} onChange={() => void home.load()} />
        <MyApps />
      </div>
    </div>
  );
}
