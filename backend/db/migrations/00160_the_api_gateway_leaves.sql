-- API гарц цөмөөс хасагдав. Цөмд түүний юу ч үлдэхгүй.
--
-- io.gerege.nexus.api_gateway (internal/apps/apigateway) нь 2026-09-21-нээс
-- цөмийн цорын ганц апп байв. 2026-10-25-нд эзэн нь хасахаар шийдэв; өөр
-- distribution руу нүүгээгүй — авч явах газар байхгүй, тиймээс хүснэгтүүд нь
-- аппынхаа хамт явна (00087-ийн адил).
--
-- Дөрвөн хүснэгт нь аппын өөрийн миграцаар (nexus.Migrations, түүх нь
-- public.goose_db_version_api_gateway) үүссэн байв:
--
--   api_gateway_apis          байгууллагын нийтэлсэн API, upstream-ийн нууц
--   api_gateway_keys          гарцын түлхүүрийн hash
--   api_gateway_key_apis      түлхүүр бүрийн зөвшөөрсөн API
--   api_gateway_usage_daily   өдрийн хэрэглээ
--
-- ӨГӨГДӨЛ УСТАНА. 2026-10-25-нд nexus.gerege.net, contract.mn, enotary.mn,
-- powergrid.mn (core-dev) дээр api_gateway_apis ба api_gateway_keys **0** мөр
-- байв. Мөр байгаа суулгац дээр: миграцаас өмнө
-- `CREATE TABLE api_gateway_apis_keep AS SELECT * FROM workspace.api_gateway_apis`
-- (дөрвүүлэнгээр).
--
-- Суулгалтын мөр нь 00156-ийн шалтгаанаар явна: үлдвэл startup бүрт
-- ReportUncarriedApps «binary-д байхгүй апп суусан» гэж ERROR бичнэ.
-- installation_events нь app_installations руу CASCADE-тэй.

-- +goose Up

DROP TABLE IF EXISTS workspace.api_gateway_usage_daily CASCADE;
DROP TABLE IF EXISTS workspace.api_gateway_key_apis CASCADE;
DROP TABLE IF EXISTS workspace.api_gateway_keys CASCADE;
DROP TABLE IF EXISTS workspace.api_gateway_apis CASCADE;
DROP TABLE IF EXISTS public.goose_db_version_api_gateway;

DELETE FROM workspace.app_installations
 WHERE app_id = 'io.gerege.nexus.api_gateway';
DELETE FROM workspace.person_app_installations
 WHERE app_id = 'io.gerege.nexus.api_gateway';

-- +goose Down

-- Буцаах зам байхгүй, 00087 / 00156-ийн адил: тэдгээрийг үйлчлэх код байхгүй.
SELECT 1;
