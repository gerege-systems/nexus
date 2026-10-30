/**
 * A merchant's terminals, sub-merchants and settlements in the developer
 * console (src/features/miniapp/dev/{TerminalsTab,SubMerchantsTab,
 * SettlementsTab}, src/features/miniapp/api/miniapp-terminals): who may change the registry
 * follows the module's permissions (manage writes, develop imports, read
 * prints and counts); a spreadsheet goes to the module as it is and its
 * refusal is shown at its rows; the sticker sheet is a GET the reader may
 * make, a POST beyond that; a payout is asked of the account's holder and the
 * terms they agree to are shown; settlements are read only and lead to the
 * statements.
 */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { PayoutLink, PaymentRuleAnswer, Settlement, SubMerchant, Terminal } from "@/features/miniapp/api/miniapp-terminals";
import type { DevApp } from "@/features/miniapp/api/miniapp";
import { APP, refusal } from "./helpers/miniapp";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));

const stub = vi.hoisted(() => ({
  api: {
    terminals: vi.fn(),
    terminal: vi.fn(),
    createTerminal: vi.fn(),
    updateTerminal: vi.fn(),
    batchCsv: vi.fn(),
    stats: vi.fn(),
    printSheet: vi.fn(),
    subMerchants: vi.fn(),
    subMerchant: vi.fn(),
    createSubMerchant: vi.fn(),
    updateSubMerchant: vi.fn(),
    requestPayoutLink: vi.fn(),
    payoutLinks: vi.fn(),
    paymentRule: vi.fn(),
    settlements: vi.fn(),
    settlement: vi.fn(),
  },
  getMe: vi.fn(),
}));
vi.mock("@/features/miniapp/api/miniapp-terminals", async (original) => ({
  ...(await original<typeof import("@/features/miniapp/api/miniapp-terminals")>()),
  miniappTerminalsApi: stub.api,
}));
vi.mock("@/shell/api", () => ({ api: { getMe: stub.getMe }, apiBase: () => "http://localhost:8080/api/v1" }));

import {
  BATCH_TEMPLATE,
  batchIssueRow,
  csvDataRows,
  isAccountNumber,
  settlementsCsv,
  sheetFitsGet,
  subMerchantBody,
  terminalBody,
  validateSubMerchant,
  validateTerminal,
} from "@/features/miniapp/api/miniapp-terminals";
import { TerminalsTab, filterTerminals, printTargets, claimRate } from "@/features/miniapp/dev/terminals-tab";
import { SubMerchantsTab, payoutState, termsText } from "@/features/miniapp/dev/sub-merchants-tab";
import { SettlementsTab, feeText, scheduleText } from "@/features/miniapp/dev/settlements-tab";
import { resetAccess } from "@/shell/access";

const MERCHANT: DevApp = { ...APP, kind: "merchant", entry_url: "", review_status: "approved", status: "active" };
const DEVELOPER = ["miniapp.read", "miniapp.manage", "miniapp.develop"];

const TERMINAL: Terminal = {
  id: "4b8e6c1a-2d3f-4a5b-9c7d-0e1f2a3b4c5d",
  object: "terminal",
  code: "7k2m9x4q3p",
  url: "https://geregeapp.mn/pay/t/7k2m9x4q3p",
  label: "Машин №7",
  location: "СБД, 1-р хороо",
  reference: "vm-7",
  sub_merchant: null,
  status: "active",
  created_at: "2026-10-27T01:00:00Z",
  updated_at: "2026-10-27T01:00:00Z",
};
const OFF: Terminal = {
  ...TERMINAL,
  id: "5c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f",
  code: "abcdefghjk",
  label: "Хуучин касс",
  reference: null,
  status: "disabled",
};

const SUB: SubMerchant = {
  id: "9a7c5e3b-1d2f-4e6a-8b0c-7d9e1f3a5b7c",
  object: "sub_merchant",
  code: "owner-17",
  display_name: "Батаа ХХК",
  legal_name: "",
  reg_no: "6012345",
  status: "active",
  payouts_configured: false,
  payout_account: null,
  payout_linked_at: null,
  created_at: "2026-10-27T01:00:00Z",
  updated_at: "2026-10-27T01:00:00Z",
};

const TERMS = { mn: "Энэ данс руу орсон төлбөрүүдийн буцаалтыг энэ данснаас хасна.", en: "Refunds are taken back from this account." };
const LINK: PayoutLink = {
  id: "11111111-2222-4333-8444-555555555555",
  object: "payout_link",
  sub_merchant: SUB.id,
  status: "pending",
  account_masked: "******3456",
  requested_at: "2026-10-27T02:00:00Z",
  expires_at: "2026-11-03T02:00:00Z",
  decided_at: null,
  terms: TERMS,
};

