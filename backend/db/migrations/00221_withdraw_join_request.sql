-- A person takes back a join request they sent and nobody has answered yet (the user, 2026-11-14: «Хүсэлт
-- цуцлах» on the request's card). The row leaves the organisation's queue; the person's own copy reads CANCELLED
-- (person.Store.Withdraw). Only their own and only while it is PENDING.

-- +goose Up
-- +goose StatementBegin
CREATE FUNCTION registry.withdraw_join_request(p_user_id uuid, p_request_id uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, registry, workspace, pg_temp
    AS $$
DECLARE
    t uuid;
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND p_user_id IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid THEN
        RAISE EXCEPTION 'withdraw_join_request: a session may only withdraw for its own person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;
    DELETE FROM workspace.join_requests
     WHERE id = p_request_id AND user_id = p_user_id AND status = 'PENDING'
    RETURNING tenant_id INTO t;
    IF t IS NULL THEN
        RAISE EXCEPTION 'withdraw_join_request: no open request of yours' USING ERRCODE = 'no_data_found';
    END IF;
    RETURN t;
END
$$;
-- +goose StatementEnd
REVOKE ALL ON FUNCTION registry.withdraw_join_request(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION registry.withdraw_join_request(uuid, uuid) TO gerege_nexus_api, gerege_nexus_tenant;

-- +goose Down
DROP FUNCTION registry.withdraw_join_request(uuid, uuid);
