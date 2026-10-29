-- Push token нь хүнээ дагаж өөр байгууллага руу шилжинэ.
--
-- `workspace.push_tokens.token_hash` платформ даяар UNIQUE, харин мөр нь
-- тенантын RLS-тэй (00040). Хүн А байгууллагад утсаа бүртгүүлээд Б руу
-- шилжихэд HandleRegisterPushToken-ийн `INSERT … ON CONFLICT (token_hash) DO
-- UPDATE` мөргөлдсөн мөрийг (А-гийнх) тенантын ролийн дор харж чадахгүй тул
-- UPDATE бодлого алдаа өгч, бүртгэл бүр 503 буцаадаг байв.
--
-- Засвар нь нарийн SECURITY DEFINER функц: тухайн upsert-ийг л хийнэ, tenant
-- ба user-ийг уясан session-ийн GUC-аас (`app.current_tenant`,
-- `app.current_user`) тулгана — өөр байгууллага, өөр хүний нэрээр бичүүлэхгүй.
-- Token-ийг өөрөө мэдэж байгаа нь эзэмшлийн нотолгоо (утас л түүнийг мэднэ),
-- тиймээс мөрийг шинэ эзэнд нь шилжүүлэх нь зөв. Зам нь 00125-ийн хэлбэр.
-- EXECUTE зөвхөн тенантын ролид.

-- +goose Up

-- +goose StatementBegin
CREATE FUNCTION workspace.register_push_token(p_tenant UUID, p_user UUID, p_provider TEXT,
                                              p_token_hash TEXT, p_ciphertext TEXT, p_app_id TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
    IF coalesce(current_setting('role', true), 'none') <> 'none'
       AND (p_tenant IS DISTINCT FROM NULLIF(current_setting('app.current_tenant', true), '')::uuid
            OR p_user IS DISTINCT FROM NULLIF(current_setting('app.current_user', true), '')::uuid) THEN
        RAISE EXCEPTION 'register_push_token: a session registers only for its own organisation and person'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    INSERT INTO workspace.push_tokens (tenant_id, user_id, provider, token_hash, token_ciphertext, app_id)
    VALUES (p_tenant, p_user, p_provider, p_token_hash, p_ciphertext, p_app_id)
    ON CONFLICT (token_hash) DO UPDATE SET
        tenant_id        = EXCLUDED.tenant_id,
        user_id          = EXCLUDED.user_id,
        provider         = EXCLUDED.provider,
        token_ciphertext = EXCLUDED.token_ciphertext,
        app_id           = EXCLUDED.app_id,
        updated_at       = now();
END
$fn$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION workspace.register_push_token(UUID, UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION workspace.register_push_token(UUID, UUID, TEXT, TEXT, TEXT, TEXT) TO gerege_nexus_tenant;

-- +goose Down

DROP FUNCTION IF EXISTS workspace.register_push_token(UUID, UUID, TEXT, TEXT, TEXT, TEXT);
