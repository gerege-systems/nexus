# Nexus Plan 3b — One API layer

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every HTTP call the frontend makes goes through one `request()` in `src/shared/api/request.ts` with one error type; no `fetch(` remains anywhere else, and a screen that loads data on mount holds its loading state in `useResource`.

**Architecture:** Write `request()` and its tests first, then move the four request implementations (core client, console, documents, esign) and the 15 other `fetch` sites onto it one group per task, keeping each client's exported names so callers do not change. An ESLint rule then forbids `fetch` outside `request.ts`. Last, load-on-mount screens move to `useResource`, with a shrink-only list for the rest.

**Tech Stack:** Next.js 16, TypeScript, vitest (fetch stubbed with `vi.stubGlobal`), ESLint 9.

**Spec:** `docs/plans/2026-10-29-nexus-new-repo-design.md` — «Frontend — юу өөрчлөгдөх вэ», the «Нэг API давхарга» item: one `request()` in `shared/api/request.ts`, each feature's `api.ts` on it, the copied request functions in `lib/cp.ts`, `contracts.ts`, `esign.ts` and raw `fetch` in pages gone, loading state held by one `useResource`.

## Global Constraints

- Every check from plan 3 still passes after every task: `npx tsc --noEmit`, `npm run lint` (0 errors), `npm run format:check`, `npm test`, `npm run build`, `links:check`, `api:check`, `host:check`, `pwa:check`, `icons:generate -- --check`, `host:smoke`; Playwright in CI; `scripts/parity.sh` five `identical`.
- No URL, endpoint, request body or response handling a person can see changes, except the rulings below (error fallback text, `Accept-Language` on every call).
- Callers keep their imports: `coreApi`, `request`, `setFreshSignInHandler`, `FRESH_SIGN_IN_REQUIRED` from `@/shared/api/client`; `cp`, `request`, `Unauthorized`, `RequestFailed`, `consoleAPI` from `@/features/console/api`; each feature client's exported object.
- `src/shell/api.ts` (the aggregate `api` object) stays; dissolving it is plan 3d.
- Branch `refactor/api-layer`; one PR; `changelog.d/` entry; no version bump; stage by name.

## Review Focus

1. A `FormData` upload sent with `Content-Type: application/json` → the browser cannot set the multipart boundary and the server answers 400 on every document or esign upload. `request()` sets JSON content type only for a string body (Task 1 test).
2. `request()` called from a server component or route (`setup.ts`, `storefront.ts`, `sign-in.ts`) touching `window`/`localStorage`, or dropping `next: { revalidate }` → a crash at render or an uncached call per request. Task 1 tests run without `window` and check the `next` option reaches `fetch`.
3. A download (`miniapp-payments` CSV with `Accept: text/csv`, reports export, esign file) parsed as JSON or losing its `Accept` header → a corrupt file or a thrown parse error. `as: "blob" | "text"` and caller headers win (Task 1 test).
4. Sign-out on an expired session: the shell checks `isUnauthorized(err)` (status 401), the console checks `err instanceof Unauthorized`. Both must hold for an error from either client (Task 1 test).
5. A console caller that read fields off an empty `{}` reply (the console client answered `{}` for an empty body; the core client answered `undefined`) → `TypeError` on a 204. The console's `request` keeps `?? {}` (Task 3 test).

---

### Task 1: `request()`

**Files:** Create `frontend/src/shared/api/request.ts`, `frontend/tests/request.test.ts`.

**Interfaces — Produces:**

```ts
export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string, readonly body?: Record<string, unknown>);
}
export class Unauthorized extends ApiError {}            // every 401
export interface RequestOptions extends RequestInit {
  base?: string;                                        // default apiBase()
  as?: "json" | "blob" | "text" | "response";           // default "json"; "response" returns the Response unchecked
}
export function request<T = unknown>(path: string, options?: RequestOptions): Promise<T>;
export const FRESH_SIGN_IN_REQUIRED = "fresh_sign_in_required";
export function setFreshSignInHandler(handler: FreshSignInHandler | null): void;   // moved from client.ts, same type
```

Behaviour: URL is `base + path`. `credentials: "include"` unless the caller sets `credentials`. `Accept-Language` from `localStorage.locale` (default `mn`; no `window` → `mn`) unless the caller sets it. `Content-Type: application/json` only when `body` is a string and the caller set none. A non-2xx answer: read the body as text, parse JSON if it parses, message `body.error || body.message || "request failed with <status>"`, throw `Unauthorized` for 401 else `ApiError`, with `code` and `body` when present. A 403 with `code === FRESH_SIGN_IN_REQUIRED` and a handler set: ask once, retry once (the logic now in `client.ts`). A 2xx: `as: "blob"`/`"text"` return those; JSON returns `undefined` for 204 or an empty body, else the parsed body.

