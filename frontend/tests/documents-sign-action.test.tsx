/**
 * Signing a document from the documents list: the SignatureDialog.
 *
 * E-ID signing is a request pushed to the citizen's device and an approval
 * waited for. Asserted: the right call with the right
 * document, a visible busy state while it is out, and an outcome — success to
 * the caller, failure both in the dialog and to the caller.
 */

import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({
  profile: vi.fn(),
  startEIDSignature: vi.fn(),
  pollEIDSignature: vi.fn(),
}));

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("@/shared/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api")>()),
  api,
}));

import { SignatureDialog, type DocumentRecord } from "@/components/documents/shared";

const DOC = { id: "doc-1", title: "Түрээсийн гэрээ", status: "PENDING_APPROVAL" } as unknown as DocumentRecord;

function open() {
  const props = { onClose: vi.fn(), onDone: vi.fn(), onError: vi.fn() };
  render(<SignatureDialog doc={DOC} {...props} />);
  return props;
}

beforeEach(() => {
  api.profile.mockResolvedValue({ identities: [] });
});

const regField = () => screen.getByLabelText(/documents\.field\.reg_number/);

test("E-ID: the request is pushed for this document, the code is shown, approval completes it", async () => {
  api.startEIDSignature.mockResolvedValue({
    session_id: "sess-9",
    verification_code: "7310",
    display_text: "Түрээсийн гэрээ",
    expires_at: new Date(Date.now() + 120_000).toISOString(),
  });
  let approve: (value: unknown) => void = () => {};
  api.pollEIDSignature.mockImplementation(() => new Promise((resolve) => (approve = resolve)));
  const person = userEvent.setup();
  const props = open();

  await person.type(regField(), "УБ99010111");
  await person.click(screen.getByRole("button", { name: "documents.action.request_approval" }));

  expect(await screen.findByText("7310")).toBeTruthy();
  expect(api.startEIDSignature).toHaveBeenCalledWith("doc-1", "УБ99010111");
  await waitFor(() => expect(api.pollEIDSignature).toHaveBeenCalledWith("doc-1", "sess-9", expect.any(AbortSignal)));
  expect(props.onDone).not.toHaveBeenCalled();

  approve({ state: "COMPLETE" });

  await waitFor(() =>
    expect(props.onDone).toHaveBeenCalledWith("documents.message.sign_success {title=Түрээсийн гэрээ method=E-ID}"),
  );
  expect(props.onError).not.toHaveBeenCalled();
});

test("the submit button says it is signing while the request is out", async () => {
  let finish: (value: unknown) => void = () => {};
  api.startEIDSignature.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
  const person = userEvent.setup();
  open();

  await person.type(regField(), "УБ99010111");
  await person.click(screen.getByRole("button", { name: "documents.action.request_approval" }));

  const busy = await screen.findByRole("button", { name: /documents\.message\.signing/ });
  expect(busy.getAttribute("aria-busy") === "true" || busy.getAttribute("aria-disabled") === "true" || (busy as HTMLButtonElement).disabled).toBe(true);
  finish({ session_id: "s", verification_code: "1", display_text: "", expires_at: new Date(Date.now() + 60_000).toISOString() });
  api.pollEIDSignature.mockImplementation(() => new Promise(() => {}));
});

test("a refused start is shown in the dialog and told to the caller", async () => {
  api.startEIDSignature.mockRejectedValue(Object.assign(new Error("document is not pending"), { status: 409 }));
  const person = userEvent.setup();
  const props = open();

  await person.type(regField(), "УБ99010111");
  await person.click(screen.getByRole("button", { name: "documents.action.request_approval" }));

  await waitFor(() => expect(props.onError).toHaveBeenCalledWith("base.error.conflict"));
  expect((await screen.findByRole("alert")).textContent).toContain("base.error.conflict");
  expect(props.onDone).not.toHaveBeenCalled();
});

test("a refusal on the citizen's device ends the wait with that refusal", async () => {
  api.startEIDSignature.mockResolvedValue({
    session_id: "sess-9",
    verification_code: "7310",
    display_text: "",
    expires_at: new Date(Date.now() + 120_000).toISOString(),
  });
  api.pollEIDSignature.mockResolvedValue({ state: "REFUSED" });
  const person = userEvent.setup();
  const props = open();

  await person.type(regField(), "УБ99010111");
  await person.click(screen.getByRole("button", { name: "documents.action.request_approval" }));

  await waitFor(() => expect(props.onError).toHaveBeenCalledWith("documents.message.approval_refused"));
  expect(props.onDone).not.toHaveBeenCalled();
});
