-- Impersonation бүртгэлийн устгалыг цуцлахгүй (2026-12-09).
--
-- sign_in_keeps_the_account нь workspace.sessions-д мөр нэмэгдэх бүрд
-- registry.users.deletion_scheduled_at-ийг цэвэрлэдэг: хүн өөрөө эргэж нэвтэрвэл бүртгэлээ
-- хадгалахыг хүссэн гэсэн үг. Гэвч оператор консолоос хүний бүртгэлийг нээхэд
-- (access/recovery.go newImpersonationSession) мөн мөр нэмэгдэж, тэр хүний өөрийн устгалын
-- хүсэлт, эсвэл консолоос товлосон устгал чимээгүй цуцлагддаг байв.
--
-- Which session rows are the person signing in, and so keep the account:
--   impersonated_by IS NULL  -- password, e-ID, Google/social, SSO, embed (the host vouches
--                               for the person's own identity), bind-eid, device-grant refresh
--                               (already refused while a deletion is scheduled: grantLeaving),
--                               tenant switch (a copy of the person's own live session; the
--                               copy of an impersonated one is refused, ErrImpersonated).
--   impersonated_by IS NOT NULL -- an operator inside the account: not the person, ignored.
-- impersonated_by is the only marker of a non-person session in the table; auth_method is free
-- text and is not trusted for this.

-- +goose Up
DROP TRIGGER sign_in_keeps_the_account ON workspace.sessions;
CREATE TRIGGER sign_in_keeps_the_account AFTER INSERT ON workspace.sessions
    FOR EACH ROW WHEN (NEW.impersonated_by IS NULL)
    EXECUTE FUNCTION registry.sign_in_keeps_the_account();

-- +goose Down
DROP TRIGGER sign_in_keeps_the_account ON workspace.sessions;
CREATE TRIGGER sign_in_keeps_the_account AFTER INSERT ON workspace.sessions
    FOR EACH ROW EXECUTE FUNCTION registry.sign_in_keeps_the_account();
