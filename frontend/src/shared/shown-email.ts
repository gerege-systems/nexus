/**
 * The address this platform invented for an account that never gave one —
 * e-ID before the Gerege number, an SSO provider without an address, or the
 * Gerege number at gemail.com. Not something to show a person as theirs.
 */
export function isInventedEmail(email: string | undefined | null): boolean {
  const lower = (email ?? "").trim().toLowerCase();
  return lower.endsWith(".invalid") || /^[0-9]+@gemail\.com$/.test(lower);
}

/** The address to show for a person: theirs, or nothing while it is invented. */
export function shownEmail(email: string | undefined | null): string {
  return email && !isInventedEmail(email) ? email : "";
}
