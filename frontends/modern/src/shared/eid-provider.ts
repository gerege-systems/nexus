/**
 * The identity service this deployment signs citizens in through.
 *
 * Today there is one: e-ID Mongolia (rp.eidmongolia.mn). Gerege ID
 * (ca.gerege.mn) was the other until 2026-09-25, when that test CA was shut
 * down; "gerege" is now an unknown value and falls back to the default. The
 * name and the CA still travel together, so `EID_PROVIDER` picks both at once.
 * The app a phone opens is no longer named here: the API hands back the CA's
 * own https device link (`device_link`), which opens whichever app that CA's
 * links belong to.
 *
 * The API reads the same variable (backend/internal/platform/config/eid.go) to
 * choose which CA it calls. The two are halves of one setting, like
 * `BRAND_NAME`: a deployment that switches only one sends the citizen to one CA
 * while telling them to open the other's app.
 *
 * Read at request time and handed down with the brand (src/shell/brand-env.ts), for
 * the brand's reason: one image, any deployment.
 */
export type EIDProviderID = "eidmongolia";

export type EIDProvider = {
  id: EIDProviderID;
  /** What the citizen calls it — the sign-in card, messages, the landing page. */
  name: string;
  /** The certificate authority behind it, for the screens that read a PKI record. */
  caName: string;
  /** The CA's host, for the few places that name the address itself. */
  host: string;
};

export const EID_PROVIDERS: Record<EIDProviderID, EIDProvider> = {
  eidmongolia: {
    id: "eidmongolia",
    name: "e-ID Mongolia",
    caName: "e-ID Mongolia CA",
    // The relying-party host — what this deployment talks to and names. The
    // CA itself (certificates) is ca.eidmongolia.mn, which takes no RP calls.
    host: "rp.eidmongolia.mn",
  },
};

/** What an unset or unknown variable means. */
export const DEFAULT_EID_PROVIDER: EIDProvider = EID_PROVIDERS.eidmongolia;

/**
 * The provider a value names, forgiving the spellings a person types into a
 * secret ("eid-mongolia", "eID_Mongolia"). Anything else is the
 * default — the same answer the API gives, so the two halves cannot disagree
 * over a typo.
 */
export function eidProviderFrom(value: string | undefined): EIDProvider {
  const id = (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[-_ .]/g, "");
  return EID_PROVIDERS[id as EIDProviderID] ?? DEFAULT_EID_PROVIDER;
}
