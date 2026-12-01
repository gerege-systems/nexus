"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// An organisation's «Тайлан ба мониторинг» (features/monitoring/reports-home, the bar's 📊): its live cards, then its
// overview and its apps' reports (./reports-engine), each opening in the one popup.

import { ReportsHome } from "@/features/monitoring/reports-home";
import { useI18n } from "@/shared/i18n";
import { OrganisationBoard } from "./org-board";
import { ReportsEngine } from "./reports-engine";

export function OrganisationReports() {
  const { t } = useI18n();
  return (
    <ReportsHome
      reports={[
        {
          key: "overview",
          name: t("reports.home.overview"),
          what: t("reports.home.overview_q"),
          span: t("reports.home.span.now"),
          view: <OrganisationBoard />,
        },
        {
          key: "reports",
          name: t("reports.home.engine"),
          what: t("reports.home.engine_q"),
          span: t("reports.home.span.all"),
          view: <ReportsEngine />,
        },
      ]}
    />
  );
}
