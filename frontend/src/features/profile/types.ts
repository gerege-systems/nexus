/**
 * The shape GET /profile answers with. Shared between /profile («Миний
 * данс») and /me («Хянах самбар») — one account, read the same way by both
 * screens, is what makes the header, the stat cards, the identities and the
 * organisations below extractable at all.
 */
export type Identity = {
  kind: string;
  provider: string;
  subject: string;
  email?: string;
  name?: string;
  surname?: string;
  linked_at: string;
  last_seen_at: string;
  claims?: Record<string, unknown>;
  issuer?: string;
  removable?: boolean;
};

export type Profile = {
  id: string;
  name: string;
  email: string;
  created_at: string;
  is_admin: boolean;
  /** The username the person chose; empty until they choose one. */
  username?: string;
  /** Whether the person has a password of their own (changing it asks for the current one). */
  has_password?: boolean;
  organisations: Array<{ id: string; name: string; slug: string }>;
  home?: { id: string; name: string; slug: string } | null;
  identities: Identity[];
  active_sessions: number;
};