const RULE = {
  id: "",
  version: 0,
  effective_from: "2026-10-01T00:00:00Z",
  in_effect: true,
  current: false,
  fee_bps: 0,
  fee_fixed: 0,
  fee_min: null,
  fee_max: null,
  refund_fee: false,
  schedule: "weekdays",
  settle_time: "10:00",
  timezone: "Asia/Ulaanbaatar",
  delay_days: 1,
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-01T00:00:00Z",
};

const SETTLEMENT: Settlement = {
  id: "st_aaaaaaaaaaaaaaaaaaaaaaaa",
  object: "settlement",
  status: "paid",
  cutoff: "2026-10-26T16:00:00Z",
  gross: 120_000,
  refunds: 10_000,
  reserve_refunds: 0,
  fee: 1_650,
  net: 108_350,
  holdback: 0,
  released: 0,
  recovered: 0,
  paid: 108_350,
  intent_count: 12,
  destination_masked: "******3456",
  holdback_release_at: null,
  livemode: true,
  created_at: "2026-10-27T02:00:00Z",
  paid_at: "2026-10-27T02:00:05Z",
  refund_count: 1,
  fee_assessed: 1_800,
  fee_returned: 150,
  fee_carried_in: 0,
  fee_carried_out: 0,
  clearing_carried_in: 0,
  clearing_carried_out: 0,
  failure_code: null,
  sub_merchant: SUB.id,
};

function as(permissions: string[]) {
  resetAccess();
  stub.getMe.mockResolvedValue({ id: "dev-1", is_admin: false, permissions });
}

