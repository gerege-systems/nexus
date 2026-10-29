-- `report_schedules`: байгууллага хуваариа бичнэ, scheduler-ийн бүртгэлийг биш.
--
-- 00045-ийн `tenant_isolation` (FOR ALL, нарийн хэлбэр) нь мөрийг зөв хаадаг:
-- USING ба WITH CHECK хоёулаа `tenant_id = app.current_tenant` тул тенантын
-- session өөр байгууллагын хуваарийг уншиж, засаж, устгаж, эсвэл өөр
-- байгууллагыг нэрлэсэн мөр оруулж чадахгүй. Үүнийг өөрчлөхгүй.
--
-- Бодлого мөрийг хаадаг, баганыг биш. Тенантын роль (00045-ийн GRANT) хүснэгт
-- бүхэлдээ INSERT/UPDATE эрхтэй тул өөрийн мөрийн аль ч баганыг бичдэг байв:
--
--   * `last_run_at` — scheduler-ийн давхар илгээлтээс хамгаалах цорын ганц
--     тэмдэг (scheduler.go claimDue). Ирээдүйн огноо бичвэл хуваарь хэзээ ч
--     ажиллахгүй, NULL болговол нэг минутад давтан илгээгдэж болно;
--   * `last_status`, `last_error` — консолын «унасан хуваарь» самбар
--     (00096, observability) эдгээрийг уншдаг; `SENT` гэж бичвэл алдаа нуугдана;
--   * `created_by` — товлосон гүйлт бүрийн аудитын actor
--     (`reports.scheduled_run`). Дараа нь өөр хүний id-аар солих нь тайланг
--     хэн гаргуулсныг аудитад худал бичүүлнэ.
--
-- Go эдгээрийг тенантын замаар хэзээ ч бичдэггүй (records_adapter.go:
-- INSERT нь tenant_id, report_key, name, params, cron, format, recipients,
-- active, created_by; UPDATE нь report_key, name, params, cron, format,
-- recipients, active, updated_at). Энэ migration тэр жагсаалтыг баганын эрх
-- болгож буулгана — RLS хуучин ба шинэ утгыг харьцуулж чаддаггүй тул энэ
-- асуудлын зөв хэрэгсэл нь бодлого биш, баганын GRANT.
--
-- Бусад замууд (2026-09-25-нд шалгасан):
--
--   scheduler (claimDue, run)  session-гүй: `nexus.WithoutWorkspace` → dbguard
--                              `SET ROLE NONE` → login role `gerege_nexus_api`
--                              → 00115-ийн `platform_path` (USING/WITH CHECK
--                              true). Бодлоготой, эрхтэй — хөндөхгүй.
--   консол                     00096-ийн `operator_read` FOR SELECT, зөвхөн
--                              SELECT эрх — хөндөхгүй.
--   байгууллага устгах         FK cascade эзэмшигчээр — нөлөөлөхгүй.
--
-- Өргөн хэлбэр (00037-ийн `app.allowed_tenants`) зориудаар байхгүй: код бүр
-- `tenant_id = $1`-ээр идэвхтэй байгууллагаа нэрлэдэг тул өргөн унших нь ямар ч
-- дэлгэцэнд юу ч нэмэхгүй, харин хуваарь бол нэг байгууллагын өгөгдлийг
-- гадагш илгээх байнгын заавар — хүлээн авагчдын жагсаалтыг ах дүү байгууллага
-- уншиж, засах учиргүй. policy_shape_test.go-д шалтгаантай нь бичсэн.
--
-- Үлдсэн (DB-ийн хэлж чадахгүй зүйл): хүлээн авагч ба тайлангийн эрх. Хаяг бол
-- чөлөөт и-мэйл, тайлангийн түлхүүр нь Go-ийн registry — хоёуланг нь
-- ReportEngine.ValidateSchedule ба апп-ын эрх шалгана. INSERT дээрх
-- `created_by` одоогоор чөлөөтэй: түүнийг `app.current_user`-тай тэнцүү гэж
-- шаардах нь Create-ийг дууддаг reports апп CreatedBy-г юунаас авдгийг
-- шалгахыг шаардана (энэ репод байхгүй).

-- +goose Up
REVOKE INSERT, UPDATE ON workspace.report_schedules FROM gerege_nexus_tenant;
GRANT INSERT (tenant_id, report_key, name, params, cron, format, recipients, active, created_by)
    ON workspace.report_schedules TO gerege_nexus_tenant;
GRANT UPDATE (report_key, name, params, cron, format, recipients, active, updated_at)
    ON workspace.report_schedules TO gerege_nexus_tenant;

-- +goose Down
REVOKE INSERT (tenant_id, report_key, name, params, cron, format, recipients, active, created_by)
    ON workspace.report_schedules FROM gerege_nexus_tenant;
REVOKE UPDATE (report_key, name, params, cron, format, recipients, active, updated_at)
    ON workspace.report_schedules FROM gerege_nexus_tenant;
GRANT INSERT, UPDATE ON workspace.report_schedules TO gerege_nexus_tenant;
