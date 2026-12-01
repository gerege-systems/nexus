/**
 * The console's shared rules — one timestamp format, the dialog's backdrop
 * rule — and the account menu it borrows from the product.
 *
 * They are shared, so a mistake in one of them is a mistake on every screen at
 * once — which is also why they are worth their own tests rather than being
 * asserted incidentally through a page.
 */

import { expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/shared/i18n", () => import("../helpers/i18n"));

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { dayKey, formatMoment, formatNumber, setFormats } from "@/shared/datetime";
import { keepTypedInput } from "@/shared/dialog";
import { ThemeProvider } from "@/shell/theme";
import UserMenu from "@/shell/user-menu";

test("a moment nobody recorded is blank, not the epoch", () => {
  // Every table here passes a nullable timestamp straight in. `new Date(null)`
  // is 1 January 1970, which is a date, and a date is what a reader believes.
  for (const nothing of [null, undefined, ""]) {
    expect(formatMoment(nothing)).toBe("");
  }
  expect(formatMoment("not a date")).toBe("");
});

test("a moment is written in one format, in Ulaanbaatar time", () => {
  // 02:00 UTC is 10:00 the same morning in Ulaanbaatar (UTC+8, no DST). The
  // assertion is on the exact string on purpose: the format is the contract —
  // sortable by default, identical in all seven languages, and the same for an
  // operator whose laptop is set to another zone.
  expect(formatMoment("2026-08-29T02:00:00Z")).toBe("2026.08.29 10:00");
  // Across midnight UTC, so the date rolls forward and not just the clock.
  expect(formatMoment("2026-08-29T20:30:00Z")).toBe("2026.08.30 04:30");
  // Midnight reads 00:00, never 24:00.
  expect(formatMoment("2026-08-29T16:00:00Z")).toBe("2026.08.30 00:00");
});

test("the reader's formats: day first, a 12-hour clock, comma thousands", () => {
  setFormats({ date: "dmy", time: "12", num: "comma" });
  expect(formatMoment("2026-08-29T06:05:00Z")).toBe("29.08.2026 2:05 ҮХ");
  expect(formatMoment("2026-08-29T16:00:00Z")).toBe("30.08.2026 12:00 ҮӨ");
  expect(formatNumber(1234567)).toBe("1,234,567");
  setFormats({});
  // The default groups with no-break spaces, and a day's key never changes.
  expect(formatNumber(1234567)).toBe("1\u00a0234\u00a0567");
  expect(dayKey("2026-08-29T20:30:00Z")).toBe("2026-08-30");
});

test("the avatar is two letters, and the name is not cut in half", async () => {
  render(
    <ThemeProvider>
      <UserMenu user={{ name: "Мөнх Оператор", email: "me@example.test" }} onLogout={() => {}} links={[]} subtitle="cp.role.superadmin" />
    </ThemeProvider>,
  );

  // One initial is the same letter for most of a Mongolian directory.
  // The library's Avatar draws its fallback initials a tick after mount
  // (Radix waits for the image to fail), so the letters are awaited.
  const button = screen.getByRole("button");
  expect(await within(button).findByText("МО")).toBeTruthy();
  expect(within(button).getByText("Мөнх Оператор")).toBeTruthy();
});

test("a one-word name still fills both letters", async () => {
  render(
    <ThemeProvider>
      <UserMenu user={{ name: "Болд", email: "b@example.test" }} onLogout={() => {}} links={[]} />
    </ThemeProvider>,
  );

  expect(await within(screen.getByRole("button")).findByText("БО")).toBeTruthy();
});

test("a dialog closes on Escape", async () => {
  // Escape is not a stray gesture — it is the one every dialog on the web
  // answers to. Without it a keyboard operator has no way to tell that the
  // dialog is closable at all.
  const close = vi.fn();
  const person = userEvent.setup();
  render(
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent {...keepTypedInput()} aria-describedby={undefined}>
        <DialogTitle>cp.action.new_tenant</DialogTitle>
        <button type="button">cp.action.save</button>
      </DialogContent>
    </Dialog>,
  );

  await person.keyboard("{Escape}");

  expect(close).toHaveBeenCalledTimes(1);
});

test("a click outside dismisses an empty dialog and spares one being filled in", async () => {
  // The backdrop is the case the old component was right to be careful about:
  // a stray click must not throw away typed input. So it dismisses only while
  // there is nothing to lose.
  const close = vi.fn();
  const person = userEvent.setup();
  render(
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent {...keepTypedInput()} aria-describedby={undefined}>
        <DialogTitle>cp.action.new_tenant</DialogTitle>
        <input aria-label="cp.field.name" defaultValue="" />
      </DialogContent>
    </Dialog>,
  );
  // The design system's dialog is portalled: its overlay is the backdrop.
  const backdrop = document.querySelector('[data-slot="dialog-overlay"]') as HTMLElement;

  await person.click(backdrop);
  expect(close).toHaveBeenCalledTimes(1);

  await person.type(screen.getByLabelText("cp.field.name"), "Гэрэгэ");
  await person.click(backdrop);

  expect(close).toHaveBeenCalledTimes(1);
});

test("a dialog that may not be dismissed ignores Escape and the backdrop", async () => {
  // The signing conversation with a citizen's device: nothing but its own
  // buttons may end it.
  const close = vi.fn();
  const person = userEvent.setup();
  render(
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent {...keepTypedInput({ dismissible: false })} aria-describedby={undefined}>
        <DialogTitle>documents.action.sign</DialogTitle>
        <button type="button">base.action.cancel</button>
      </DialogContent>
    </Dialog>,
  );

  await person.keyboard("{Escape}");
  await person.click(document.querySelector('[data-slot="dialog-overlay"]') as HTMLElement);

  expect(close).not.toHaveBeenCalled();
  expect(screen.getByRole("dialog", { name: "documents.action.sign" })).toBeTruthy();
});