beforeEach(() => {
  vi.clearAllMocks();
  as(DEVELOPER);
  stub.api.terminals.mockResolvedValue({ data: [TERMINAL, OFF] });
  stub.api.subMerchants.mockResolvedValue({ data: [SUB] });
  stub.api.payoutLinks.mockResolvedValue({ data: [] });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// ------------------------------------------------------------- the rules

test("a terminal is checked as the module checks it, and a PATCH carries only what changed", () => {
  expect(validateTerminal({ label: " ", location: "", reference: "", sub_merchant_id: "" })).toEqual({ label: "required" });
  expect(validateTerminal({ label: "x".repeat(61), location: "y".repeat(121), reference: "vm 7", sub_merchant_id: "" })).toEqual({
    label: "too_long",
    location: "too_long",
    reference: "invalid",
  });
  expect(validateTerminal({ label: "Машин №7", location: "", reference: "vm-7:a.b_c", sub_merchant_id: "" })).toEqual({});

  expect(terminalBody({ label: " Машин ", location: "", reference: "", sub_merchant_id: "" })).toEqual({ label: "Машин" });
  expect(terminalBody({ label: "Машин №7", location: "СБД, 1-р хороо", reference: "vm-7", sub_merchant_id: "" }, TERMINAL)).toEqual({});
  // An emptied reference or owner is sent as "" — the module clears it.
  expect(terminalBody({ label: "Машин №8", location: "СБД, 1-р хороо", reference: "", sub_merchant_id: SUB.id }, TERMINAL)).toEqual({
    label: "Машин №8",
    reference: "",
    sub_merchant_id: SUB.id,
  });
});

test("a sub-merchant's code is checked once, on creation, and never sent again", () => {
  expect(validateSubMerchant({ code: "", display_name: "", legal_name: "", reg_no: "" }, true)).toEqual({
    code: "required",
    display_name: "required",
  });
  expect(validateSubMerchant({ code: "owner 17", display_name: "Батаа", legal_name: "", reg_no: "1".repeat(21) }, true)).toEqual({
    code: "invalid",
    reg_no: "too_long",
  });
  expect(validateSubMerchant({ code: "", display_name: "Батаа", legal_name: "", reg_no: "" }, false)).toEqual({});
  expect(subMerchantBody({ code: "owner-17", display_name: "Батаа", legal_name: "", reg_no: "" })).toEqual({
    code: "owner-17",
    display_name: "Батаа",
  });
  expect(subMerchantBody({ code: "changed", display_name: "Батаа ХХК (Хан-Уул)", legal_name: "", reg_no: "6012345" }, SUB)).toEqual({
    display_name: "Батаа ХХК (Хан-Уул)",
  });
});

test("an account is an MN IBAN or ten digits, spaces and dashes aside", () => {
  expect(isAccountNumber("MN12 0098 0000 1234 5678")).toBe(true);
  expect(isAccountNumber("mn12-0098-0000-1234-5678")).toBe(true);
  // Twenty digits after MN is not an MN IBAN, however it is spaced.
  expect(isAccountNumber("MN12 0098 0000 0012 3456 78")).toBe(false);
  expect(isAccountNumber("098 123456 7")).toBe(true);
  expect(isAccountNumber("123456789")).toBe(false);
  expect(isAccountNumber("GB12 0098 0000 1234 5678")).toBe(false);
});

test("a CSV's rows are counted as the module reads them, and a refusal's path names its row", () => {
  expect(csvDataRows(BATCH_TEMPLATE)).toBe(1);
  expect(csvDataRows("﻿label;location\n\nA;x\n;\nB;y\n")).toBe(2);
  // A quoted cell can hold a newline: still one row.
  expect(csvDataRows('label,location\n"A","line one\nline two"\nB,\n')).toBe(2);
  expect(csvDataRows("label\n")).toBe(0);
  expect(batchIssueRow("terminals[3].label")).toEqual({ index: 3, field: "label" });
  expect(batchIssueRow("terminals[0]")).toEqual({ index: 0, field: "" });
  expect(batchIssueRow("terminals")).toBeNull();
});

test("settlements as a CSV: a BOM for Excel, cells quoted when they need it", () => {
  const csv = settlementsCsv([SETTLEMENT], (id) => (id ? "Батаа, ХХК" : "own"));
  expect(csv.startsWith("﻿id,status,")).toBe(true);
  expect(csv).toContain(`${SETTLEMENT.id},paid,`);
  expect(csv).toContain('"Батаа, ХХК",12,120000,10000,1650,108350,108350,******3456\r\n');
});

test("the operator's terms read as words", () => {
  const t = (key: string, vars?: Record<string, string | number>) => (vars ? `${key}${JSON.stringify(vars)}` : key);
  expect(feeText(RULE, t)).toBe("miniapp.settlements.fee_none");
  expect(feeText({ ...RULE, fee_bps: 150, fee_fixed: 0, fee_min: null, fee_max: null }, t)).toBe("1.5%");
  expect(feeText({ ...RULE, fee_bps: 250, fee_fixed: 100, fee_min: 50, fee_max: null }, t)).toMatch(
    /^2\.5% \+ .*100.*, miniapp\.settlements\.fee_min/,
  );
  expect(scheduleText(RULE, t)).toBe(
    'miniapp.settlements.schedule.at{"when":"miniapp.settlements.schedule.weekdays","time":"10:00","delay":1}',
  );
  expect(scheduleText({ ...RULE, schedule: "manual" }, t)).toBe("miniapp.settlements.schedule.manual");
  expect(scheduleText({ ...RULE, schedule: "weekly:fri" }, t)).toContain("miniapp.settlements.day.fri");
});

test("what the list keeps, what the sheet prints, and what a payout reads as", () => {
  expect(filterTerminals([TERMINAL, OFF], "active", "").map((x) => x.id)).toEqual([TERMINAL.id]);
  expect(filterTerminals([TERMINAL, OFF], "all", "VM-7").map((x) => x.id)).toEqual([TERMINAL.id]);
  expect(filterTerminals([TERMINAL, OFF], "all", "abcdef").map((x) => x.id)).toEqual([OFF.id]);
  // No selection is the module's "every active one"; a disabled one chosen is left out and counted.
  expect(printTargets([TERMINAL, OFF], new Set())).toEqual({ ids: undefined, count: 1, skipped: 0 });
  expect(printTargets([TERMINAL, OFF], new Set([TERMINAL.id, OFF.id]))).toEqual({ ids: [TERMINAL.id], count: 1, skipped: 1 });
  expect(claimRate({ intents: 0, claimed: 0 })).toBeNull();
  expect(claimRate({ intents: 3, claimed: 2 })).toBe(67);
  expect(payoutState(SUB, LINK)).toBe("pending");
  expect(payoutState(SUB, { ...LINK, status: "declined" })).toBe("none");
  expect(payoutState({ ...SUB, payouts_configured: true, payout_account: "******3456" }, null)).toBe("approved");
  expect(termsText(LINK, "mn")).toBe(TERMS.mn);
  expect(termsText(LINK, "ru")).toBe(TERMS.en);
});

// -------------------------------------------------------------- the wire

/** The module's own client, not the stub the screens are rendered with. */
async function wire() {
  return (await vi.importActual<typeof import("@/features/miniapp/api/miniapp-terminals")>("@/features/miniapp/api/miniapp-terminals"))
    .miniappTerminalsApi;
}

/** A fetch answer as much as the client reads of one (jsdom's Response cannot carry a Blob). */
function answer(status: number, body: unknown, headers: Record<string, string> = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    json: async () => body,
    text: async () => JSON.stringify(body),
    blob: async () => new Blob([typeof body === "string" ? body : JSON.stringify(body)]),
  };
}

test("the sticker sheet is the reader's GET up to 100 terminals and the manager's POST beyond", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(answer(200, "%PDF-1.7", { "Content-Disposition": 'attachment; filename="terminals-shop-label-40.pdf"' }));
  vi.stubGlobal("fetch", fetch);
  const realApi = await wire();

  const file = await realApi.printSheet(
    APP.id,
    { terminal_ids: [TERMINAL.id], layout: "label-40", locale: "en", crop_marks: false },
    "shop",
  );
  expect(file.filename).toBe("terminals-shop-label-40.pdf");
  const [url, init] = fetch.mock.calls[0];
  expect(String(url)).toMatch(
    new RegExp(
      `/miniapp/dev/apps/${APP.id}/terminals/print-sheet\\?terminal_ids=${TERMINAL.id}&layout=label-40&locale=en&crop_marks=false$`,
    ),
  );
  expect(init.method).toBeUndefined();
  expect(init.credentials).toBe("include");

  const many = Array.from({ length: 101 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`);
  expect(sheetFitsGet(many)).toBe(false);
  await realApi.printSheet(APP.id, { terminal_ids: many, layout: "a4-24", locale: "mn", crop_marks: true });
  const [postUrl, postInit] = fetch.mock.calls[1];
  expect(String(postUrl)).toMatch(/\/terminals\/print-sheet$/);
  expect(postInit.method).toBe("POST");
  expect(JSON.parse(postInit.body as string)).toEqual({ terminal_ids: many, layout: "a4-24", locale: "mn", crop_marks: true });
});

test("a refused sheet is thrown with the module's code, as request() throws", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(answer(409, { error: "no", code: "no_terminals" })));
  const realApi = await wire();
  await expect(realApi.printSheet(APP.id, { layout: "a4-24", locale: "mn", crop_marks: true })).rejects.toMatchObject({
    status: 409,
    code: "no_terminals",
  });
});

test("a spreadsheet goes to the module as it is, as text/csv", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(answer(200, { object: "terminal_batch", data: [], created: 0, existing: 0, failed: 0, skipped: 0 }));
  vi.stubGlobal("fetch", fetch);
  const realApi = await wire();
  await realApi.batchCsv(APP.id, BATCH_TEMPLATE);
  const [url, init] = fetch.mock.calls[0];
  expect(String(url)).toMatch(/\/terminals\/batch$/);
  expect(init.method).toBe("POST");
  expect(new Headers(init.headers).get("Content-Type")).toBe("text/csv");
  expect(init.body).toBe(BATCH_TEMPLATE);
});

// ------------------------------------------------------------- terminals

test("a terminal is listed with its code, owner and status; the URL is one copy away", async () => {
  stub.api.terminals.mockResolvedValue({ data: [{ ...TERMINAL, sub_merchant: SUB.id }, OFF] });
  render(<TerminalsTab app={MERCHANT} manage />);
  expect(await screen.findByText("Машин №7")).toBeDefined();
  expect(screen.getByText("7k2m9x4q3p")).toBeDefined();
  expect(screen.getByText("Батаа ХХК")).toBeDefined();
  expect(screen.getByRole("button", { name: "miniapp.terminals.copy_url_for {label=Машин №7}" })).toBeDefined();
  // Disabled ones are behind their own filter.
  expect(screen.queryByText("Хуучин касс")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "miniapp.terminals.show_disabled" }));
  expect(await screen.findByText("Хуучин касс")).toBeDefined();
});

test("who may do what: a reader prints and counts, a manager adds, a developer imports", async () => {
  as(["miniapp.read"]);
  const { unmount } = render(<TerminalsTab app={MERCHANT} manage={false} />);
  await screen.findByText("Машин №7");
  expect(screen.queryByRole("button", { name: "miniapp.terminals.add" })).toBeNull();
  expect(screen.queryByRole("button", { name: "miniapp.terminals.import" })).toBeNull();
  expect(screen.queryByRole("button", { name: /miniapp.terminals.edit_for/ })).toBeNull();
  expect(screen.getByRole("button", { name: "miniapp.terminals.print_all" })).toBeDefined();
  expect(screen.getByRole("button", { name: "miniapp.terminals.stats_for {label=Машин №7}" })).toBeDefined();
  unmount();

  as(["miniapp.read", "miniapp.manage"]);
  const second = render(<TerminalsTab app={MERCHANT} manage />);
  await screen.findByText("Машин №7");
  expect(screen.getByRole("button", { name: "miniapp.terminals.add" })).toBeDefined();
  expect(screen.queryByRole("button", { name: "miniapp.terminals.import" })).toBeNull();
  expect(await screen.findByText("miniapp.terminals.need_develop")).toBeDefined();
  second.unmount();

  as(DEVELOPER);
  render(<TerminalsTab app={MERCHANT} manage />);
  expect(await screen.findByRole("button", { name: "miniapp.terminals.import" })).toBeDefined();
});

test("a new terminal is registered with only what was filled in", async () => {
  stub.api.createTerminal.mockResolvedValue({
    ...TERMINAL,
    id: "6d2e3f4a-5b6c-4d7e-8f90-a1b2c3d4e5f6",
    code: "q3p7k2m9x4",
    label: "Машин №9",
    reference: null,
  });
  render(<TerminalsTab app={MERCHANT} manage />);
  fireEvent.click(await screen.findByRole("button", { name: "miniapp.terminals.add" }));
  const sheet = await screen.findByRole("dialog");
  fireEvent.change(within(sheet).getByLabelText("miniapp.terminals.field.label"), { target: { value: "Машин №9" } });
  fireEvent.click(within(sheet).getByRole("button", { name: "miniapp.terminals.add" }));
  await waitFor(() => expect(stub.api.createTerminal).toHaveBeenCalledWith(MERCHANT.id, { label: "Машин №9" }));
  expect(await screen.findByText("Машин №9")).toBeDefined();
});

test("a taken reference is said in words, at its field", async () => {
  stub.api.createTerminal.mockRejectedValue(refusal(409, { error: "taken", code: "reference_taken" }));
  render(<TerminalsTab app={MERCHANT} manage />);
  fireEvent.click(await screen.findByRole("button", { name: "miniapp.terminals.add" }));
  const sheet = await screen.findByRole("dialog");
  fireEvent.change(within(sheet).getByLabelText("miniapp.terminals.field.label"), { target: { value: "Машин №7" } });
  fireEvent.change(within(sheet).getByLabelText("miniapp.terminals.field.reference"), { target: { value: "vm-7" } });
  fireEvent.click(within(sheet).getByRole("button", { name: "miniapp.terminals.add" }));
  expect(await within(sheet).findByText("miniapp.terminals.refusal.reference_taken")).toBeDefined();
});

test("disabling asks first and says what it stops", async () => {
  stub.api.updateTerminal.mockResolvedValue({ ...TERMINAL, status: "disabled" });
  render(<TerminalsTab app={MERCHANT} manage />);
  fireEvent.click(await screen.findByRole("button", { name: "miniapp.terminals.disable_for {label=Машин №7}" }));
  const sheet = await screen.findByRole("dialog");
  expect(within(sheet).getByText("miniapp.terminals.disable_body")).toBeDefined();
  fireEvent.click(within(sheet).getByRole("button", { name: "miniapp.terminals.disable" }));
  await waitFor(() => expect(stub.api.updateTerminal).toHaveBeenCalledWith(MERCHANT.id, TERMINAL.id, { status: "disabled" }));
});

test("a refused batch shows each problem at its row and writes nothing; an accepted one answers row by row", async () => {
  stub.api.batchCsv.mockRejectedValueOnce(
    refusal(400, { error: "validation", code: "validation_error", details: [{ path: "terminals[1].label", message: "Нэр 1–60 тэмдэгт" }] }),
  );
  render(<TerminalsTab app={MERCHANT} manage />);
  fireEvent.click(await screen.findByRole("button", { name: "miniapp.terminals.import" }));
  const sheet = await screen.findByRole("dialog");
  const csv = "label,reference\nМашин №1,vm-1\n,vm-2\n";
  fireEvent.change(within(sheet).getByLabelText("miniapp.terminals.batch.csv"), { target: { value: csv } });
  fireEvent.click(within(sheet).getByRole("button", { name: "miniapp.terminals.batch.send {count=2}" }));
  await waitFor(() => expect(stub.api.batchCsv).toHaveBeenCalledWith(MERCHANT.id, csv));
  expect(await within(sheet).findByText(/miniapp.terminals.batch.issue_row \{row=2 line=3 field=label\}: Нэр 1–60 тэмдэгт/)).toBeDefined();
  expect(within(sheet).getByText("miniapp.terminals.batch.refused {count=1}")).toBeDefined();

  stub.api.batchCsv.mockResolvedValueOnce({
    object: "terminal_batch",
    data: [
      { index: 0, status: "existing", terminal: TERMINAL },
      { index: 1, status: "failed", terminal: null, error: { code: "invalid_sub_merchant", error: "…" } },
    ],
    created: 0,
    existing: 1,
    failed: 1,
    skipped: 0,
  });
  fireEvent.change(within(sheet).getByLabelText("miniapp.terminals.batch.csv"), {
    target: { value: "label,reference\nМашин №7,vm-7\nМашин №8,vm-8\n" },
  });
  fireEvent.click(within(sheet).getByRole("button", { name: "miniapp.terminals.batch.send {count=2}" }));
  expect(await within(sheet).findByText("miniapp.terminals.batch.result {created=0 existing=1 failed=1 skipped=0}")).toBeDefined();
  expect(within(sheet).getByText("miniapp.terminals.refusal.invalid_sub_merchant")).toBeDefined();
  // The list is read again with whatever was written.
  await waitFor(() => expect(stub.api.terminals).toHaveBeenCalledTimes(2));
});

test("printing the chosen terminals downloads the PDF with the layout picked", async () => {
  stub.api.printSheet.mockResolvedValue({ blob: new Blob(["%PDF"]), filename: "terminals-shop-tent-a6.pdf" });
  const created = vi.fn(() => "blob:x");
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: created, revokeObjectURL: vi.fn() }));
  as(["miniapp.read"]);
  render(<TerminalsTab app={MERCHANT} manage={false} />);
  fireEvent.click(await screen.findByRole("checkbox", { name: "miniapp.terminals.select_for {label=Машин №7}" }));
  fireEvent.click(screen.getByRole("button", { name: "miniapp.terminals.print_selected {count=1}" }));
  const sheet = await screen.findByRole("dialog");
  fireEvent.click(within(sheet).getByRole("radio", { name: /miniapp.terminals.print.layout_tent_a6$/ }));
  fireEvent.click(within(sheet).getByRole("button", { name: "miniapp.terminals.print.download" }));
  await waitFor(() =>
    expect(stub.api.printSheet).toHaveBeenCalledWith(
      MERCHANT.id,
      { terminal_ids: [TERMINAL.id], layout: "tent-a6", locale: "mn", crop_marks: true },
      MERCHANT.slug,
    ),
  );
  await waitFor(() => expect(created).toHaveBeenCalled());
});

test("a terminal's numbers: scans against baskets, what was paid, and the basket open now", async () => {
  stub.api.stats.mockResolvedValue({
    object: "terminal_stats",
    terminal: TERMINAL,
    from: "2026-09-28",
    to: "2026-10-27",
    timezone: "Asia/Ulaanbaatar",
    environment: "live",
    currency: "MNT",
    totals: { intents: 4, claimed: 3, payments: { succeeded: 2, expired: 2 }, captured_amount: 9_000, refunded_amount: 0 },
    days: [
      { date: "2026-10-26", intents: 0, claimed: 0, payments: {}, captured_amount: 0, refunded_amount: 0 },
      { date: "2026-10-27", intents: 4, claimed: 3, payments: { succeeded: 2 }, captured_amount: 9_000, refunded_amount: 0 },
    ],
    last_payment: {
      id: "pi_AAAAAAAAAAAAAAAAAAAAAAAA",
      amount: 4_500,
      currency: "MNT",
      status: "succeeded",
      confirmed_at: "2026-10-27T03:00:00Z",
    },
    open_intent: null,
  });
  render(<TerminalsTab app={MERCHANT} manage />);
  fireEvent.click(await screen.findByRole("button", { name: "miniapp.terminals.stats_for {label=Машин №7}" }));
  const sheet = await screen.findByRole("dialog");
  expect(await within(sheet).findByText("3 · 75%")).toBeDefined();
  expect(within(sheet).getByText("2026-10-27")).toBeDefined();
  expect(within(sheet).queryByText("2026-10-26")).toBeNull();
  expect(within(sheet).getByText("miniapp.terminals.stats.none_open")).toBeDefined();
  expect(within(sheet).getByRole("link").getAttribute("href")).toBe("/apps/miniapp/payments?env=live&pi=pi_AAAAAAAAAAAAAAAAAAAAAAAA");
  expect(stub.api.stats).toHaveBeenCalledWith(MERCHANT.id, TERMINAL.id, expect.objectContaining({ environment: "live" }));
});

test("a deployment without the registry says what is off, an older module says not yet", async () => {
  stub.api.terminals.mockRejectedValueOnce(refusal(503, { error: "off", code: "pay_url_unavailable" }));
  const { unmount } = render(<TerminalsTab app={MERCHANT} manage />);
  expect(await screen.findByText("miniapp.registry.unavailable_title")).toBeDefined();
  unmount();
  stub.api.terminals.mockRejectedValueOnce(refusal(404, { error: "not found" }));
  render(<TerminalsTab app={MERCHANT} manage />);
  expect(await screen.findByText("miniapp.state.unsupported_title")).toBeDefined();
});

// --------------------------------------------------------- sub-merchants

test("a sub-merchant waiting on its holder reads «pending»; an approved one shows the masked account", async () => {
  stub.api.subMerchants.mockResolvedValue({
    data: [
      SUB,
      {
        ...SUB,
        id: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
        code: "owner-18",
        display_name: "Сараа",
        payouts_configured: true,
        payout_account: "******9876",
      },
    ],
  });
  stub.api.payoutLinks.mockResolvedValue({ data: [LINK] });
  render(<SubMerchantsTab app={MERCHANT} manage />);
  expect(await screen.findByText("Батаа ХХК")).toBeDefined();
  expect(await screen.findByText("miniapp.subs.payout.pending")).toBeDefined();
  expect(screen.getByText("******9876")).toBeDefined();
  // Only the one without a payout was looked up.
  expect(stub.api.payoutLinks).toHaveBeenCalledTimes(1);
  expect(stub.api.payoutLinks).toHaveBeenCalledWith(MERCHANT.id, SUB.id);
});

test("a payout is asked of the account's holder, and the terms they agree to are shown with the answer", async () => {
  stub.api.requestPayoutLink.mockResolvedValue(LINK);
  render(<SubMerchantsTab app={MERCHANT} manage />);
  fireEvent.click(await screen.findByRole("button", { name: "miniapp.subs.link_for {name=Батаа ХХК}" }));
  const sheet = await screen.findByRole("dialog");
  // Not an account: refused here, nobody is asked.
  fireEvent.change(within(sheet).getByLabelText("miniapp.subs.link_account"), { target: { value: "12345" } });
  fireEvent.click(within(sheet).getByRole("button", { name: "miniapp.subs.link_send" }));
  expect(await within(sheet).findByText("miniapp.subs.link_error_account")).toBeDefined();
  expect(stub.api.requestPayoutLink).not.toHaveBeenCalled();

  fireEvent.change(within(sheet).getByLabelText("miniapp.subs.link_account"), { target: { value: "MN12 0098 0000 1234 5678" } });
  fireEvent.click(within(sheet).getByRole("button", { name: "miniapp.subs.link_send" }));
  await waitFor(() => expect(stub.api.requestPayoutLink).toHaveBeenCalledWith(MERCHANT.id, SUB.id, "MN12 0098 0000 1234 5678"));
  expect(await within(sheet).findByText(TERMS.mn)).toBeDefined();
  expect(within(sheet).getByText("miniapp.subs.link_state.pending")).toBeDefined();
});

test("an account nobody can approve is said in words", async () => {
  stub.api.requestPayoutLink.mockRejectedValue(refusal(422, { error: "…", code: "no_admin" }));
  render(<SubMerchantsTab app={MERCHANT} manage />);
  fireEvent.click(await screen.findByRole("button", { name: "miniapp.subs.link_for {name=Батаа ХХК}" }));
  const sheet = await screen.findByRole("dialog");
  fireEvent.change(within(sheet).getByLabelText("miniapp.subs.link_account"), { target: { value: "0098123456" } });
  fireEvent.click(within(sheet).getByRole("button", { name: "miniapp.subs.link_send" }));
  expect(await within(sheet).findByText("miniapp.subs.refusal.no_admin")).toBeDefined();
});

test("a sub-merchant is registered by its code; editing never sends the code again", async () => {
  stub.api.createSubMerchant.mockResolvedValue({
    ...SUB,
    id: "b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e",
    code: "owner-19",
    display_name: "Дорж",
  });
  stub.api.updateSubMerchant.mockResolvedValue({ ...SUB, display_name: "Батаа ХХК (Хан-Уул)" });
  render(<SubMerchantsTab app={MERCHANT} manage />);
  fireEvent.click(await screen.findByRole("button", { name: "miniapp.subs.add" }));
  let sheet = await screen.findByRole("dialog");
  fireEvent.change(within(sheet).getByLabelText("miniapp.subs.field.code"), { target: { value: "owner-19" } });
  fireEvent.change(within(sheet).getByLabelText("miniapp.subs.field.display_name"), { target: { value: "Дорж" } });
  fireEvent.click(within(sheet).getByRole("button", { name: "miniapp.subs.add" }));
  await waitFor(() => expect(stub.api.createSubMerchant).toHaveBeenCalledWith(MERCHANT.id, { code: "owner-19", display_name: "Дорж" }));
  expect(await screen.findByText("Дорж")).toBeDefined();

  fireEvent.click(screen.getByRole("button", { name: "miniapp.subs.edit_for {name=Батаа ХХК}" }));
  sheet = await screen.findByRole("dialog");
  expect((within(sheet).getByLabelText("miniapp.subs.field.code") as HTMLInputElement).disabled).toBe(true);
  fireEvent.change(within(sheet).getByLabelText("miniapp.subs.field.display_name"), { target: { value: "Батаа ХХК (Хан-Уул)" } });
  fireEvent.click(within(sheet).getByRole("button", { name: "miniapp.subs.save" }));
  await waitFor(() =>
    expect(stub.api.updateSubMerchant).toHaveBeenCalledWith(MERCHANT.id, SUB.id, { display_name: "Батаа ХХК (Хан-Уул)" }),
  );
});

test("a reader sees the owners and their history, and nothing that changes them", async () => {
  as(["miniapp.read"]);
  stub.api.payoutLinks.mockResolvedValue({ data: [{ ...LINK, status: "approved", decided_at: "2026-10-27T03:00:00Z" }] });
  render(<SubMerchantsTab app={MERCHANT} manage={false} />);
  await screen.findByText("Батаа ХХК");
  expect(screen.queryByRole("button", { name: "miniapp.subs.add" })).toBeNull();
  expect(screen.queryByRole("button", { name: /miniapp.subs.link_for/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "miniapp.subs.history_for {name=Батаа ХХК}" }));
  const sheet = await screen.findByRole("dialog");
  expect(await within(sheet).findByText("miniapp.subs.link_state.approved")).toBeDefined();
  expect(within(sheet).getByText(TERMS.mn)).toBeDefined();
});

// ----------------------------------------------------------- settlements

const RULES: PaymentRuleAnswer = {
  current: null,
  upcoming: [],
  default: RULE,
  settlements_enabled: true,
  settlement_since: "2026-10-20T00:00:00Z",
};

test("settlements: the operator's terms read only, every run listed, and the way to the statements", async () => {
  stub.api.paymentRule.mockResolvedValue({ ...RULES, current: { ...RULE, id: "r1", version: 2, current: true, fee_bps: 150 } });
  stub.api.settlements.mockResolvedValue({ items: [SETTLEMENT], next_cursor: null, has_more: false });
  stub.api.settlement.mockResolvedValue({
    ...SETTLEMENT,
    intents: [{ id: "pi_BBBBBBBBBBBBBBBBBBBBBBBB", amount: 10_000, fee: 150, reference: "order-1", confirmed_at: "2026-10-26T03:00:00Z" }],
    refund_items: [],
    truncated: false,
  });
  render(<SettlementsTab app={MERCHANT} manage />);
  expect(await screen.findByText("miniapp.settlements.rule_current {version=2}")).toBeDefined();
  expect(screen.getByText("1.5%")).toBeDefined();
  expect(screen.getByRole("link", { name: /miniapp.settlements.open_statements/ }).getAttribute("href")).toBe(
    "/apps/miniapp/payments/statements",
  );
  expect(screen.getByRole("link", { name: /miniapp.settlements.open_payments/ }).getAttribute("href")).toBe("/apps/miniapp/payments");
  // Nothing here changes a settlement: that is the operator's.
  expect(screen.queryByRole("button", { name: /retry|settle_now|void_/i })).toBeNull();
  expect(await screen.findByText("Батаа ХХК")).toBeDefined();

  fireEvent.click(screen.getByRole("button", { name: `miniapp.settlements.open_for {id=${SETTLEMENT.id}}` }));
  const sheet = await screen.findByRole("dialog");
  const link = await within(sheet).findByRole("link", { name: /pi_BBBBBBBBBBBBBBBBBBBBBBBB/ });
  expect(link.getAttribute("href")).toBe("/apps/miniapp/payments?env=live&pi=pi_BBBBBBBBBBBBBBBBBBBBBBBB");
});

test("an app with settlements off says where its money goes instead", async () => {
  stub.api.paymentRule.mockResolvedValue({ ...RULES, settlements_enabled: false, settlement_since: null });
  stub.api.settlements.mockResolvedValue({ items: [], next_cursor: null, has_more: false });
  render(<SettlementsTab app={MERCHANT} manage={false} />);
  expect(await screen.findByText("miniapp.settlements.off_title")).toBeDefined();
  expect(screen.getByText("miniapp.settlements.rule_default")).toBeDefined();
  expect(await screen.findByText("miniapp.settlements.empty_off")).toBeDefined();
});

test("a status filter asks the module for that status, and more is a cursor away", async () => {
  stub.api.paymentRule.mockResolvedValue(RULES);
  stub.api.settlements.mockResolvedValueOnce({ items: [SETTLEMENT], next_cursor: SETTLEMENT.id, has_more: true });
  stub.api.settlements.mockResolvedValue({ items: [], next_cursor: null, has_more: false });
  render(<SettlementsTab app={MERCHANT} manage />);
  fireEvent.click(await screen.findByRole("button", { name: "miniapp.action.load_more" }));
  await waitFor(() =>
    expect(stub.api.settlements).toHaveBeenCalledWith(MERCHANT.id, { status: undefined, cursor: SETTLEMENT.id, limit: 20 }),
  );
  fireEvent.click(screen.getByRole("button", { name: "miniapp.settlements.status.failed" }));
  await waitFor(() => expect(stub.api.settlements).toHaveBeenCalledWith(MERCHANT.id, { status: "failed", cursor: undefined, limit: 20 }));
});

test("no settlement store is said as such, not as mini apps being off", async () => {
  stub.api.paymentRule.mockRejectedValue(refusal(503, { error: "…", code: "settlements_unavailable" }));
  stub.api.settlements.mockRejectedValue(refusal(503, { error: "…", code: "settlements_unavailable" }));
  render(<SettlementsTab app={MERCHANT} manage />);
  expect(await screen.findByText("miniapp.settlements.refusal.unavailable")).toBeDefined();
});
