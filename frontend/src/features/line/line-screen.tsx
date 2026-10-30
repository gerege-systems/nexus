"use client";

import { useI18n } from "@/shared/i18n";
import { LINES, isLine } from "@/app/(lines)/edge/[line]/lines";
import DesktopLine from "./desktop-line";
import MobileLine from "./mobile-line";
import KioskLine from "./kiosk-line";

const SCREENS = { desktop: DesktopLine, mobile: MobileLine, kiosk: KioskLine };

/**
 * One line's screens, under its alloy. The line comes in as a prop from the
 * server's route params, not from `useParams()`: the address is `/` (proxy.ts
 * rewrites it), and the client router does not see a rewritten segment.
 */
export default function LineScreen({ line }: { line: string }) {
  const { t } = useI18n();

  if (!isLine(line)) {
    return (
      <div className="line-home line-home--unknown">
        <p className="line-eyebrow">{t("line.view.brand")}</p>
        <h1 className="line-title">{t("line.view.unknown_title")}</h1>
        <p className="line-lede">
          {t("line.view.unknown_address", { line })} {t("line.view.unknown_registry", { file: "native-apps/shared/device_lines.json" })}
        </p>
      </div>
    );
  }

  const Screen = SCREENS[line];
  return (
    <div style={{ ["--ln-alloy" as string]: LINES[line].alloy, ["--ln-alloy-rgb" as string]: LINES[line].alloyRGB }}>
      <Screen />
    </div>
  );
}
