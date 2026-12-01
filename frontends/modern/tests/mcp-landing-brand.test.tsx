/**
 * The assistants' page (features/received/mcp-landing) speaks the deployment's
 * name: a distribution's people are told to say «send it to» their product, and
 * the default deployment's page reads as it always has. The tool's name and
 * the scope are the API's (backend person/received.go) and do not move.
 */
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

vi.mock("@/shared/api/client", () => ({ request: () => Promise.resolve({}) }));

import McpLanding from "@/features/received/mcp-landing";
import { DEFAULT_BRAND, spokenName, type Brand } from "@/shared/brand";
import { BrandProvider } from "@/shared/brand-context";
import { I18nProvider } from "@/shared/i18n";
import { brandFromEnv } from "@/shell/brand-env";

afterEach(cleanup);

const env = (vars: Record<string, string>) => brandFromEnv(vars as unknown as NodeJS.ProcessEnv);

function page(brand: Brand) {
  const { container } = render(
    <I18nProvider>
      <BrandProvider brand={brand}>
        <McpLanding />
      </BrandProvider>
    </I18nProvider>,
  );
  return container.textContent ?? "";
}

test("the default brand is said «Nexus», whatever the launcher's short name is", () => {
  expect(spokenName(DEFAULT_BRAND)).toBe("Nexus");
  // nexus.gerege.net: the name set, no short name, so the launcher's is the whole name.
  const live = env({ BRAND_NAME: "Gerege Nexus" });
  expect(live.shortName).toBe("Gerege Nexus");
  expect(spokenName(live)).toBe("Nexus");

  const text = page(live);
  expect(text).toContain("«Nexus руу явуул»");
  expect(text).toContain("Name: Gerege Nexus");
  expect(text).toContain("Nexus-ийн нэвтрэх хуудас");
  expect(text).toContain("gemini mcp add --transport http nexus ");
  expect(text).not.toContain("Gerege Nexus руу");
});

test("a distribution's page names the distribution, and keeps the API's own names", () => {
  const text = page(env({ BRAND_NAME: "Vending.mn", BRAND_SHORT_NAME: "Vending.mn" }));
  expect(text).toContain("«Vending.mn руу явуул»");
  expect(text).toContain("Name: Vending.mn");
  expect(text).toContain("«Vending.mn» гэдэг үгийг дурдвал туслах хэрэгслээ сонгоно");
  expect(text).toContain("claude mcp add --transport http vending-mn ");
  expect(text).toContain("send_to_nexus");
  expect(text).toContain("nexus.send");
  expect(text.replaceAll("send_to_nexus", "").replaceAll("nexus.send", "")).not.toMatch(/nexus/i);
});
