import fs from "node:fs";

import { DEFAULT_LANDING_MEDIA, parseLandingMedia, type LandingMedia } from "./landing-media";

/**
 * Reads the deployment's landing pictures (src/features/landing/landing-media.ts) on the server.
 *
 * Apart from the shape and the defaults for the reason src/shell/brand-env.ts is apart
 * from src/shared/brand.ts: a client component that only renders a picture must not
 * drag a `node:fs` reader into the browser bundle.
 *
 * Read once per process, like BRAND_COPY_FILE: a deployment's pictures change
 * when it restarts, not at whichever request happened to reread the file.
 */
let cached: LandingMedia | undefined;

export function landingMediaFromEnv(env: NodeJS.ProcessEnv = process.env): LandingMedia {
  if (cached) return cached;
  cached = read(env);
  return cached;
}

/** For tests: forget what was read. */
export function resetLandingMediaCache() {
  cached = undefined;
}

function read(env: NodeJS.ProcessEnv): LandingMedia {
  const path = (env.LANDING_MEDIA_FILE ?? "").trim();
  if (!path) return DEFAULT_LANDING_MEDIA;
  let text: string;
  try {
    text = fs.readFileSync(path, "utf8");
  } catch (error) {
    // Named and unreadable is an operator's mistake, not a reason to refuse
    // the front door: the page comes up with the pictures this image ships.
    // A missing file is the common case of that — the compose default names
    // one, and a deployment that has no pictures has no file — so it is not
    // worth a warning on every start.
    if ((error as NodeJS.ErrnoException)?.code !== "ENOENT") {
      console.warn(`LANDING_MEDIA_FILE could not be read (${path}):`, error);
    }
    return DEFAULT_LANDING_MEDIA;
  }
  try {
    return parseLandingMedia(JSON.parse(text));
  } catch (error) {
    console.warn("LANDING_MEDIA_FILE is not valid JSON; the defaults are used:", error);
    return DEFAULT_LANDING_MEDIA;
  }
}
