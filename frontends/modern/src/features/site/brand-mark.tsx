"use client";

import { useBrand } from "@/shared/brand-context";

/**
 * The deployment's mark and name (BRAND_LOGO_URL, BRAND_NAME), as the design
 * draws "Gerege Nexus": the last word of a name in more than one word takes the
 * accent. The 3D Gerege mark is the platform's default logo.
 */
export function BrandMark({ size = 34, nameClass, nameStyle }: { size?: number; nameClass?: string; nameStyle?: React.CSSProperties }) {
  const brand = useBrand();
  const words = brand.name.trim().split(/\s+/);
  const last = words.length > 1 ? words.pop() : undefined;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- the deployment's logo URL is configured at runtime */}
      <img src={brand.logoUrl} width={size} height={size} alt={brand.name} style={{ borderRadius: "28%" }} />
      <b className={nameClass} style={{ fontWeight: 800, letterSpacing: "-0.02em", whiteSpace: "nowrap", ...nameStyle }}>
        {words.join(" ")}
        {last ? (
          <>
            {" "}
            <span style={{ color: "var(--site-accent)" }}>{last}</span>
          </>
        ) : null}
      </b>
    </>
  );
}
