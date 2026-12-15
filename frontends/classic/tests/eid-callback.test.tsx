/**
 * /auth/eid/callback — where the e-ID app hands the browser back after an
 * App2App approval.
 *
 * The id arrives once, in the address, and the page takes it out of the
 * address at once. The page's effect used to depend on `t`, and `t` is remade
 * whenever a dictionary loads — an optional locale, a route's own words — so
 * the effect ran a second time, read an address that had already been
 * cleaned, and told a citizen who had just approved on their phone that no
 * sign-in request was found. This pins the shape that cannot regress that
 * way: a re-render with a new `t` neither stops the poll nor reports an error.
 */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";

// `t` is a NEW function on every render — the worst case the page must survive.
vi.mock("@/shared/i18n", () => ({
  useI18n: () => ({ locale: "mn", t: (key: string) => key }),
}));
vi.mock("@/shared/brand-context", () => ({ useBrand: () => ({ eid: { name: "e-ID" } }) }));

const stub = vi.hoisted(() => ({ pollEID: vi.fn(), getMe: vi.fn(), linkEID: vi.fn(), bindingEIDPoll: vi.fn() }));
vi.mock("@/shell/api", () => ({
  api: { pollEID: stub.pollEID, getMe: stub.getMe, linkEID: stub.linkEID, bindingEIDPoll: stub.bindingEIDPoll },
}));

import EIDCallback, { appReturn, consoleReturn } from "@/app/(auth)/auth/eid/callback/eid-callback";
import { EID_SESSION_KEY } from "@/features/auth/eid-session";

beforeEach(() => {
  vi.useFakeTimers();
  stub.pollEID.mockReset();
  stub.pollEID.mockResolvedValue({ state: "RUNNING" });
  stub.getMe.mockReset();
  stub.getMe.mockRejectedValue(Object.assign(new Error("unauthorized"), { status: 401 }));
  localStorage.setItem(EID_SESSION_KEY, "s-1");
  window.history.replaceState(null, "", "/auth/eid/callback?sessionId=s-1");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// jsdom cannot navigate; the page's `location.replace` is what is watched.
function watchNavigation(search: string) {
  const replace = vi.fn();
  vi.stubGlobal("location", { search, pathname: "/auth/eid/callback", replace });
  return replace;
}

const forbidden = () => Object.assign(new Error("this sign-in was started in another browser"), { status: 403 });

test("the session id survives a re-render that remakes t, and the poll goes on", async () => {
  const { rerender } = render(<EIDCallback />);
  // Read once and taken out of the address.
  expect(window.location.search).toBe("");
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(stub.pollEID).toHaveBeenCalledWith("s-1", expect.any(AbortSignal), undefined);
  expect(screen.queryByText("auth.callback.missing")).toBeNull();

  // A dictionary loaded: the provider re-renders and `t` is a new function.
  rerender(<EIDCallback />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2100);
  });
  expect(screen.queryByText("auth.callback.missing")).toBeNull();
  expect(screen.getByText("auth.callback.verifying")).toBeTruthy();
  expect(stub.pollEID.mock.calls.length).toBeGreaterThanOrEqual(2);
});

