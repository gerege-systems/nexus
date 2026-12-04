-- Live үйл явдал хүлээн авагчдаа нэрээр биш, лавлагаагаар (2026-12-04): pg_notify-ийн payload 8000 байтаас
-- хэтэрвэл бүх transaction унадаг. 00216 хүлээн авагч бүрийн id-г payload-д хийдэг байсан тул ~200+ идэвхтэй
-- гишүүнтэй байгууллагын мессеж, түншлэл бичигдэхээ больдог байв. Одоо триггер зөвхөн ажлын орчин (g) эсвэл
-- ярианы (c) id-г илгээнэ; backend-ийн live hub хэнд хүрэхийг registry.live_recipients-ээр тодорхойлно.

-- +goose Up

-- +goose StatementBegin
-- Whom an event about these workspaces or this conversation concerns: the workspaces' people, and the
-- conversation's (its workspaces', the partner's, the citizen, its participants).
CREATE FUNCTION registry.live_recipients(p_tenants uuid[], p_conversation uuid) RETURNS SETOF uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
    SELECT DISTINCT u FROM (
        SELECT unnest(registry.live_users_of(coalesce(p_tenants, '{}'))) AS u
        UNION
        SELECT unnest(registry.live_users_of(ARRAY[c.tenant_id, c.peer_tenant_id]))
          FROM registry.conversations c WHERE c.id = p_conversation
        UNION
        SELECT c.citizen_id FROM registry.conversations c WHERE c.id = p_conversation
        UNION
        SELECT p.user_id FROM registry.conversation_participants p WHERE p.conversation_id = p_conversation
    ) x WHERE u IS NOT NULL
$$;
-- +goose StatementEnd
REVOKE ALL ON FUNCTION registry.live_recipients(uuid[], uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.live_recipients(uuid[], uuid) TO gerege_nexus_api;

-- +goose StatementBegin
-- A topic about workspaces or a conversation: ids only, a payload of a fixed small size.
CREATE FUNCTION registry.live_ref(p_topic text, p_tenants uuid[], p_conversation uuid) RETURNS void
    LANGUAGE sql VOLATILE
    SET search_path = pg_catalog, pg_temp
    AS $$
    SELECT pg_notify('nexus_live', json_strip_nulls(json_build_object('t', p_topic, 'g', p_tenants, 'c', p_conversation))::text)
$$;
-- +goose StatementEnd
REVOKE ALL ON FUNCTION registry.live_ref(text, uuid[], uuid) FROM PUBLIC;

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.live_partnerships() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
DECLARE r registry.partnerships;
BEGIN
    r := CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
    PERFORM registry.live_ref('partners', ARRAY[r.requester_id, r.addressee_id], NULL);
    RETURN NULL;
END $$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.live_profile_shares() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
DECLARE r registry.profile_shares;
BEGIN
    r := CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
    PERFORM registry.live_ref('partners', ARRAY[r.requester_id, r.owner_id], NULL);
    RETURN NULL;
END $$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.live_messages() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
BEGIN
    PERFORM registry.live_ref('messages', NULL, NEW.conversation_id);
    RETURN NULL;
END $$;
-- +goose StatementEnd

-- +goose StatementBegin
-- Read: the conversation's people (the reader's other devices, the others' «Уншсан»).
CREATE OR REPLACE FUNCTION registry.live_read() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
BEGIN
    PERFORM registry.live_ref('messages', NULL, NEW.conversation_id);
    RETURN NULL;
END $$;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.live_read() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
BEGIN
    PERFORM registry.live_send('messages', ARRAY(
        SELECT p.user_id FROM registry.conversation_participants p WHERE p.conversation_id = NEW.conversation_id
        UNION SELECT NEW.user_id));
    RETURN NULL;
END $$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.live_messages() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
DECLARE c registry.conversations;
BEGIN
    SELECT * INTO c FROM registry.conversations WHERE id = NEW.conversation_id;
    IF NOT FOUND THEN RETURN NULL; END IF;
    PERFORM registry.live_send('messages', ARRAY(
        SELECT DISTINCT u FROM (
            SELECT unnest(registry.live_users_of(ARRAY[c.tenant_id, c.peer_tenant_id])) AS u
            UNION SELECT c.citizen_id
            UNION SELECT p.user_id FROM registry.conversation_participants p WHERE p.conversation_id = c.id
        ) x WHERE u IS NOT NULL));
    RETURN NULL;
END $$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.live_profile_shares() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
DECLARE r registry.profile_shares;
BEGIN
    r := CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
    PERFORM registry.live_send('partners', registry.live_users_of(ARRAY[r.requester_id, r.owner_id]));
    RETURN NULL;
END $$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION registry.live_partnerships() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, pg_temp
    AS $$
DECLARE r registry.partnerships;
BEGIN
    r := CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
    PERFORM registry.live_send('partners', registry.live_users_of(ARRAY[r.requester_id, r.addressee_id]));
    RETURN NULL;
END $$;
-- +goose StatementEnd

DROP FUNCTION registry.live_ref(text, uuid[], uuid);
DROP FUNCTION registry.live_recipients(uuid[], uuid);
