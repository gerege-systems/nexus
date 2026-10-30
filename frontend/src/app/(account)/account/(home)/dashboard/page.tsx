"use client";

/**
 * «Хянах самбар» — хүний нэвтэрсний дараах гэр.
 *
 * Санхүүгийн тоймын бүтэцтэй (src/features/home/person-home.tsx): гарчиг ба
 * хугацаа, pill таб ба «шууд шинэчлэгдэнэ», гурван үйлдэлтэй том карт,
 * гурван статистик, брэндийн өнгөн дээрх дэлгэсэн карт; доор нь «Миний
 * аппууд», mini апп, eID ба аюулгүй байдал, сүүлийн үйлдэл, мэдэгдэл.
 *
 * Дээд хэсгийг юу дүүргэхийг GET /person/apps шийднэ — эхлээд түүнийг
 * асууна. Хүн `bank`-ийг (Gerege Wallet) барьж байвал хэтэвчийн өөрийн
 * мөнгөний картууд (src/features/home/wallet-home.tsx, хэрэгтэй үед л
 * татагдана); үгүй бол бүртгэлийн картууд, /bank руу ганц ч хүсэлтгүй.
 * Хуучин самбарын бүх зүйл үлдсэн: статистик, таних тэмдэг, байгууллага
 * «Бүртгэл» табад, audit хүснэгт «Үйл явдал» табад, нууц үг ба eID-ийн
 * төлөв тойм дээр.
 */

import { Suspense } from "react";
import dynamic from "next/dynamic";
import { ErrorState, Skeleton } from "@gerege-systems/ui";

import { useI18n } from "@/shared/i18n";
import { holds } from "@/shared/person-screens";
import { BrandAccent } from "@/shared/brand-accent";
import { PersonHome } from "@/features/home/person-home";
import { PersonHomeV2 } from "@/features/home/person-home-v2";
import { PersonHomeMobile, usePhone } from "@/features/home/person-home-mobile";
import { useDashboardDesign } from "@/shell/theme";
import { usePersonHome } from "@/features/home/use-person-home";

/** The home's shape while the profile and the person's apps are on their way. */
function HomeSkeleton() {
  const { t } = useI18n();
  return (
    <div className="w-full space-y-6" role="status" aria-label={t("base.message.loading")}>
      <div className="space-y-2">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-4 w-72" />
      </div>
      <Skeleton className="h-10 w-80 rounded-full" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Skeleton variant="card" className="h-72 md:col-span-2 xl:row-span-2" />
        <Skeleton variant="card" className="h-36" />
        <Skeleton variant="card" className="h-36" />
        <Skeleton variant="card" className="h-36" />
        <Skeleton variant="card" className="h-36" />
      </div>
    </div>
  );
}

// The wallet's half of the home: its code and dictionary are fetched only for
// a person who holds the wallet. Until it arrives the home keeps its skeleton.
const WalletHome = dynamic(() => import("@/features/home/wallet-home"), { loading: () => <HomeSkeleton /> });

export default function MyDashboardPage() {
  const home = usePersonHome();
  const design = useDashboardDesign();
  const phone = usePhone();

  if (home.error) {
    return (
      <main className="profile">
        <ErrorState variant="generic" description={home.error} onRetry={() => void home.load()} />
      </main>
    );
  }

  return (
    <main>
      <BrandAccent>
        {/* PersonHome reads ?tab=, which Next wants inside a Suspense boundary. */}
        <Suspense fallback={<HomeSkeleton />}>
          {!home.profile || home.apps === null ? (
            <HomeSkeleton />
          ) : holds(home.apps, "bank") ? (
            <WalletHome home={home} />
          ) : phone ? (
            <PersonHomeMobile home={home} />
          ) : design === "v2" ? (
            <PersonHomeV2 home={home} />
          ) : (
            <PersonHome home={home} />
          )}
        </Suspense>
      </BrandAccent>
    </main>
  );
}
