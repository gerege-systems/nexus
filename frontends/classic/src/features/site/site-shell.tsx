import type { ReactNode } from "react";

import { fetchStorefrontOnServer } from "@/features/store/storefront";

import { landingMediaFromEnv } from "./landing-media-env";
import { landingSectionsFromEnv, sitePagesFromEnv, storefrontPlacementFromEnv } from "./landing";
import { servicesFromEnv } from "./services-data";
import { SiteConfigProvider } from "./site-config";

/**
 * Every public page sits in this: it reads the deployment's site settings on
 * the server and hands them to the page. `store` asks for the catalogue, which
 * only the front page draws.
 */
export default async function SiteShell({ children, store = false }: { children: ReactNode; store?: boolean }) {
  const apps = store ? await fetchStorefrontOnServer() : null;
  return (
    <SiteConfigProvider
      value={{
        sections: landingSectionsFromEnv(),
        pages: sitePagesFromEnv(),
        services: servicesFromEnv(),
        media: landingMediaFromEnv(),
        apps,
        storefront: storefrontPlacementFromEnv(),
      }}
    >
      {children}
    </SiteConfigProvider>
  );
}
