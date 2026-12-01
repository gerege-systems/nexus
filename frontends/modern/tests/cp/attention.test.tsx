/**
 * «Анхаарах»: one list of what waits and what is wrong, and the middle and «Одоо» of the row picked.
 *
 * What is held here is the operator's side of it: a part is only trouble when its own rule says so, a decision is
 * offered only to a role that may make it, and refusing asks a reason before anything is sent.
 */

import { expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { signedInAs } from "../helpers/console";

const api = vi.hoisted(() => ({
  decideRPApplication: vi.fn(async () => ({ status: "ok" })),
  backups: vi.fn(async () => ({ backups: [] })),
  reportSchedules: vi.fn(async () => ({ schedules: [] })),
}));

vi.mock("@/shared/i18n", () => import("../helpers/i18n"));
vi.mock("next/navigation", () => import("../helpers/navigation"));
vi.mock("@/portals/admin/console/console", () => import("../helpers/console"));
vi.mock("@/portals/admin/console/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/portals/admin/console/api")>()),
  cp: api,
}));

import { partTone, whole, type Attention, type Subject } from "@/portals/admin/console/places/attention-data";
import { AttentionPage } from "@/portals/admin/console/places/attention-view";
import { AttentionContext } from "@/portals/admin/console/places/context";
import type { Overview, RPApplication } from "@/portals/admin/console/api";

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

function aHealth(overrides: Partial<Overview> = {}): Overview {
  return whole({
    api: { requests_per_second: 30, error_rate: 0.002, p95_seconds: 0.2, read: true },
    backups: {
      read: true,
      configured: true,
      last_backup_at: hoursAgo(5),
      last_size_mb: 10,
      last_ok: true,
      last_detail: "",
      last_restore_test_at: hoursAgo(24),
    },
    ...overrides,
  })!;
}

test("a part is trouble only by its own rule", () => {
  expect(partTone(aHealth(), "api")).toBe("g");
  expect(partTone(aHealth({ api: { requests_per_second: 3, error_rate: 0.02, p95_seconds: 0.2, read: true } }), "api")).toBe("r");
  expect(partTone(aHealth({ api: { requests_per_second: 3, error_rate: 0, p95_seconds: 3, read: true } }), "api")).toBe("y");
  // Not measured is not trouble: it is folded with the normal ones, and says so.
  expect(partTone(aHealth({ api: { requests_per_second: 0, error_rate: 0, p95_seconds: 0, read: false } }), "api")).toBe("n");
  // A backup nobody has restored from in a month waits on the operator; one that failed is wrong.
  const old = aHealth();
  old.backups.last_restore_test_at = hoursAgo(24 * 40);
  expect(partTone(old, "backups")).toBe("y");
  old.backups.last_ok = false;
  expect(partTone(old, "backups")).toBe("r");
  // An older core that leaves a part out is read as empty, not as a crash.
  expect(partTone(whole({})!, "jobs")).toBe("g");
});

const APPLICATION: RPApplication = {
  id: "rp-1",
  ca_application_id: "",
  user_id: "u",
  user_email: "dev@example.test",
  org_name: "Жишээ Банк",
  org_register: "6235972",
  contact_name: "Батболд",
  contact_email: "b@example.test",
  contact_phone: "",
  website: "https://example.mn",
  purpose: "",
  callback_hosts: "",
  cert_subject: "",
  note: "",
  status: "PENDING",
  review_note: "",
  reviewed_by: null,
  reviewed_at: null,
  created_at: hoursAgo(2),
};

function open(subject: Subject) {
  const reload = vi.fn(async () => {});
  const value: Attention = { loaded: true, health: aHealth(), open: [subject], normal: [], reload };
  render(
    <AttentionContext.Provider value={value}>
      <AttentionPage />
    </AttentionContext.Provider>,
  );
  return reload;
}

const rp: Subject = { id: "rp-rp-1", kind: "rp", tone: "y", since: APPLICATION.created_at, ref: APPLICATION };

test("an auditor reads an application and is offered no decision", async () => {
  signedInAs({ role: "auditor" });
  open(rp);

  expect(await screen.findByRole("heading", { name: "cp.x.rp" })).toBeTruthy();
  expect(screen.getByText("cp.x.others_decide")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /cp\.x\.approve/ })).toBeNull();
  expect(screen.queryByRole("button", { name: "cp.x.decline" })).toBeNull();
});

test("approving is the one main button, and the list is read again so the next opens", async () => {
  signedInAs({ role: "operator" });
  const reload = open(rp);
  const person = userEvent.setup();

  await person.type(await screen.findByLabelText("cp.x.note_optional"), "Туршилтын орчинд эхэл");
  await person.click(screen.getByRole("button", { name: /cp\.x\.approve/ }));

  await waitFor(() => expect(api.decideRPApplication).toHaveBeenCalledWith("rp-1", "APPROVED", "Туршилтын орчинд эхэл"));
  expect(reload).toHaveBeenCalled();
});

test("declining asks a reason in one popup, and its red button names the action", async () => {
  signedInAs({ role: "superadmin" });
  api.decideRPApplication.mockClear();
  open(rp);
  const person = userEvent.setup();

  await person.click(await screen.findByRole("button", { name: "cp.x.decline" }));
  const dialog = await screen.findByRole("dialog");
  const yes = within(dialog).getByRole("button", { name: "cp.x.decline" });
  expect(yes.hasAttribute("disabled")).toBe(true);
  expect(api.decideRPApplication).not.toHaveBeenCalled();

  await person.type(within(dialog).getByLabelText("cp.x.reason"), "Сертификат буруу");
  await person.click(yes);
  await waitFor(() => expect(api.decideRPApplication).toHaveBeenCalledWith("rp-1", "REJECTED", "Сертификат буруу"));
});

test("a problem nobody here can fix says so plainly, and offers the charts where there are some", async () => {
  signedInAs({ role: "auditor" });
  open({ id: "api", kind: "health", tone: "g", ref: "api" });

  expect(await screen.findByText("cp.x.nothing")).toBeTruthy();
  // No Grafana and no Ops charts in this menu: no button that leads nowhere.
  expect(screen.queryByRole("link", { name: /cp\.x\.open_/ })).toBeNull();
});
