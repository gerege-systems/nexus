-- External аппын OAuth2 client-ийг каталог бүртгэнэ, хүн гараар биш.
--
-- Өмнө нь external апп (жишээ нь contract.mn-ийн Гэрээ) энэ issuer-ээр
-- нэвтрүүлэхийн тулд платформ бүр дээр client-ийг хэн нэгэн гараар үүсгэх
-- ёстой байв. Одоо манифест нь external.redirect_uris-ээ зарлаж, каталог sync
-- бүр (appinstall.provisionExternalClients) client-ийг тэр мэдээллээр үүсгэж,
-- шинэчилж, каталогоос гарахад устгана.
--
-- Ийм мөр ямар нэг байгууллагынх биш — tenant_id NULL, app_id нь аппын ID.
-- Хөгжүүлэгчийн портал tenant_id-аар шүүдэг тул тэнд харагдахгүй, засагдахгүй.
-- Суулгаагүй байгууллагын хүнийг authorize дээрх install gate хаасаар байна.

-- +goose Up

ALTER TABLE workspace.oauth2_clients
    ADD COLUMN app_id varchar(255),
    ALTER COLUMN tenant_id DROP NOT NULL,
    ADD CONSTRAINT oauth2_clients_one_owner CHECK ((tenant_id IS NULL) <> (app_id IS NULL));

-- +goose Down

DELETE FROM workspace.oauth2_clients WHERE app_id IS NOT NULL;
ALTER TABLE workspace.oauth2_clients
    DROP CONSTRAINT oauth2_clients_one_owner,
    DROP COLUMN app_id,
    ALTER COLUMN tenant_id SET NOT NULL;
