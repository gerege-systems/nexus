### Changed — Нэгдсэн тайлан параметрээ байгууллага бүрд дамжуулдгийг тестээр баталсан (2026-11-13)

- **Юу:** distribution «нэгдсэн (group) тайлан огнооны муж авч чадахгүй» гэж мэдэгдсэн. Цөмд согог
  байхгүй: `nexus.ReportEngine.RunConsolidated(ctx, workspaceID, key, params, locale, actorUserID)` нь
  параметрийг `Run`-тай яг ижил `reporting.Bind`-аар (зарласан төрлөөр — date range, uuid, select,
  text, bool) шалгаж, хуваалцсан байгууллага бүрийн `Run` руу дамжуулдаг; counterparty лавлагаа тэдгээрийн
  хажууд нэмэгддэг (`withCounterparty` хуулбар). Цөмийн `/reports` дэлгэц ч `params`-аа илгээдэг
  (`frontend/src/features/reports/api.ts`). Параметргүй дуудаж буй endpoint нь тайлангийн аппын
  (энэ репод биш) handler.
- **Хаана:** `backend/internal/workspace/reporting/grants_integration_test.go` —
  `TestAConsolidatedRunPassesTheDeclaredParametersToEveryGrantor` (зарласан `route` параметр
  grantor-ийн ажиллагаанд хүрч, мөр ба нийлбэрийг шүүнэ).
- **Distribution:** апп-ын handler нь `RunConsolidated`-д хүсэлтийн `params`-ийг `Run`-д өгдөгтэй адил
  дамжуулах ёстой; SDK өөрчлөгдөөгүй.
- **Хэрхэн шалгасан:** зөвхөн CI дээр — локалд тест ажиллуулаагүй.
