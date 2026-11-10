"use client";

/**
 * «Хянах самбар» — хүний нэвтэрсний дараах гэр.
 *
 * Санхүүгийн тоймын бүтэцтэй (src/features/home/home-board.tsx): гарчиг ба
 * хугацаа, pill таб ба «шууд шинэчлэгдэнэ», гурван үйлдэлтэй том карт,
 * гурван статистик, брэндийн өнгөн дээрх дэлгэсэн карт; доор нь «Миний
 * аппууд», e-ID ба аюулгүй байдал, сүүлийн үйлдэл, мэдэгдэл.
 *
 * Эхлээд хүний профайл ба аппуудыг (GET /person/apps) асууна. Хуучин самбарын бүх зүйл үлдсэн: статистик, таних тэмдэг, байгууллага
 * «Бүртгэл» табад, audit хүснэгт «Үйл явдал» табад, нууц үг ба e-ID-ийн
 * төлөв тойм дээр.
 */

import { Suspense } from "react";
import { ErrorState, Skeleton } from "@gerege-systems/ui";

import { useI18n } from "@/shared/i18n";
import { BrandAccent } from "@/shared/brand-accent";
import { ProfileScreen } from "./profile-screen";
import { HomeBoard } from "./home-board";
import { PersonHomeMobile } from "./person-home-mobile";
import { usePhone } from "@/shared/hooks/use-phone";
import { usePersonHome } from "./use-person-home";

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

/** «Нүүр» (board) or «Профайл ба e-ID» (the profile): the same data, two screens. A phone draws its own. */
export function HomePage({ board }: { board: boolean }) {
  const home = usePersonHome();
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
          ) : board ? (
            <HomeBoard home={home} />
          ) : (
            <ProfileScreen home={home} />
          )}
        </Suspense>
      </BrandAccent>
    </main>
  );
}
