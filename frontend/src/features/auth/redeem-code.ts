/**
 * Where the sign-in page's code box leaves a typed invitation or reset code
 * for /login/set-password: this tab's session storage, never the address — a
 * one-time code has no business in the history or a server log.
 */
const KEY = "gerege_redeem_code";

export function handCode(code: string) {
  try {
    sessionStorage.setItem(KEY, code);
  } catch {
    /* storage blocked: the code is typed again on the next page */
  }
}

/** The handed code, once: it is forgotten as it is read. */
export function takeCode(): string {
  try {
    const code = sessionStorage.getItem(KEY) ?? "";
    sessionStorage.removeItem(KEY);
    return code;
  } catch {
    return "";
  }
}
