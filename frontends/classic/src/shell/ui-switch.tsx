"use client";

/**
 * «Интерфейс»: modern or classic, where the deployment serves both on one host (Brand.uiSwitch, UI_SWITCH=true).
 * The choice is the `nexus_ui` cookie; the edge sends the browser to that frontend, so the address and the session
 * stay — the page is only loaded again. This copy is the classic frontend's; the modern one has its twin.
 */
import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";

const HERE = "classic";
const UIS = ["modern", "classic"] as const;

/** Outside the component: the cookie and the reload are the browser's, not React state. */
function pick(ui: string) {
  if (ui === HERE) return;
  const secure = location.protocol === "https:" ? "; secure" : "";
  document.cookie = `nexus_ui=${ui}; path=/; max-age=31536000; samesite=lax${secure}`;
  location.reload();
}

export function UiSwitch() {
  const { t } = useI18n();
  const { uiSwitch } = useBrand();
  if (!uiSwitch) return null;
  const label = t("appearance.ui");
  return (
    <div className="flex flex-col gap-2">
      <span className="flex justify-between gap-2 text-xs font-bold text-muted">
        {label}
        <span className="font-semibold">{t(`appearance.ui.${HERE}`)}</span>
      </span>
      <div className="flex gap-1 rounded-full border border-line bg-surface p-1" role="radiogroup" aria-label={label}>
        {UIS.map((ui) => (
          <button
            key={ui}
            type="button"
            role="radio"
            aria-checked={ui === HERE}
            onClick={() => pick(ui)}
            className={`h-[34px] min-w-0 flex-1 truncate rounded-full px-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              ui === HERE ? "bg-accent-soft font-bold text-accent-subtle-foreground" : "font-semibold text-muted hover:text-foreground"
            }`}
          >
            {t(`appearance.ui.${ui}`)}
          </button>
        ))}
      </div>
      <span className="text-xs text-subtle">{t("appearance.ui.hint")}</span>
    </div>
  );
}
