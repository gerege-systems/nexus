/**
 * The two boundaries must render with nothing above them.
 *
 * `app/error.tsx` and `app/not-found.tsx` are children of the root layout, so
 * for most of their life the i18n provider is already there. Not always: a
 * request carrying a Server Action header the deployment cannot resolve — a
 * scanner posting a made-up `Next-Action`, a browser holding the previous
 * build's action id — makes Next render the boundary without the layout. On
 * the deployment that threw `useI18n must be used inside I18nProvider` from
 * inside the screen whose whole job is to report a failure, and the request
 * answered 500 with no page in it.
 *
 * Rendering them bare is therefore the test: no provider, no layout, and the
 * screen still has to come out. The assertions are on the landmarks rather
 * than on the wording, because the wording is allowed to improve.
 */

import { expect, test } from "vitest";
import { render, screen } from "@testing-library/react";

import ErrorBoundary from "@/app/error";
import NotFound from "@/app/not-found";

test("the crash screen renders outside the layout's providers", () => {
  const error = Object.assign(new Error("boom"), { digest: "3241926951" });
  render(<ErrorBoundary error={error} reset={() => {}} />);

  expect(screen.getByRole("alert")).toBeTruthy();
  expect(screen.getByRole("heading").textContent).toBeTruthy();
  // The digest is the one thing a support call can be matched on; it survives
  // the extra provider the boundary now mounts around itself.
  expect(screen.getByText("3241926951")).toBeTruthy();
});

test("the 404 screen renders outside the layout's providers", () => {
  render(<NotFound />);

  expect(screen.getByRole("heading").textContent).toBeTruthy();
  expect(screen.getByRole("link")).toBeTruthy();
});
