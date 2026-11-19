"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { StoreApp } from "@/features/store/storefront";

import { DEFAULT_LANDING_MEDIA, type LandingMedia } from "./landing-media";
import { DEFAULT_SITE_SECTIONS, type SiteSection } from "./landing";
import type { Service } from "./services-data";

/**
 * What this deployment says about its public site, read on the server
 * (site-shell.tsx) — `process.env` in the browser holds only what the build
 * inlined, and one image serves every deployment.
 */
export type SiteConfig = {
  sections: SiteSection[];
  /** The platform's own pages in the menu (landing.ts sitePagesFromEnv). */
  pages: boolean;
  services: Service[];
  media: LandingMedia;
  /** A store deployment's catalogue, and where it goes. */
  apps: StoreApp[] | null;
  storefront: "top" | "below";
};

const DEFAULT: SiteConfig = {
  sections: DEFAULT_SITE_SECTIONS,
  pages: true,
  services: [],
  media: DEFAULT_LANDING_MEDIA,
  apps: null,
  storefront: "top",
};

const Context = createContext<SiteConfig>(DEFAULT);

export function SiteConfigProvider({ value, children }: { value: SiteConfig; children: ReactNode }) {
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSiteConfig(): SiteConfig {
  return useContext(Context);
}
