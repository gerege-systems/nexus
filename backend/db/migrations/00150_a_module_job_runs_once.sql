-- Модулийн цаг хуваарьт ажил (nexus.JobRunner, internal/kernel/modulejobs).
--
-- Мөр бүр нэг ажил ("<app id>/<name>"): хэзээ эхэлсэн, хэрхэн дууссан.
-- Хүснэгт хэрэгтэй хоёр шалтгаан:
--
--   * pg_try_advisory_lock нь зөвхөн «зэрэг биш» гэдгийг баталдаг. Өөр өөр
--     мөчид tick хийх хоёр replica ээлжлэн lock авч хоёулаа ажиллуулна; хугацаа
--     нь болсон эсэхийг lock дотор энэ мөрөөр нэхэж (claim) байж нэг үед нэг л
--     удаа ажиллана;
--   * /cp/ops/jobs аль replica-д ирсэн ч ижил сүүлийн төлөвийг харуулна —
--     санах ойд байсан бол зөвхөн тухайн replica-ийн ажиллуулсныг мэднэ.
--
-- Байгууллагынх биш, платформын мөр: RLS-гүй, operator схемийн хөршүүд шиг
-- (platform_backups) — ажиллуулагч нь platform path (gerege_nexus_api),
-- консол уншина.

-- +goose Up
CREATE TABLE operator.module_jobs (
    job              VARCHAR(160)  PRIMARY KEY,
    last_started_at  TIMESTAMPTZ   NOT NULL,
    last_finished_at TIMESTAMPTZ,
    last_status      VARCHAR(16)   NOT NULL,
    last_error       VARCHAR(2000) NOT NULL DEFAULT '',
    last_duration_ms BIGINT        NOT NULL DEFAULT 0,
    CONSTRAINT module_jobs_status_known
        CHECK (last_status IN ('RUNNING', 'OK', 'FAILED', 'TIMEOUT', 'PANIC'))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON operator.module_jobs TO gerege_nexus_api;
GRANT SELECT ON operator.module_jobs TO gerege_nexus_operator;

-- +goose Down
DROP TABLE IF EXISTS operator.module_jobs;