- [ ] **Step 1: Write the failing tests** (`vi.stubGlobal("fetch", …)` recording calls):

```ts
test("a JSON body gets a JSON content type and the session cookie")
test("a FormData body gets no content type")                       // Review Focus 1
test("caller headers win: Accept and Content-Type are not overwritten") // Focus 3
test("Accept-Language comes from the stored locale, mn without one, and works with no window") // Focus 2
test("next and cache options reach fetch")                           // Focus 2: { next: { revalidate: 60 } }
test("credentials: omit is kept")                                    // miniapp-pay
test("base replaces the API address")
test("204 and an empty body are undefined; blob and text are returned as asked")
test("a 401 is an Unauthorized, an ApiError, and has status 401")     // Focus 4
test("an error body's error, then message, becomes the message; code and body are attached")
test("an HTML error page (502 from a proxy) still throws ApiError with the status")
test("as: response returns the Response even for a 404")
test("fresh sign-in: a 403 fresh_sign_in_required asks once and retries once; a refusal throws")
```

- [ ] **Step 2:** `npx vitest run tests/request.test.ts` — Expected: FAIL (module not found).
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npx vitest run tests/request.test.ts` — Expected: 13/13 PASS.
- [ ] **Step 5:** Commit `feat(frontend): one request() for every API call`.

### Task 2: The core client on it

**Files:** `frontend/src/shared/api/client.ts` (delete `send`, its own `request`, `askFreshSignIn`, the handler state; re-export `request`, `setFreshSignInHandler`, `FRESH_SIGN_IN_REQUIRED` from `./request`; `coreApi` unchanged), `frontend/src/shared/api/error.ts` (its `fetch` call — read it and move it onto `request`; `describeError`/`errorStatus`/`isUnauthorized` read `ApiError` fields, which are the fields they read today).

- [ ] **Step 1:** Make the change. `tests/fresh-sign-in.test.tsx`, every test using `tests/helpers/*` refusal shapes, pass unchanged.
- [ ] **Step 2:** Verify: the Global Constraints list.
- [ ] **Step 3:** Commit `refactor(frontend): the core client sends through request()`.

### Task 3: The console client on it

**Files:** `frontend/src/features/console/api.ts` — its `request(path, init)` becomes `request(path, { ...init, base: consoleAPI() }).then((body) => (body ?? {}) as T)`; `Unauthorized` re-exported from `@/shared/api/request`; `RequestFailed` becomes `export { ApiError as RequestFailed }` (same constructor order: message, status, code); delete its own classes and parsing. Test: add to `tests/request.test.ts` or a new `tests/console-request.test.ts`:

```ts
test("the console's request answers {} for an empty body and throws Unauthorized on 401") // Focus 5
```

- [ ] **Step 1:** Write the test; run → FAIL against the old implementation only if behaviour differs — it should PASS before and after (it pins behaviour); record which.
- [ ] **Step 2:** Make the change; the test and the console tests (`tests/cp/*`) pass.
- [ ] **Step 3:** Verify: Global Constraints list. Commit `refactor(frontend): the console client sends through request()`.

### Task 4: Feature clients

**Files:** `src/features/documents/contracts-api.ts` (its private `request` and five `fetch` uploads/issue calls → `request` with `FormData` bodies), `src/features/esign/api.ts` (`authHeaders` goes — `request` sets the language; the non-JSON reader goes — `request` tolerates it; uploads via `FormData`; the file download via `as: "blob"`), `src/features/miniapp/api/miniapp-terminals.ts`, `miniapp-payments.ts` (CSV: `as: "text"` with its `Accept: text/csv`), `miniapp-pay.ts` (keeps `credentials: "omit"`, `cache: "no-store"`), `miniapps.ts`, `src/features/reports/api.ts` (export → `as: "blob"`).

- [ ] **Step 1:** Convert. Each client's exported names and return types stay; where a client caught its own error shape, it now catches `ApiError`.
- [ ] **Step 2:** `npx vitest run tests/miniapp-* tests/documents* tests/esign* tests/reports*` — PASS; then the Global Constraints list.
- [ ] **Step 3:** Commit `refactor(frontend): feature clients send through request()`.

### Task 5: Server-side and page-level calls

**Files:** `src/shared/setup.ts` (two server-side status reads), `src/features/store/storefront.ts`, `src/features/auth/sign-in.ts` (server-side, `next: { revalidate }`, own base) → `request(path, { base, next })`; the pages `src/app/(organisation)/settings/integrations/page.tsx` (setup status), `src/app/(auth)/impersonate/page.tsx` (redeem), `src/app/(auth)/login/set-password/page.tsx` (redeem code), `src/app/(lines)/embed/page.tsx` (exchange) → a named function in the owning feature's `api.ts` (`features/auth/api.ts` is created for the three auth ones; integrations reuses `shared/setup.ts`); `src/app/(apps)/apps/[slug]/[[...path]]/page.tsx` (the `HEAD …/ui/entry.js` probe) → `request(…, { method: "HEAD", as: "response" })`. `src/features/store/store-screen.tsx`'s `fetch` is a local parameter — rename it `load` so the Task 6 rule reads it right.

- [ ] **Step 1:** Convert. A page keeps its own state handling; only the call moves.
- [ ] **Step 2:** `git grep -nE '\bfetch\(' -- frontend/src ':!frontend/src/shared/api/request.ts'` prints nothing.
- [ ] **Step 3:** Verify: the Global Constraints list (the build exercises the server-side calls; `host:smoke` the setup status). Commit `refactor(frontend): server and page calls through request()`.

### Task 6: No `fetch` outside `request.ts`

**Files:** `frontend/eslint.config.mjs` — for `src/**/*.{ts,tsx}`: `no-restricted-globals` on `fetch` and `no-restricted-properties` on `window.fetch` / `globalThis.fetch`, message `Use request() from @/shared/api/request`; an override turns both off for `src/shared/api/request.ts`.

- [ ] **Step 1:** Add the rule. Prove it bites: write `src/features/__probe.ts` with `export const x = () => fetch("/x");`, `npx eslint src/features/__probe.ts` → 1 error; delete the probe.
- [ ] **Step 2:** `npm run lint` → 0 errors. Commit `chore(frontend): fetch only through request()`.

### Task 7: Loading state in `useResource`

A screen that loads on mount (`useEffect` that calls a client and sets `loading`/`error`) moves to `useResource(load, { initial, onError })` and reads `data`, `loading`, `failed`, `reload`. A `setLoading` that tracks a submit, not a load, stays. 38 files have both `useEffect(` and `setLoading(`.

**Files:** the converted screens; `frontend/tests/structure.test.mjs` + `structure-allowlist.json` (new rule and list `handLoaded`).

- [ ] **Step 1: The rule first.** Add to `tests/structure.test.mjs`:

```js
test("a file that loads in an effect holds its loading state in useResource unless listed")
// a src/**/*.tsx file with useEffect( and setLoading( is "hand-loaded"; it must be in allow.handLoaded
// with a reason (e.g. "setLoading tracks a submit", "polls"); a listed file that no longer matches fails until removed
```

Run with an empty `handLoaded` → FAIL listing the 38.
- [ ] **Step 2:** Convert each file whose load is a mount load: replace the `useState` trio and the effect with `useResource`; keep the first render's look (`initial` is what the screen showed before data). Run the file's own tests after each (`npx vitest run tests/<name>`). List the rest with a one-line reason each.
- [ ] **Step 3:** The rule PASSES; the Global Constraints list passes. Record converted/listed counts in the ledger.
- [ ] **Step 4:** Commit `refactor(frontend): screens load through useResource`.

### Task 8: PR

- [ ] **Step 1:** `changelog.d/2026-10-30-api-layer.md` (Mongolian: нэг `request()`, нэг алдааны төрөл `ApiError`, `fetch` зөвхөн `request.ts`-д (ESLint), ачаалах төлөв `useResource`-д; ажиллагаа өөрчлөгдөөгүй, алдааны нөөц бичвэр нэгдсэн). Push `refactor/api-layer`; open the PR; CI green; `scripts/parity.sh` five `identical`; merge; CI green on `main`.

---

## Rulings already made

- **The `api` barrel (`src/shell/api.ts`) stays until 3d.** Dissolving it rewrites 274 call sites in 64 files and the barrel mocks of 35 test files; the spec's API item does not ask for it, and 3d, which makes pages call their feature's client directly, touches the same lines. — Cost if wrong: 9 shell→feature allowlist entries live one plan longer.
- **One error fallback text**, `request failed with <status>`, replaces "Request failed" (core) and "HTTP <status>" (documents). It shows only when the server sent no error text. — Cost if wrong: a test or two that asserted the old string.
- **`Accept-Language` on every call**, including the console's and documents', which sent none: the server then answers their errors in the reader's language, as it already does for the core client's. — Cost if wrong: none expected; the header only selects error text.
- **`Unauthorized` for every 401**, from either client: it is an `ApiError` with status 401, so `isUnauthorized` and `instanceof Unauthorized` both hold. — Cost if wrong: none.
