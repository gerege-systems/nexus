"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A person's «Тайлан ба мониторинг» (features/monitoring/reports-home, the bar's 📊): their live cards, then their
// overview and their own report, each opening in the one popup.

import { ReportsHome } from "@/features/monitoring/reports-home";
import { useI18n } from "@/shared/i18n";
import { MeReport } from "@/portals/me/board/me-report";
import { HomePage } from "./home-page";

export function PersonReports() {
  const { t } = useI18n();
  return (
    <ReportsHome
      reports={[
        {
          key: "overview",
          name: t("reports.home.overview"),
          what: t("reports.home.overview_q"),
          span: t("reports.home.span.now"),
          view: <HomePage board />,
        },
        { key: "mine", name: t("reports.home.mine"), what: t("reports.home.mine_q"), span: t("reports.home.span.all"), view: <MeReport /> },
      ]}
    />
  );
}
