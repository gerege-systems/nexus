### Fixed — Core апп консолын жагсаалтаас үл хамааран нээлттэй (2026-11-08)

- **Юу:** `platform.Options.CoreApps`-ийн апп бүх байгууллагад суудаг ч gate (`AppInstalled`), цэс, дэлгүүр,
  автомат шинэчлэлт консолын зөвшөөрлийн жагсаалт (`registry.tenant_app_access`) ба org audience-ийг дахин
  уншиж хаадаг байв — суусан апп `403` өгнө (api.gerege.mn дээр `mn.gerege.api.gateway`). Одоо `allowedSQL`
  ба `allowance.has` core аппыг үргэлж зөвшөөрнө.
- **Distribution:** апп-аа бүх байгууллагын суурь болгохдоо `host.Options.CoreApps`-д нэрлэнэ
  ([DISTRIBUTION.md](../docs/DISTRIBUTION.md)).
- **Шалгасан:** `TestAllowedAppsACoreAppIsOpenWhateverTheList`, appinstall/menu/console/server DB тест.
