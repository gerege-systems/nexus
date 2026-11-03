"use client";

/**
 * «Хянах самбар» — хүний нэвтэрсний дараах гэр.
 *
 * Санхүүгийн тоймын бүтэцтэй (src/features/home/person-home.tsx): гарчиг ба
 * хугацаа, pill таб ба «шууд шинэчлэгдэнэ», гурван үйлдэлтэй том карт,
 * гурван статистик, брэндийн өнгөн дээрх дэлгэсэн карт; доор нь «Миний
 * аппууд», eID ба аюулгүй байдал, сүүлийн үйлдэл, мэдэгдэл.
 *
 * Эхлээд хүний профайл ба аппуудыг (GET /person/apps) асууна. Хуучин самбарын бүх зүйл үлдсэн: статистик, таних тэмдэг, байгууллага
 * «Бүртгэл» табад, audit хүснэгт «Үйл явдал» табад, нууц үг ба eID-ийн
 * төлөв тойм дээр.
 */

import { Suspense } from "react";
import { ErrorState, Skeleton } from "@gerege-systems/ui";

import { useI18n } from "@/shared/i18n";
import { BrandAccent } from "@/shared/brand-accent";
import { PersonHome } from "@/features/home/person-home";
import { PersonHomeV2 } from "@/features/home/person-home-v2";
import { PersonHomeMobile } from "@/features/home/person-home-mobile";
import { WorkHome } from "@/features/work/work-home";
import { usePhone } from "@/shared/hooks/use-phone";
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
          ) : phone ? (
            <PersonHomeMobile home={home} />
          ) : design === "v3" ? (
            <WorkHome home={home} />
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
