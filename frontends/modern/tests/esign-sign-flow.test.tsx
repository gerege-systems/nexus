/**
 * A citizen signing a PDF with Gerege ID: pick → confirm on the phone → done.
 *
 * The steps are states of one conversation with a device, so what is asserted
 * is which state the screen is in after each answer from the server — and that
 * a refusal or an error ends in words, not in a spinner.
 */

import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const esign = vi.hoisted(() => ({
  organizations: vi.fn(async () => []),
  signFile: vi.fn(),
  session: vi.fn(),
  cancelSession: vi.fn(async () => ({})),
  downloadSigned: vi.fn(),
  connectors: vi.fn(async () => []),
  saveToConnector: vi.fn(),
}));

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("@/features/esign/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/esign/api")>()),
  esign,
}));

import { EsignApiError, type SignSession } from "@/features/esign/api";
import EidSignView from "@/features/esign/eid-sign-view";

const SESSION = {
  session_id: "s-1",
  filename: "гэрээ.pdf",
  state: "pending",
  verification_code: "4821",
} as unknown as SignSession;

const pdf = () => new File(["%PDF-1.7"], "гэрээ.pdf", { type: "application/pdf" });

/** Which of the three steps the stepper marks as current. */
const currentStep = () => document.querySelector('[aria-current="step"]')?.textContent ?? "";

beforeEach(() => {
  esign.organizations.mockResolvedValue([]);
});

test("a signature walks pick → confirm → done", async () => {
  let upload: (session: SignSession) => void = () => {};
  esign.signFile.mockImplementation(() => new Promise((resolve) => (upload = resolve)));
  let answer: (session: SignSession) => void = () => {};
  esign.session.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
  const onSigned = vi.fn();
  const person = userEvent.setup();
  render(<EidSignView onSigned={onSigned} />);

  expect(currentStep()).toContain("esign.step.pick");

  await person.upload(screen.getByLabelText("esign.action.pick_pdf", { selector: "input" }), pdf());
  // As e-ID's demo: the file is chosen, then signed with the button.
  await person.click(screen.getByRole("button", { name: /^esign\.action\.sign_document/ }));

  // Uploading: on the confirm step already, and saying so.
  expect(await screen.findByText("esign.message.uploading")).toBeTruthy();
  expect(currentStep()).toContain("esign.step.confirm");
  // A visible stamp placed by the signer's turn, the verification page last, push.
  expect(esign.signFile).toHaveBeenCalledWith(expect.any(File), undefined, undefined, {
    appearance: "auto",
    verifyPageFirst: false,
    web2app: false,
    marks: [],
  });

  // Waiting on the phone: the code to compare is on screen.
  upload(SESSION);
  expect(await screen.findByRole("heading", { name: "esign.view.confirm_on_phone" })).toBeTruthy();
  // One box per digit; read together they are the code the phone shows.
  expect(screen.getByText("esign.field.verification_code")).toBeTruthy();
  expect(document.body.textContent).toContain("4821");
  expect(currentStep()).toContain("esign.step.confirm");
  expect(onSigned).not.toHaveBeenCalled();

  // The phone said yes.
  answer({ ...SESSION, state: "completed" } as SignSession);
  expect(await screen.findByRole("heading", { name: "esign.message.sign_success" })).toBeTruthy();
  expect(currentStep()).toContain("esign.step.done");
  expect(onSigned).toHaveBeenCalledTimes(1);
});

test("a refusal on the phone ends in the refusal, back on the first step", async () => {
  esign.signFile.mockResolvedValue(SESSION);
  esign.session.mockResolvedValue({ ...SESSION, state: "rejected" } as SignSession);
  const onSigned = vi.fn();
  const person = userEvent.setup();
  render(<EidSignView onSigned={onSigned} />);

  await person.upload(screen.getByLabelText("esign.action.pick_pdf", { selector: "input" }), pdf());
  // As e-ID's demo: the file is chosen, then signed with the button.
  await person.click(screen.getByRole("button", { name: /^esign\.action\.sign_document/ }));

  expect((await screen.findByRole("alert")).textContent).toContain("esign.message.sign_rejected");
  expect(currentStep()).toContain("esign.step.pick");
  expect(onSigned).not.toHaveBeenCalled();
});

