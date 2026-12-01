import { describe, expect, it } from "vitest";

import { brandFromEnv } from "@/shell/brand-env";
import { DEFAULT_EID_PROVIDER, EID_PROVIDERS, eidProviderFrom } from "@/shared/eid-provider";

describe("eidProviderFrom", () => {
  it("is e-ID Mongolia when nothing is set", () => {
    expect(eidProviderFrom(undefined)).toBe(DEFAULT_EID_PROVIDER);
    expect(eidProviderFrom("")).toBe(EID_PROVIDERS.eidmongolia);
  });

  it("forgives the spellings a person types into a secret", () => {
    for (const value of ["eidmongolia", "eid-mongolia", " eID_Mongolia ", "EID MONGOLIA"]) {
      expect(eidProviderFrom(value).id).toBe("eidmongolia");
    }
  });

  // Gerege ID (ca.gerege.mn) was retired on 2026-09-25: a deployment still
  // carrying EID_PROVIDER=gerege must not name or point at a dead CA.
  it("treats the retired gerege provider as unknown", () => {
    for (const value of ["gerege", "Gerege-ID", "geregeid"]) {
      expect(eidProviderFrom(value)).toBe(DEFAULT_EID_PROVIDER);
    }
    expect(Object.keys(EID_PROVIDERS)).toEqual(["eidmongolia"]);
  });

  // The API falls back the same way (backend/internal/platform/config/eid.go), so
  // a typo cannot leave the two halves naming different CAs.
  it("falls back to the default for a value it does not know", () => {
    expect(eidProviderFrom("somebody-else")).toBe(DEFAULT_EID_PROVIDER);
  });

  it("carries the name and CA host together", () => {
    expect(EID_PROVIDERS.eidmongolia).toMatchObject({
      name: "e-ID Mongolia",
      host: "rp.eidmongolia.mn",
    });
  });
});

describe("brandFromEnv", () => {
  it("reads the identity service from EID_PROVIDER", () => {
    expect(brandFromEnv({ EID_PROVIDER: "eidmongolia" } as unknown as NodeJS.ProcessEnv).eid.name).toBe("e-ID Mongolia");
    expect(brandFromEnv({} as unknown as NodeJS.ProcessEnv).eid.name).toBe("e-ID Mongolia");
  });

  it("reads e-ID's button from EID_BUTTON, the white one when unset or unknown", () => {
    const button = (v?: string) => brandFromEnv({ EID_BUTTON: v } as unknown as NodeJS.ProcessEnv).eidButton;
    expect(button()).toBe("secondary");
    expect(button("primary")).toBe("primary");
    expect(button(" Secondary ")).toBe("secondary");
    expect(button("small")).toBe("small");
    expect(button("large")).toBe("secondary");
  });
});
