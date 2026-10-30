import {
  Activity,
  Boxes,
  BrainCircuit,
  Gauge,
  Landmark,
  Link2,
  Languages,
  Lock,
  MonitorSmartphone,
  PackageCheck,
  ShieldCheck,
  Store,
  Workflow,
} from "lucide-react";

import type { TranslationKey } from "@/shared/i18n";

// The documentation address is the deployment's (`BRAND_DOCS_URL`, read into
// `Brand.docsUrl`): a deployment carrying its own name carries its own manual,
// and one that has not named a manual shows no documentation link.

type Icon = typeof Lock;

/**
 * What the platform does, as four claims. The order is the order a reader
 * meets them: identity first, because nothing else in the list is reachable
 * before someone has signed in.
 */
export const CAPABILITIES: { icon: Icon; tone: string; title: TranslationKey; body: TranslationKey }[] = [
  { icon: ShieldCheck, tone: "accent", title: "website.feature.instant_title", body: "website.feature.instant_body" },
  { icon: Link2, tone: "teal", title: "website.feature.sso_title", body: "website.feature.sso_body" },
  { icon: Lock, tone: "amber", title: "website.feature.passwordless_title", body: "website.feature.passwordless_body" },
  { icon: MonitorSmartphone, tone: "violet", title: "website.feature.channels_title", body: "website.feature.channels_body" },
];

/** What the security claim rests on, as chips. */
export const TRUST_POINTS: TranslationKey[] = [
  "website.trust.chip_oidc",
  "website.trust.chip_rbac",
  "website.trust.chip_tenant",
  "website.trust.chip_audit",
  "website.trust.chip_backup",
];

/**
 * How the platform is put together, for the reader who has decided the sign-in
 * works and now wants to know what they would be adopting.
 */
export const ARCHITECTURE: { icon: Icon; title: TranslationKey; body: TranslationKey }[] = [
  { icon: Boxes, title: "website.arch.modules_title", body: "website.arch.modules_body" },
  { icon: Store, title: "website.arch.store_title", body: "website.arch.store_body" },
  { icon: Workflow, title: "website.arch.dag_title", body: "website.arch.dag_body" },
  { icon: PackageCheck, title: "website.arch.catalog_title", body: "website.arch.catalog_body" },
];

/** Shared capabilities present in the base runtime; some require credentials. */
export const PLATFORM_DEPTH: { icon: Icon; title: TranslationKey; body: TranslationKey }[] = [
  { icon: Activity, title: "website.depth.resilience_title", body: "website.depth.resilience_body" },
  { icon: Landmark, title: "website.depth.gov_title", body: "website.depth.gov_body" },
  { icon: Lock, title: "website.depth.security_title", body: "website.depth.security_body" },
  { icon: BrainCircuit, title: "website.depth.ai_title", body: "website.depth.ai_body" },
  { icon: Languages, title: "website.depth.i18n_title", body: "website.depth.i18n_body" },
  { icon: Gauge, title: "website.depth.observability_title", body: "website.depth.observability_body" },
];
