-- Багц апп (docs/PACKAGES.md) платформын хажууд, өөрийн контейнерт ажиллана.
--
-- Нэг мөр = нэг багц. Хоёр тал энэ мөрөөр л ярилцана:
--
--   API (appinstall)   юу ажиллах ёстойг бичнэ: wanted, desired_version,
--                      desired_manifest (каталогийн хувилбар), approved_version
--                      (major шинэчлэлийг операторын зөвшөөрсөн хувилбар).
--   package-runner     юу ажиллаж байгааг бичнэ: running_*, endpoint, status,
--                      failed_version, last_error.
--
-- Docker socket ба DB-ийн эзний эрх зөвхөн runner-т байна. API хэзээ ч
-- контейнерт хүрэхгүй.

-- +goose Up
CREATE TABLE operator.packages (
    app_id           VARCHAR(255)  PRIMARY KEY,
    slug             VARCHAR(64)   NOT NULL UNIQUE,
    wanted           BOOLEAN       NOT NULL DEFAULT TRUE,
    desired_version  VARCHAR(64)   NOT NULL,
    desired_manifest JSONB         NOT NULL,
    approved_version VARCHAR(64)   NOT NULL DEFAULT '',
    running_version  VARCHAR(64)   NOT NULL DEFAULT '',
    running_image    VARCHAR(512)  NOT NULL DEFAULT '',
    endpoint         VARCHAR(512)  NOT NULL DEFAULT '',
    status           VARCHAR(16)   NOT NULL DEFAULT 'PENDING',
    failed_version   VARCHAR(64)   NOT NULL DEFAULT '',
    last_error       VARCHAR(2000) NOT NULL DEFAULT '',
    updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT packages_status_known
        CHECK (status IN ('PENDING', 'RUNNING', 'HELD', 'FAILED', 'STOPPED'))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON operator.packages TO gerege_nexus_api;
GRANT SELECT ON operator.packages TO gerege_nexus_operator;
-- Консол хоёр л шийдвэр гаргана: major шинэчлэлийг зөвшөөрөх, алдаатай
-- хувилбарыг дахин оролдуулах. Бусад баганыг API ба runner бичнэ.
GRANT UPDATE (approved_version, failed_version) ON operator.packages TO gerege_nexus_operator;

-- +goose Down
DROP TABLE IF EXISTS operator.packages;
