/**
 * The console's allowed-apps picker (src/portals/admin/console/AllowedApps): "every app"
 * hides the per-app boxes; choosing a list starts from what is allowed now; an
 * app taken off the list cannot stay ticked for install; and an installed app
 * taken off the list is warned about before the save.
 */
import { expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import React, { useState } from "react";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));

import { AllowedAppsPicker, type AllowedAppsValue } from "@/portals/admin/console/allowed-apps";
import type { OrganisationApp } from "@/portals/admin/console/api";

const APPS: OrganisationApp[] = [
  { id: "io.test.crm", slug: "crm", name: "CRM", default: false },
  { id: "io.test.org", slug: "org", name: "Org", default: true },
];

function Harness({
  initial,
  withInstall,
  installed,
  onValue,
  onInstall,
}: {
  initial: AllowedAppsValue;
  withInstall?: boolean;
  installed?: Record<string, boolean>;
  onValue?: (v: AllowedAppsValue) => void;
  onInstall?: (v: string[]) => void;
}) {
  const [value, setValue] = useState(initial);
  const [install, setInstall] = useState<string[]>(withInstall ? ["io.test.crm"] : []);
  return (
    <AllowedAppsPicker
      apps={APPS}
      value={value}
      onChange={(next) => {
        setValue(next);
        onValue?.(next);
      }}
      install={withInstall ? install : undefined}
      onInstallChange={
        withInstall
          ? (next) => {
              setInstall(next);
              onInstall?.(next);
            }
          : undefined
      }
      installed={installed}
    />
  );
}

test("every app draws no allow boxes; choosing a list starts from every app ticked", () => {
  const onValue = vi.fn();
  render(<Harness initial={{ all: true, allowed: [] }} onValue={onValue} />);
  expect(screen.queryAllByLabelText("cp.allowed_apps.allow")).toHaveLength(0);
  expect(screen.getByText("cp.allowed_apps.default")).toBeDefined();

  fireEvent.click(screen.getByRole("radio", { name: /cp.allowed_apps.chosen/ }));
  expect(onValue).toHaveBeenLastCalledWith({ all: false, allowed: ["io.test.crm", "io.test.org"] });
  expect(screen.getAllByLabelText("cp.allowed_apps.allow")).toHaveLength(2);
});

test("an app taken off the list is no longer ticked for install", () => {
  const onInstall = vi.fn();
  render(<Harness initial={{ all: false, allowed: ["io.test.crm", "io.test.org"] }} withInstall onInstall={onInstall} />);
  const crm = screen.getByText("CRM").closest("li") as HTMLElement;
  fireEvent.click(within(crm).getByLabelText("cp.allowed_apps.allow"));
  expect(onInstall).toHaveBeenLastCalledWith([]);
  expect((within(crm).getByLabelText("cp.allowed_apps.install") as HTMLButtonElement).disabled).toBe(true);
});

test("taking an installed app off the list warns that it will be closed", () => {
  render(<Harness initial={{ all: false, allowed: ["io.test.crm", "io.test.org"] }} installed={{ "io.test.crm": true }} />);
  expect(screen.queryByText("cp.allowed_apps.closing")).toBeNull();
  const crm = screen.getByText("CRM").closest("li") as HTMLElement;
  fireEvent.click(within(crm).getByLabelText("cp.allowed_apps.allow"));
  expect(screen.getByText("cp.allowed_apps.closing")).toBeDefined();
});