test("an id this browser did not start is not polled: the approval is said to belong to the window that started it", async () => {
  localStorage.setItem(EID_SESSION_KEY, "somebody-else");
  render(<EIDCallback />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(screen.getByText("web.eid.returned_elsewhere")).toBeTruthy();
  expect(stub.pollEID).not.toHaveBeenCalled();

  window.history.replaceState(null, "", "/auth/eid/callback");
  render(<EIDCallback />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(screen.getByText("auth.callback.missing")).toBeTruthy();
});

test("a 403 after the starting tab spent the session goes to the Inbox, not to an error", async () => {
  // What a phone does: the tab that started the session finishes first and
  // clears the browser's note, so this tab's poll is answered 403.
  const replace = watchNavigation("?sessionId=s-1");
  stub.pollEID.mockRejectedValue(forbidden());
  stub.getMe.mockResolvedValue({ id: "u-1" });
  render(<EIDCallback />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(replace).toHaveBeenCalledWith("/dashboard");
  expect(screen.queryByText("web.eid.returned_elsewhere")).toBeNull();
  expect(localStorage.getItem(EID_SESSION_KEY)).toBeNull();
  // It stopped asking.
  const polls = stub.pollEID.mock.calls.length;
  await act(async () => {
    await vi.advanceTimersByTimeAsync(6000);
  });
  expect(stub.pollEID.mock.calls.length).toBe(polls);
});

// After a same-device approval the e-ID app appends userChallengeVerifier. It
// goes with the poll (the API checks it against the signed challenge) and is
// taken out of the address with the id; one that is not a verifier's shape is
// not sent at all.
test("the userChallengeVerifier from the return address goes with the poll", async () => {
  const verifier = "dGhlLXZlcmlmaWVyLXRoZS1waG9uZS1nZW5lcmF0ZWQt";
  window.history.replaceState(null, "", `/auth/eid/callback?sessionId=s-1&userChallengeVerifier=${verifier}&retScheme=googlechromes`);
  const { unmount } = render(<EIDCallback />);
  expect(window.location.search).toBe("");
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(stub.pollEID).toHaveBeenCalledWith("s-1", expect.any(AbortSignal), verifier);
  unmount();

  stub.pollEID.mockClear();
  window.history.replaceState(null, "", "/auth/eid/callback?sessionId=s-1&userChallengeVerifier=not%20one!");
  render(<EIDCallback />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(stub.pollEID).toHaveBeenCalledWith("s-1", expect.any(AbortSignal), undefined);
});

// A 403 is asked again three times (the API's second finish, eid_flow_refinish: this browser's answer that never
// landed — mutar.mn prod, 2026-12-15), then the page says so.
test("a 403 in a browser that is not signed in is asked again, then says so", async () => {
  const replace = watchNavigation("?sessionId=s-1");
  stub.pollEID.mockRejectedValue(forbidden());
  render(<EIDCallback />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(screen.queryByText("web.eid.returned_elsewhere")).toBeNull();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(3500);
  });
  expect(stub.pollEID).toHaveBeenCalledTimes(4);
  expect(replace).not.toHaveBeenCalled();
  expect(screen.getByText("web.eid.returned_elsewhere")).toBeTruthy();
});

// The API's second finish: a 403 asked again is answered COMPLETE — this browser signed in after all.
test("a 403 asked again that the API finishes the second time signs in", async () => {
  const replace = watchNavigation("?sessionId=s-1");
  stub.pollEID.mockRejectedValueOnce(forbidden()).mockResolvedValue({ state: "COMPLETE" });
  render(<EIDCallback />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1200);
  });
  expect(replace).toHaveBeenCalled();
});

test("no id, or someone else's, in a browser already signed in goes to the Inbox", async () => {
  stub.getMe.mockResolvedValue({ id: "u-1" });
  let replace = watchNavigation("");
  render(<EIDCallback />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(replace).toHaveBeenCalledWith("/dashboard");
  expect(screen.queryByText("auth.callback.missing")).toBeNull();

  replace = watchNavigation("?sessionId=somebody-elses");
  render(<EIDCallback />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(replace).toHaveBeenCalledWith("/dashboard");
  expect(stub.pollEID).not.toHaveBeenCalled();
});

test("other failures are transient: the poll goes on", async () => {
  stub.pollEID.mockRejectedValueOnce(Object.assign(new Error("bad gateway"), { status: 502 }));
  render(<EIDCallback />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2100);
  });
  expect(stub.pollEID.mock.calls.length).toBeGreaterThanOrEqual(2);
  expect(stub.getMe).not.toHaveBeenCalled();
  expect(screen.getByText("auth.callback.verifying")).toBeTruthy();
});

// The e-ID app opens the callback in a new tab that never saw the login page's
// `?next=`, so the tab that started the session notes where it was headed.
// A third-party "Sign in with e-ID" (/login?next=/oauth2/auth?…) must come back
// to the OAuth flow, not to /profile.
test("COMPLETE goes where the starting tab was headed, through safeReturnPath", async () => {
  localStorage.setItem(EID_SESSION_KEY, JSON.stringify({ session_id: "s-1", next: "/oauth2/auth?client_id=x&state=y" }));
  const replace = watchNavigation("?sessionId=s-1");
  stub.pollEID.mockResolvedValue({ state: "COMPLETE" });
  render(<EIDCallback />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(replace).toHaveBeenCalledWith("/oauth2/auth?client_id=x&state=y");
  expect(localStorage.getItem(EID_SESSION_KEY)).toBeNull();
});

test("a next that is not a same-origin path falls back to /dashboard", async () => {
  localStorage.setItem(EID_SESSION_KEY, JSON.stringify({ session_id: "s-1", next: "//evil.example/x" }));
  const replace = watchNavigation("?sessionId=s-1");
  stub.pollEID.mockResolvedValue({ state: "COMPLETE" });
  render(<EIDCallback />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(replace).toHaveBeenCalledWith("/dashboard");
});

test("the old plain-string note still works, and goes to /dashboard", async () => {
  const replace = watchNavigation("?sessionId=s-1");
  stub.pollEID.mockResolvedValue({ state: "COMPLETE" });
  render(<EIDCallback />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(stub.pollEID).toHaveBeenCalledTimes(1);
  expect(replace).toHaveBeenCalledWith("/dashboard");
});

test("the 403 path also goes to the noted next", async () => {
  localStorage.setItem(EID_SESSION_KEY, JSON.stringify({ session_id: "s-1", next: "/oauth2/auth?a=1" }));
  const replace = watchNavigation("?sessionId=s-1");
  stub.pollEID.mockRejectedValue(forbidden());
  stub.getMe.mockResolvedValue({ id: "u-1" });
  render(<EIDCallback />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(replace).toHaveBeenCalledWith("/oauth2/auth?a=1");
});

// The API holds each poll open for up to 25s. A fixed interval stacked a
// dozen of them per citizen against a per-IP limit NAT neighbours share.
test("one poll in flight at a time, and unmount aborts it", async () => {
  let open = 0;
  let peak = 0;
  const signals: AbortSignal[] = [];
  stub.pollEID.mockImplementation((_sid: string, signal: AbortSignal) => {
    open++;
    peak = Math.max(peak, open);
    signals.push(signal);
    return new Promise((resolve) => {
      // The server answers after 25s, as a long-poll does.
      setTimeout(() => {
        open--;
        resolve({ state: "RUNNING" });
      }, 25_000);
    });
  });
  const { unmount } = render(<EIDCallback />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(20_000);
  });
  expect(stub.pollEID).toHaveBeenCalledTimes(1);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(60_000);
  });
  expect(peak).toBe(1);
  expect(stub.pollEID.mock.calls.length).toBeGreaterThanOrEqual(3);
  expect(stub.pollEID.mock.calls.length).toBeLessThanOrEqual(4);
  unmount();
  expect(signals.at(-1)?.aborted).toBe(true);
});

// A profile link and a binding started on a phone come back here too; the
// note says which finish the starting tab polls, and that is the one asked —
// with the verifier.
test("a link's return finishes the link, with the verifier, and goes back to where it started", async () => {
  const verifier = "dGhlLXZlcmlmaWVyLXRoZS1waG9uZS1nZW5lcmF0ZWQt";
  localStorage.setItem(EID_SESSION_KEY, JSON.stringify({ session_id: "s-1", next: "/profile/security", kind: "link" }));
  const replace = watchNavigation(`?sessionId=s-1&userChallengeVerifier=${verifier}`);
  stub.linkEID.mockResolvedValue({ state: "COMPLETE" });
  render(<EIDCallback />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(stub.linkEID).toHaveBeenCalledWith("s-1", expect.any(AbortSignal), verifier);
  expect(stub.pollEID).not.toHaveBeenCalled();
  expect(replace).toHaveBeenCalledWith("/profile/security");
});

test("a binding's return finishes the binding it names", async () => {
  localStorage.setItem(EID_SESSION_KEY, JSON.stringify({ session_id: "s-1", next: "/profile", kind: "bind", binding: "b-token" }));
  watchNavigation("?sessionId=s-1");
  stub.bindingEIDPoll.mockResolvedValue({ state: "RUNNING" });
  render(<EIDCallback />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(stub.bindingEIDPoll).toHaveBeenCalledWith("b-token", "s-1", expect.any(AbortSignal), undefined);
  expect(stub.pollEID).not.toHaveBeenCalled();
});

// A console on a phone returns through this page (its own host is not one the
// CA lists) and is sent on to its own origin with the id and the verifier —
// to the console host this deployment names, never one from the address.
test("a console's return is sent on to the console with the id and the verifier only", () => {
  const verifier = "dGhlLXZlcmlmaWVyLXRoZS1waG9uZS1nZW5lcmF0ZWQt";
  expect(
    consoleReturn(
      `?to=cp&retScheme=googlechromes&sessionId=s-1&userChallengeVerifier=${verifier}&next=//evil.example`,
      "admin.nexus.gerege.net",
      "https:",
    ),
  ).toBe(`https://admin.nexus.gerege.net/cp/eid/callback?sessionId=s-1&userChallengeVerifier=${verifier}`);
  expect(consoleReturn("?to=cp&sessionId=s-1&userChallengeVerifier=not%20one!", "admin.nexus.gerege.net", "https:")).toBe(
    "https://admin.nexus.gerege.net/cp/eid/callback?sessionId=s-1",
  );
  expect(consoleReturn("?to=cp&sessionId=s-1", "", "https:")).toBeNull();
  expect(consoleReturn("?sessionId=s-1", "admin.nexus.gerege.net", "https:")).toBeNull();
  // The developer site's return (to=dev) goes on to its own host's return page.
  expect(consoleReturn("?to=dev&sessionId=s-1", "admin.nexus.gerege.net", "https:", "developer.nexus.gerege.net")).toBe(
    "https://developer.nexus.gerege.net/auth/eid/callback?sessionId=s-1",
  );
  expect(consoleReturn("?to=dev&sessionId=s-1", "admin.nexus.gerege.net", "https:")).toBeNull();
});

test("the page forwards a console's return before it reads or polls anything", async () => {
  const replace = vi.fn();
  vi.stubGlobal("location", { search: "?to=cp&sessionId=s-1", pathname: "/auth/eid/callback", protocol: "https:", replace });
  render(<EIDCallback consoleHost="admin.nexus.gerege.net" />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(replace).toHaveBeenCalledWith("https://admin.nexus.gerege.net/cp/eid/callback?sessionId=s-1");
  expect(stub.pollEID).not.toHaveBeenCalled();
});

test("a refusal says the platform's own reason at once, not that the sign-in finished elsewhere", async () => {
  stub.pollEID.mockRejectedValue(Object.assign(new Error("Энэ платформ хаалттай горимд байна."), { status: 403, code: "SIGN_IN_REFUSED" }));
  render(<EIDCallback />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  expect(screen.getByText("Энэ платформ хаалттай горимд байна.")).toBeTruthy();
  expect(screen.queryByText("web.eid.returned_elsewhere")).toBeNull();
  expect(screen.queryByText("auth.callback.verifying")).toBeNull();
  expect(stub.pollEID).toHaveBeenCalledTimes(1);
});

test("the iOS app's return opened in Safari goes on to the app's scheme with the session id only", () => {
  expect(appReturn("?to=app&sessionId=s-1&userChallengeVerifier=x&next=//evil", "gerege-nexus")).toBe("gerege-nexus://auth?sessionId=s-1");
  expect(appReturn("?sessionId=s-1", "gerege-nexus")).toBeNull();
  expect(appReturn("?to=app&sessionId=a%20b", "gerege-nexus")).toBeNull();
  expect(appReturn("?to=app&sessionId=s-1", "javascript:alert(1)//")).toBeNull();
});
