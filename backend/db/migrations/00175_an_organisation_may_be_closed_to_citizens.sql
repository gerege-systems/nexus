-- An organisation open or closed to citizens, as its administrator decides.
--
-- join_policy said how somebody who is not a member gets in: they ask and an
-- administrator answers ('on_request'), or they are let in at once ('open').
-- 'closed' is the third answer: nobody asks. The organisation is not in the
-- list a person picks from (GET /me/directory/organisations), its door says so,
-- and a request to join is refused — by the trigger below, which holds for
-- every way a request is written, registry.request_to_join among them, with
-- the same refusal a suspended organisation gives. Members the administrator
-- adds or invites are not requests and are not affected.

-- +goose Up
ALTER TABLE registry.tenants DROP CONSTRAINT tenants_join_policy_known;
ALTER TABLE registry.tenants ADD CONSTRAINT tenants_join_policy_known
    CHECK (join_policy IN ('on_request', 'open', 'closed'));

-- +goose StatementBegin
CREATE FUNCTION workspace.join_request_needs_an_open_door() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'registry', 'workspace', 'pg_temp'
    AS $$
BEGIN
    IF (SELECT join_policy FROM registry.tenants WHERE id = NEW.tenant_id) = 'closed' THEN
        RAISE EXCEPTION 'request_to_join: % is not accepting members',
            (SELECT slug FROM registry.tenants WHERE id = NEW.tenant_id)
            USING ERRCODE = 'object_not_in_prerequisite_state';
    END IF;
    RETURN NEW;
END
$$;
-- +goose StatementEnd

CREATE TRIGGER join_request_needs_an_open_door
    BEFORE INSERT ON workspace.join_requests
    FOR EACH ROW EXECUTE FUNCTION workspace.join_request_needs_an_open_door();

-- +goose Down
DROP TRIGGER join_request_needs_an_open_door ON workspace.join_requests;
DROP FUNCTION workspace.join_request_needs_an_open_door();
UPDATE registry.tenants SET join_policy = 'on_request' WHERE join_policy = 'closed';
ALTER TABLE registry.tenants DROP CONSTRAINT tenants_join_policy_known;
ALTER TABLE registry.tenants ADD CONSTRAINT tenants_join_policy_known
    CHECK (join_policy IN ('on_request', 'open'));
