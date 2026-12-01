"use client";

import type { CSSProperties } from "react";

import { DEFAULT_BRAND } from "@/shared/brand";
import { useBrand } from "@/shared/brand-context";
import { useI18n, type TranslationKey } from "@/shared/i18n";

/**
 * The sign-in page's picture (the «Нэвтрэх (landing + 3D)» design): the Nexus
 * core in isometric, with the parts that run on it around it. Decoration —
 * hidden from assistive tech, the page's text says what it means. The
 * drawing's geometry and colours are the design's own; its labels are the
 * page's language.
 */

// Each part's label: where it sits, its width, its icon and the icon's colour.
const LABELS: { x: number; y: number; w: number; d: string; tone: string; key: string }[] = [
  {
    x: 176,
    y: 208,
    w: 254,
    d: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6",
    tone: "var(--primary)",
    key: "signing",
  },
  { x: 829, y: 208, w: 198, d: "M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M3 21h18", tone: "#6A4BD6", key: "orgs" },
  { x: 20, y: 438, w: 230, d: "M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z", tone: "#0F9E8A", key: "eid" },
  { x: 990, y: 438, w: 230, d: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM17.5 14v7M14 17.5h7", tone: "#6A4BD6", key: "store" },
  {
    x: 810,
    y: 648,
    w: 230,
    d: "M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
    tone: "#E58A00",
    key: "audit",
  },
  { x: 251, y: 648, w: 198, d: "M7 2h10v20H7zM11 18h2", tone: "#1F8FD6", key: "mobile" },
];

// The drawing's blues are the deployment's accent (BRAND_THEME_CSS), mixed
// toward white for the floor and the shadowed faces, toward black for depth.
const TINTS = {
  "--sc-1": "color-mix(in srgb, var(--primary) 5%, white)",
  "--sc-2": "color-mix(in srgb, var(--primary) 12%, white)",
  "--sc-3": "color-mix(in srgb, var(--primary) 18%, white)",
  "--sc-4": "color-mix(in srgb, var(--primary) 27%, white)",
  "--sc-5": "color-mix(in srgb, var(--primary) 33%, white)",
  "--sc-hi": "color-mix(in srgb, var(--primary) 80%, white)",
  "--sc-lo": "color-mix(in srgb, var(--primary) 80%, black)",
  "--sc-deep": "color-mix(in srgb, var(--primary) 55%, black)",
} as CSSProperties;

const TEXT = { fontFamily: "var(--font-landing), Manrope, sans-serif" };

export function SignInScene({ className }: { className?: string }) {
  const { t } = useI18n();
  const brand = useBrand();
  // The core is the deployment's own mark; the drawn one is this product's.
  const logo = brand.logoUrl !== DEFAULT_BRAND.logoUrl ? brand.logoUrl : "";
  return (
    <div aria-hidden className={className} style={TINTS}>
      <svg viewBox="0 0 1240 720" width="100%" style={{ display: "block" }}>
        <defs>
          <radialGradient id="iso-glow">
            <stop offset="0" stopOpacity="0.9" style={{ stopColor: "var(--sc-3)" }} />
            <stop offset="1" stopOpacity="0" style={{ stopColor: "var(--sc-3)" }} />
          </radialGradient>
          <linearGradient id="iso-face" x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0" style={{ stopColor: "var(--sc-hi)" }} />
            <stop offset="1" style={{ stopColor: "var(--sc-lo)" }} />
          </linearGradient>
          <linearGradient id="iso-node" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFFFFF" />
            <stop offset="1" style={{ stopColor: "var(--sc-3)" }} />
          </linearGradient>
          <linearGradient id="iso-teal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3CCBB2" />
            <stop offset="1" stopColor="#0F9E8A" />
          </linearGradient>
        </defs>
        <path
          d="M793 -950L-1632 450M447 -950L2872 450M845 -920L-1580 480M395 -920L2820 480M897 -890L-1528 510M343 -890L2768 510M949 -860L-1476 540M291 -860L2716 540M1001 -830L-1424 570M239 -830L2664 570M1053 -800L-1372 600M187 -800L2612 600M1105 -770L-1320 630M135 -770L2560 630M1157 -740L-1268 660M83 -740L2508 660M1209 -710L-1216 690M31 -710L2456 690M1261 -680L-1164 720M-21 -680L2404 720M1313 -650L-1112 750M-73 -650L2352 750M1365 -620L-1060 780M-125 -620L2300 780M1417 -590L-1008 810M-177 -590L2248 810M1469 -560L-956 840M-229 -560L2196 840M1521 -530L-904 870M-281 -530L2144 870M1573 -500L-852 900M-333 -500L2092 900M1625 -470L-800 930M-385 -470L2040 930M1677 -440L-748 960M-437 -440L1988 960M1729 -410L-696 990M-489 -410L1936 990M1780 -380L-644 1020M-540 -380L1884 1020M1832 -350L-592 1050M-592 -350L1832 1050M1884 -320L-540 1080M-644 -320L1780 1080M1936 -290L-489 1110M-696 -290L1729 1110M1988 -260L-437 1140M-748 -260L1677 1140M2040 -230L-385 1170M-800 -230L1625 1170M2092 -200L-333 1200M-852 -200L1573 1200M2144 -170L-281 1230M-904 -170L1521 1230M2196 -140L-229 1260M-956 -140L1469 1260M2248 -110L-177 1290M-1008 -110L1417 1290M2300 -80L-125 1320M-1060 -80L1365 1320M2352 -50L-73 1350M-1112 -50L1313 1350M2404 -20L-21 1380M-1164 -20L1261 1380M2456 10L31 1410M-1216 10L1209 1410M2508 40L83 1440M-1268 40L1157 1440M2560 70L135 1470M-1320 70L1105 1470M2612 100L187 1500M-1372 100L1053 1500M2664 130L239 1530M-1424 130L1001 1530M2716 160L291 1560M-1476 160L949 1560M2768 190L343 1590M-1528 190L897 1590M2820 220L395 1620M-1580 220L845 1620M2872 250L447 1650M-1632 250L793 1650"

          strokeWidth="1"
          fill="none"
          style={{ stroke: "var(--sc-2)" }}
        />
        <path
          d="M620.0 350.0 L394.0 480.5 L219.9 380.0"
          strokeWidth="12"
          fill="none"
          strokeLinejoin="round"
          style={{ stroke: "var(--sc-3)" }}
        />
        <path d="M620.0 350.0 L394.0 480.5 L219.9 380.0" stroke="#FFFFFF" strokeWidth="5" fill="none" strokeLinejoin="round" />
        <path d="M516.1 410.0L490.1 425.0" strokeWidth="5" strokeLinecap="round" style={{ stroke: "var(--primary)" }} />
        <path
          d="M620.0 350.0 L336.8 186.5 L400.0 150.0"
          strokeWidth="12"
          fill="none"
          strokeLinejoin="round"
          style={{ stroke: "var(--sc-3)" }}
        />
        <path d="M620.0 350.0 L336.8 186.5 L400.0 150.0" stroke="#FFFFFF" strokeWidth="5" fill="none" strokeLinejoin="round" />
        <path d="M516.1 290.0L490.1 275.0" strokeWidth="5" strokeLinecap="round" style={{ stroke: "var(--primary)" }} />
        <path
          d="M620.0 350.0 L912.7 181.0 L859.0 150.0"
          strokeWidth="12"
          fill="none"
          strokeLinejoin="round"
          style={{ stroke: "var(--sc-3)" }}
        />
        <path d="M620.0 350.0 L912.7 181.0 L859.0 150.0" stroke="#FFFFFF" strokeWidth="5" fill="none" strokeLinejoin="round" />
        <path d="M723.9 290.0L749.9 275.0" strokeWidth="5" strokeLinecap="round" style={{ stroke: "var(--primary)" }} />
        <path
          d="M620.0 350.0 L846.0 480.5 L1020.1 380.0"
          strokeWidth="12"
          fill="none"
          strokeLinejoin="round"
          style={{ stroke: "var(--sc-3)" }}
        />
        <path d="M620.0 350.0 L846.0 480.5 L1020.1 380.0" stroke="#FFFFFF" strokeWidth="5" fill="none" strokeLinejoin="round" />
        <path d="M723.9 410.0L749.9 425.0" strokeWidth="5" strokeLinecap="round" style={{ stroke: "var(--primary)" }} />
        <path
          d="M620.0 350.0 L937.8 533.5 L840.0 590.0"
          strokeWidth="12"
          fill="none"
          strokeLinejoin="round"
          style={{ stroke: "var(--sc-3)" }}
        />
        <path d="M620.0 350.0 L937.8 533.5 L840.0 590.0" stroke="#FFFFFF" strokeWidth="5" fill="none" strokeLinejoin="round" />
        <path d="M723.9 410.0L749.9 425.0" strokeWidth="5" strokeLinecap="round" style={{ stroke: "var(--primary)" }} />
        <path
          d="M620.0 350.0 L311.7 528.0 L419.1 590.0"
          strokeWidth="12"
          fill="none"
          strokeLinejoin="round"
          style={{ stroke: "var(--sc-3)" }}
        />
        <path d="M620.0 350.0 L311.7 528.0 L419.1 590.0" stroke="#FFFFFF" strokeWidth="5" fill="none" strokeLinejoin="round" />
        <path d="M516.1 410.0L490.1 425.0" strokeWidth="5" strokeLinecap="round" style={{ stroke: "var(--primary)" }} />
        <ellipse cx="620" cy="360" rx="210" ry="110" fill="url(#iso-glow)" />
        <ellipse cx="400" cy="154" rx="96" ry="52" style={{ fill: "var(--sc-2)" }} />
        <polygon points="296.1,134.0 400.0,194.0 400.0,210.0 296.1,150.0" style={{ fill: "var(--sc-3)" }} />
        <polygon points="504.0,134.0 400.0,194.0 400.0,210.0 504.0,150.0" style={{ fill: "var(--sc-4)" }} />
        <polygon points="400.0,74.0 504.0,134.0 400.0,194.0 296.1,134.0" fill="#FFFFFF" />
        <polygon points="365.4,35.0 426.0,70.0 426.0,154.0 365.4,119.0" fill="#FFFFFF" />
        <polygon points="434.7,65.0 426.0,70.0 426.0,154.0 434.7,149.0" style={{ fill: "var(--sc-3)" }} />
        <polygon points="374.0,30.0 434.7,65.0 426.0,70.0 365.4,35.0" fill="#FFFFFF" />
        <path d="M374.9 64.5L413.0 86.5" strokeWidth="4" strokeLinecap="round" style={{ stroke: "var(--sc-5)" }} />
        <path d="M374.9 78.5L404.4 95.5" strokeWidth="4" strokeLinecap="round" style={{ stroke: "var(--sc-5)" }} />
        <path d="M374.9 92.5L404.4 109.5" strokeWidth="4" strokeLinecap="round" style={{ stroke: "var(--sc-5)" }} />
        <polygon points="373.2,43.5 385.3,50.5 385.3,62.5 373.2,55.5" style={{ fill: "var(--primary)" }} />
        <ellipse cx="859" cy="154" rx="96" ry="52" style={{ fill: "var(--sc-2)" }} />
        <polygon points="755.1,134.0 859.0,194.0 859.0,210.0 755.1,150.0" style={{ fill: "var(--sc-3)" }} />
        <polygon points="962.9,134.0 859.0,194.0 859.0,210.0 962.9,150.0" style={{ fill: "var(--sc-4)" }} />
        <polygon points="859.0,74.0 962.9,134.0 859.0,194.0 755.1,134.0" fill="#FFFFFF" />
        <polygon points="794.9,81.0 867.7,123.0 867.7,171.0 794.9,129.0" style={{ fill: "var(--sc-2)" }} />
        <polygon points="923.1,91.0 867.7,123.0 867.7,171.0 923.1,139.0" style={{ fill: "var(--sc-4)" }} />
        <polygon points="850.4,49.0 923.1,91.0 867.7,123.0 794.9,81.0" style={{ fill: "var(--sc-4)" }} />
        <polygon points="785.4,70.5 868.5,118.5 868.5,128.5 785.4,80.5" fill="#6A4BD6" />
        <polygon points="932.6,81.5 868.5,118.5 868.5,128.5 932.6,91.5" fill="#5B3FC4" />
        <polygon points="849.5,33.5 932.6,81.5 868.5,118.5 785.4,70.5" fill="#8C6EF0" />
        <path d="M807.1 102.0L807.1 122.0" stroke="#9C86F2" strokeWidth="6" strokeLinecap="round" />
        <path d="M820.9 110.0L820.9 130.0" stroke="#9C86F2" strokeWidth="6" strokeLinecap="round" />
        <path d="M834.8 118.0L834.8 138.0" stroke="#9C86F2" strokeWidth="6" strokeLinecap="round" />
        <polygon points="420.8,320.0 620.0,435.0 620.0,465.0 420.8,350.0" style={{ fill: "var(--sc-3)" }} />
        <polygon points="819.2,320.0 620.0,435.0 620.0,465.0 819.2,350.0" style={{ fill: "var(--sc-4)" }} />
        <polygon points="620.0,205.0 819.2,320.0 620.0,435.0 420.8,320.0" fill="#FFFFFF" />
        <polygon points="472.8,306.0 620.0,391.0 620.0,405.0 472.8,320.0" style={{ fill: "var(--sc-2)" }} />
        <polygon points="767.2,306.0 620.0,391.0 620.0,405.0 767.2,320.0" style={{ fill: "var(--sc-3)" }} />
        <polygon points="620.0,221.0 767.2,306.0 620.0,391.0 472.8,306.0" style={{ fill: "var(--sc-1)" }} />
        <ellipse cx="620" cy="306" rx="60" ry="22" style={{ fill: "var(--sc-3)" }} />
        {logo ? (
          <image href={logo} x="546" y="154" width="148" height="148" />
        ) : (
          <g transform="translate(546 154) scale(2.312)">
            <circle cx="32" cy="32" r="30" fill="url(#iso-face)" />
            <circle cx="32" cy="32" r="19" fill="none" stroke="#FFFFFF" strokeWidth="2" opacity="0.22" />
            <circle cx="32" cy="31" r="19" fill="none" strokeWidth="2" opacity="0.45" style={{ stroke: "var(--sc-deep)" }} />
            <path d="M32 16v10.5M45.8 39l-8.7-5M18.2 39l8.7-5" stroke="url(#iso-node)" strokeWidth="3.6" strokeLinecap="round" />
            <g fill="url(#iso-node)">
              <circle cx="32" cy="10.5" r="4.6" />
              <circle cx="50.2" cy="42" r="4.6" />
              <circle cx="13.8" cy="42" r="4.6" />
              <circle cx="32" cy="31" r="7" />
            </g>
          </g>
        )}
        <ellipse cx="220" cy="384" rx="96" ry="52" style={{ fill: "var(--sc-2)" }} />
        <polygon points="116.0,364.0 219.9,424.0 219.9,440.0 116.0,380.0" style={{ fill: "var(--sc-3)" }} />
        <polygon points="323.8,364.0 219.9,424.0 219.9,440.0 323.8,380.0" style={{ fill: "var(--sc-4)" }} />
        <polygon points="219.9,304.0 323.8,364.0 219.9,424.0 116.0,364.0" fill="#FFFFFF" />
        <path transform="translate(189.9 272.0) scale(2.5)" d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z" fill="url(#iso-teal)" />
        <path
          transform="translate(189.9 272.0) scale(2.5)"
          d="M8.5 12l2.5 2.5 4.5-5"
          stroke="#FFFFFF"
          strokeWidth="1.6"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <ellipse cx="1020" cy="384" rx="96" ry="52" style={{ fill: "var(--sc-2)" }} />
        <polygon points="916.2,364.0 1020.1,424.0 1020.1,440.0 916.2,380.0" style={{ fill: "var(--sc-3)" }} />
        <polygon points="1124.0,364.0 1020.1,424.0 1020.1,440.0 1124.0,380.0" style={{ fill: "var(--sc-4)" }} />
        <polygon points="1020.1,304.0 1124.0,364.0 1020.1,424.0 916.2,364.0" fill="#FFFFFF" />
        <polygon points="954.3,326.0 985.5,344.0 985.5,380.0 954.3,362.0" fill="#E4DBFB" />
        <polygon points="1016.6,326.0 985.5,344.0 985.5,380.0 1016.6,362.0" fill="#CFC2F7" />
        <polygon points="985.5,308.0 1016.6,326.0 985.5,344.0 954.3,326.0" fill="#FFFFFF" />
        <polygon points="992.4,348.0 1023.6,366.0 1023.6,402.0 992.4,384.0" fill="#E4DBFB" />
        <polygon points="1054.7,348.0 1023.6,366.0 1023.6,402.0 1054.7,384.0" fill="#CFC2F7" />
        <polygon points="1023.6,330.0 1054.7,348.0 1023.6,366.0 992.4,348.0" fill="#FFFFFF" />
        <polygon points="988.9,306.0 1020.1,324.0 1020.1,360.0 988.9,342.0" fill="#E4DBFB" />
        <polygon points="1051.3,306.0 1020.1,324.0 1020.1,360.0 1051.3,342.0" fill="#CFC2F7" />
        <polygon points="1020.1,288.0 1051.3,306.0 1020.1,324.0 988.9,306.0" fill="#FFFFFF" />
        <polygon points="1027.0,328.0 1058.2,346.0 1058.2,382.0 1027.0,364.0" fill="#7C5CE6" />
        <polygon points="1089.4,328.0 1058.2,346.0 1058.2,382.0 1089.4,364.0" fill="#6A4BD6" />
        <polygon points="1058.2,310.0 1089.4,328.0 1058.2,346.0 1027.0,328.0" fill="#A68EFF" />
        <ellipse cx="840" cy="594" rx="96" ry="52" style={{ fill: "var(--sc-2)" }} />
        <polygon points="736.0,574.0 840.0,634.0 840.0,650.0 736.0,590.0" style={{ fill: "var(--sc-3)" }} />
        <polygon points="943.9,574.0 840.0,634.0 840.0,650.0 943.9,590.0" style={{ fill: "var(--sc-4)" }} />
        <polygon points="840.0,514.0 943.9,574.0 840.0,634.0 736.0,574.0" fill="#FFFFFF" />
        <polygon points="770.7,562.0 840.0,602.0 840.0,614.0 770.7,574.0" style={{ fill: "var(--sc-3)" }} />
        <polygon points="909.3,562.0 840.0,602.0 840.0,614.0 909.3,574.0" style={{ fill: "var(--sc-4)" }} />
        <polygon points="840.0,522.0 909.3,562.0 840.0,602.0 770.7,562.0" fill="#FFFFFF" />
        <polygon points="770.7,549.0 840.0,589.0 840.0,601.0 770.7,561.0" style={{ fill: "var(--sc-3)" }} />
        <polygon points="909.3,549.0 840.0,589.0 840.0,601.0 909.3,561.0" style={{ fill: "var(--sc-4)" }} />
        <polygon points="840.0,509.0 909.3,549.0 840.0,589.0 770.7,549.0" fill="#FFFFFF" />
        <polygon points="770.7,536.0 840.0,576.0 840.0,588.0 770.7,548.0" style={{ fill: "var(--sc-3)" }} />
        <polygon points="909.3,536.0 840.0,576.0 840.0,588.0 909.3,548.0" style={{ fill: "var(--sc-4)" }} />
        <polygon points="840.0,496.0 909.3,536.0 840.0,576.0 770.7,536.0" fill="#FFFFFF" />
        <polygon points="770.7,523.0 840.0,563.0 840.0,575.0 770.7,535.0" fill="#E58A00" />
        <polygon points="909.3,523.0 840.0,563.0 840.0,575.0 909.3,535.0" fill="#C97400" />
        <polygon points="840.0,483.0 909.3,523.0 840.0,563.0 770.7,523.0" fill="#F6B44A" />
        <ellipse cx="419" cy="594" rx="96" ry="52" style={{ fill: "var(--sc-2)" }} />
        <polygon points="315.2,574.0 419.1,634.0 419.1,650.0 315.2,590.0" style={{ fill: "var(--sc-3)" }} />
        <polygon points="523.0,574.0 419.1,634.0 419.1,650.0 523.0,590.0" style={{ fill: "var(--sc-4)" }} />
        <polygon points="419.1,514.0 523.0,574.0 419.1,634.0 315.2,574.0" fill="#FFFFFF" />
        <polygon points="396.6,487.0 431.2,507.0 431.2,587.0 396.6,567.0" fill="#2E9BE0" />
        <polygon points="441.6,501.0 431.2,507.0 431.2,587.0 441.6,581.0" fill="#1F8FD6" />
        <polygon points="407.0,481.0 441.6,501.0 431.2,507.0 396.6,487.0" fill="#FFFFFF" />
        <polygon points="401.8,500.0 426.0,514.0 426.0,566.0 401.8,552.0" fill="#EAF5FD" />
        {LABELS.map((l) => (
          <g key={l.key} transform={`translate(${l.x} ${l.y})`}>
            <rect width={l.w} height="52" rx="14" fill="#FFFFFF" stroke="#E3E8F2" />
            <rect x="8" y="8" width="36" height="36" rx="10" fill="#F4F6FA" />
            <path
              transform="translate(16 16) scale(0.83)"
              d={l.d}
              style={{ stroke: l.tone }}
              strokeWidth="2.2"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text x="54" y="23" style={TEXT} fontSize="12" fontWeight="800" fill="#0F1A4A" letterSpacing="0.4">
              {t(`auth.scene.${l.key}` as TranslationKey)}
            </text>
            <text x="54" y="40" style={TEXT} fontSize="11" fontWeight="700" fill="#8A93B0" letterSpacing="0.3">
              {t(`auth.scene.${l.key}_d` as TranslationKey)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
