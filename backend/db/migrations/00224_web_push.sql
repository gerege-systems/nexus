-- Web Push: a browser's subscription (the Push API's endpoint and keys), so the bell's notifications reach a
-- person in the browser as they reach a phone through APNs (push_tokens). A subscription is the person's,
-- whichever organisation they stand in, and goes with their account.

-- +goose Up
CREATE TABLE registry.web_push_subscriptions (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID NOT NULL REFERENCES registry.users(id) ON DELETE CASCADE,
    -- The push service's address for this browser: unique, a browser has one per site.
    endpoint     VARCHAR(2048) NOT NULL UNIQUE CHECK (endpoint ~ '^https://'),
    -- The browser's P-256 key and auth secret (base64url), which the message is encrypted to (RFC 8291).
    p256dh       VARCHAR(100) NOT NULL CHECK (length(p256dh) >= 80),
    auth         VARCHAR(32) NOT NULL CHECK (length(auth) >= 16),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_sent_at TIMESTAMPTZ
);
CREATE INDEX web_push_subscriptions_user ON registry.web_push_subscriptions (user_id);

ALTER TABLE registry.web_push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE registry.web_push_subscriptions FORCE ROW LEVEL SECURITY;
-- A person reads and removes their own; the sweep (the login role) reads and prunes every one.
CREATE POLICY person_isolation ON registry.web_push_subscriptions TO gerege_nexus_tenant
    USING (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user', true), '')::uuid);
CREATE POLICY platform_path ON registry.web_push_subscriptions TO gerege_nexus_api USING (true) WITH CHECK (true);
GRANT SELECT, DELETE ON registry.web_push_subscriptions TO gerege_nexus_tenant;
GRANT SELECT, INSERT, UPDATE, DELETE ON registry.web_push_subscriptions TO gerege_nexus_api;

-- +goose StatementBegin
-- The caller's browser subscribes. A browser that was somebody else's (the same endpoint, another account
-- signed in on it since) is now this person's: the endpoint goes to whoever subscribed it last.
CREATE FUNCTION registry.subscribe_web_push(p_endpoint text, p_p256dh text, p_auth text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
DECLARE
    v_user uuid := NULLIF(current_setting('app.current_user', true), '')::uuid;
BEGIN
    IF v_user IS NULL THEN
        RAISE EXCEPTION 'subscribe_web_push: nobody is signed in' USING ERRCODE = 'insufficient_privilege';
    END IF;
    INSERT INTO registry.web_push_subscriptions (user_id, endpoint, p256dh, auth)
    VALUES (v_user, p_endpoint, p_p256dh, p_auth)
    ON CONFLICT (endpoint) DO UPDATE
        SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, created_at = now();
END
$$;
-- +goose StatementEnd
REVOKE ALL ON FUNCTION registry.subscribe_web_push(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.subscribe_web_push(text, text, text) TO gerege_nexus_tenant;

-- +goose Down
DROP FUNCTION registry.subscribe_web_push(text, text, text);
DROP TABLE registry.web_push_subscriptions;
