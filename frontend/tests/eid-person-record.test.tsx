/**
 * src/features/auth/eid/PersonRecord.tsx — labels built from CA enum values, and the
 * activity list's filter.
 *
 * The CA can add an enum value before this app has a translation for it; t()
 * then answers with the key, and the screen read `profile.eid.rep.right.SIGNER`
 * or a raw `USER_REFUSED`.
 */
import { expect, test, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

const stub = vi.hoisted(() => ({ eidPerson: vi.fn() }));
vi.mock("@/shared/api", () => ({ api: { eidPerson: stub.eidPerson } }));

import { ActivityList, enumLabel, errorKey } from "@/features/auth/eid/person-record";

const known: Record<string, string> = { "profile.eid.rep.right.ADMIN": "Админ" };
const T = (k: string) => known[k] ?? k;

test("a translated value uses its translation", () => {
  expect(enumLabel(T, "profile.eid.rep.right.", "ADMIN")).toBe("Админ");
});

test("an unknown value reads as words, not as a key", () => {
  expect(enumLabel(T, "profile.eid.rep.right.", "SIGNER")).toBe("Signer");
  expect(enumLabel(T, "profile.eid.activity.outcome.", "USER_REFUSED")).toBe("User refused");
  expect(enumLabel(T, "profile.eid.cert.type.", "")).toBe("—");
});

test("the CA refusing this platform reads as that, not as unreachable", () => {
  const err = (status: number, message: string) => Object.assign(new Error(message), { status });
  expect(errorKey(err(502, "eid_forbidden"))).toBe("profile.eid.error.forbidden");
  expect(errorKey(err(502, "eid_unreachable"))).toBe("profile.eid.error.unreachable");
  expect(errorKey(err(404, "eid_not_found"))).toBe("profile.eid.error.not_found");
  expect(errorKey(err(404, "eid_not_linked"))).toBe("profile.eid.error.not_linked");
});

test("a filter switched mid-request keeps the new filter's list", async () => {
  const pending: Array<(v: unknown) => void> = [];
  stub.eidPerson.mockImplementation(() => new Promise((resolve) => pending.push(resolve)));
  render(<ActivityList T={T} />);
  expect(pending).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "profile.eid.activity.flow.SIGNATURE" }));
  expect(pending).toHaveLength(2);
  const page = (rpName: string) => ({
    counts: { authentication: 0, signature: 0 },
    sessions: [{ sessionId: rpName, flow: "SIGNATURE", outcome: "OK", rpName, timestamp: "2026-09-25T00:00:00Z" }],
    total: 1,
    limit: 20,
    offset: 0,
  });
  await act(async () => {
    pending[1](page("new-filter"));
  });
  await act(async () => {
    pending[0](page("old-filter"));
  });
  expect(screen.getByText("new-filter")).toBeTruthy();
  expect(screen.queryByText("old-filter")).toBeNull();
});
