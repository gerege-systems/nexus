import { redirect } from "next/navigation";

import { consoleURLOnServer, siteStateOnServer } from "@/shared/setup";
import OpeningNotice from "./opening-notice";

/**
 * What the public site says until the console launches it (platform.launched):
 * before the console's first-run wizard and after it, with the admin console's
 * address for whoever runs the site. Once the site is open, this
 * address sends the reader where they belong, so a bookmark of it does not
 * outlive the state it describes.
 */
export const dynamic = "force-dynamic";

export default async function OpeningPage() {
  const [site, consoleURL] = await Promise.all([siteStateOnServer(), consoleURLOnServer()]);
  if (site === "open") redirect("/");
  return <OpeningNotice consoleURL={consoleURL} />;
}
