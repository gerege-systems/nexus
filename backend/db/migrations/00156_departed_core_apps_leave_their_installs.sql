-- Цөмөөс хасагдсан хоёр апп суулгалтын мөрөө орхиж явав.
--
-- nexus.integrations (Холболтууд) ба nexus.devices (Төхөөрөмж) нь core апп
-- байж, default sweep бүх байгууллагад суулгадаг байв. 41085f05 хоёуланг нь
-- хасав: холбогчид Тохиргоо → Холболтууд руу (/settings/integrations) орсон,
-- төхөөрөмжийн шугам бүрэн явсан (00152). Суулгалтын мөр нь үлдэж, startup
-- бүрт ReportUncarriedApps «binary-д байхгүй апп суусан» гэж ERROR бичдэг —
-- эдгээрийг өөр distribution авчрахгүй тул мөр нь зүгээр л үлдэгдэл.
--
-- installation_events нь app_installations руу CASCADE-тэй.

-- +goose Up

DELETE FROM workspace.app_installations
 WHERE app_id IN ('nexus.integrations', 'nexus.devices');
DELETE FROM workspace.person_app_installations
 WHERE app_id IN ('nexus.integrations', 'nexus.devices');

-- +goose Down

-- Сэргээхгүй: тэдгээрийг үйлчлэх код байхгүй.
