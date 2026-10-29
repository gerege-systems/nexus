-- Консол одоо байгаа гишүүний ролийг сольж чадна.
--
-- 00049/00050 консолд `membership_roles` дээр SELECT, INSERT л өгсөн: консол
-- хүн нэмдэг, байгаа гишүүнчлэл рүү буцаж хүрдэггүй байсан. Консолоос гишүүний
-- рольнуудыг бүхэлд нь солих (`PUT /tenants/{id}/people/{userID}/roles`,
-- `CapTenantCreate` + step-up, `tenant.member.roles` аудит) нь хуучин мөрүүдийг
-- устгаж шинээр оруулдаг тул DELETE хэрэгтэй.
--
-- Зөвхөн энэ хүснэгтэд, зөвхөн DELETE. `memberships`, `roles` дээрх UPDATE
-- хориглосон хэвээр (TestTheConsoleCannotRewriteAMembershipOrRole). Мөрийг
-- `parent_isolation` бодлого шүүсээр — консол `memberships`-ийг `operator_read`-ээр
-- хардаг тул дурын байгууллагын гишүүнчлэлд хүрнэ; энэ нь хүн нэмэх эрхтэй
-- ижил хүрээ.

-- +goose Up
GRANT DELETE ON workspace.membership_roles TO gerege_nexus_operator;

-- +goose Down
REVOKE DELETE ON workspace.membership_roles FROM gerege_nexus_operator;