test("a failed start shows the platform's own wording for the error", async () => {
  esign.signFile.mockRejectedValue(new EsignApiError("Payload Too Large", "UNKNOWN", 413, "esign.message.sign_failed"));
  const person = userEvent.setup();
  render(<EidSignView />);

  await person.upload(screen.getByLabelText("esign.action.pick_pdf", { selector: "input" }), pdf());
  // As e-ID's demo: the file is chosen, then signed with the button.
  await person.click(screen.getByRole("button", { name: /^esign\.action\.sign_document/ }));

  expect((await screen.findByRole("alert")).textContent).toContain("esign.message.sign_failed");
  expect(screen.getByRole("button", { name: "base.action.retry" })).toBeTruthy();
});

test("an account that cannot say who signs is asked, and the file is kept", async () => {
  esign.signFile.mockRejectedValueOnce(new EsignApiError("no signer", "NO_SIGNER_IDENTITY", 422)).mockResolvedValueOnce(SESSION);
  esign.session.mockImplementation(() => new Promise(() => {}));
  const person = userEvent.setup();
  render(<EidSignView />);

  await person.upload(screen.getByLabelText("esign.action.pick_pdf", { selector: "input" }), pdf());
  // As e-ID's demo: the file is chosen, then signed with the button.
  await person.click(screen.getByRole("button", { name: /^esign\.action\.sign_document/ }));

  const field = await screen.findByLabelText(/esign\.field\.signer_id/);
  await person.type(field, "уб99010111");
  await person.click(screen.getByRole("button", { name: "esign.action.continue_signing" }));

  await waitFor(() => expect(esign.signFile).toHaveBeenLastCalledWith(expect.any(File), undefined, "УБ99010111", expect.anything()));
  expect(await screen.findByRole("heading", { name: "esign.view.confirm_on_phone" })).toBeTruthy();
});

test("a file that is not a PDF is refused before anything is uploaded", async () => {
  const person = userEvent.setup({ applyAccept: false });
  render(<EidSignView />);

  await person.upload(
    screen.getByLabelText("esign.action.pick_pdf", { selector: "input" }),
    new File(["x"], "photo.png", { type: "image/png" }),
  );

  expect((await screen.findByRole("alert")).textContent).toContain("esign.message.not_a_pdf");
  expect(esign.signFile).not.toHaveBeenCalled();
});

test("a verified signature waiting on e-ID's stamp says so, then completes", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    esign.signFile.mockResolvedValue(SESSION);
    esign.session
      .mockResolvedValueOnce({ ...SESSION, state: "stamping" } as SignSession)
      .mockResolvedValueOnce({ ...SESSION, state: "completed" } as SignSession);
    const onSigned = vi.fn();
    const person = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<EidSignView onSigned={onSigned} />);

    await person.upload(screen.getByLabelText("esign.action.pick_pdf", { selector: "input" }), pdf());
    // As e-ID's demo: the file is chosen, then signed with the button.
    await person.click(screen.getByRole("button", { name: /^esign\.action\.sign_document/ }));

    // PIN2 is in: the document is being signed — no failure, and no outage
    // note until the stamp has taken long (30 s).
    expect(await screen.findByRole("heading", { name: "esign.view.stamping" })).toBeTruthy();
    expect(screen.queryByText("esign.message.stamping")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(currentStep()).toContain("esign.step.confirm");
    expect(onSigned).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(5000);
    expect(await screen.findByRole("heading", { name: "esign.message.sign_success" })).toBeTruthy();
    expect(onSigned).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});

test("a stamp that never came is named as such", async () => {
  esign.signFile.mockResolvedValue(SESSION);
  esign.session.mockResolvedValue({
    ...SESSION,
    state: "failed",
    failure_reason: "stamp_unavailable",
  } as SignSession);
  const person = userEvent.setup();
  render(<EidSignView />);

  await person.upload(screen.getByLabelText("esign.action.pick_pdf", { selector: "input" }), pdf());
  // As e-ID's demo: the file is chosen, then signed with the button.
  await person.click(screen.getByRole("button", { name: /^esign\.action\.sign_document/ }));

  expect((await screen.findByRole("alert")).textContent).toContain("esign.message.stamp_unavailable");
});
