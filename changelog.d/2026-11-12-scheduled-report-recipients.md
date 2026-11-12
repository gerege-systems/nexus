### Security — Товлосон тайлан зөвхөн байгууллагын идэвхтэй гишүүдэд явна (2026-11-12)

- **Юу:** товлосон тайлан ажиллах бүрд хүлээн авагчдын жагсаалтыг шүүнэ (`memberRecipients`): зөвхөн тухайн
  байгууллагын идэвхтэй гишүүний (`workspace.memberships.active`, `registry.users.active`) бүртгэлийн
  хаягтай (`registry.users.email`) тэнцэх хаяг үлдэнэ. Харьцуулалт том/жижиг үсэг, захын хоосон зайг
  үл харгалзана; давхардсан хаягт нэг л мэйл.
  - Зарим хаяг алгасагдсан бол тайлан үлдсэн гишүүдэд явж, `last_status = 'SENT'`,
    `last_error = "sent; N recipient(s) skipped: not an active member of the organisation"`.
  - Нэг ч гишүүн үлдээгүй бол тайлангийн query **ажиллахгүй** (тоо сангаас уншигдахгүй),
    `last_status = 'FAILED'`, `last_error = "no recipient is an active member of the organisation"`.
  - Аудитын `reports.scheduled_run` бичлэгт `recipients` нь бодитоор илгээсэн тоо, шинэ `skipped` нь
    алгассан тоо. Логт зөвхөн тоо бичигдэнэ, хаяг биш.
- **Яагаад:** жагсаалтад бичсэн дурын гадны хаяг руу байгууллагын тоо хуваарь амьд байх хугацаанд
  ажиллах бүрд явдаг байв; ажиллах үеийн дахин шалгалт зөвхөн хуваарь үүсгэсэн хүний гишүүнчлэлийг
  хардаг байсан. Гишүүнчлэл бол платформ өөрөө баталж чадах цорын ганц холбоо: байгууллага тэр хүнийг
  элсүүлсэн, гишүүнчлэлийг хаахад дараагийн ажиллагаанаас мэйл зогсоно.
- **Зан төлөв өөрчлөгдсөн:** гишүүн биш хаяг (гадны аудитор, нийтийн шуудангийн хайрцаг, харилцагч) руу
  товлосон тайлан **явахаа болино**. Хуваарийн дэлгэц дээр `last_error`-оос шалтгаан харагдана.
  Гараар татаж авах экспорт өөрчлөгдөөгүй.
- **Бүтээгдэхүүний шийдвэр хүлээж буй:** энэ бол хамгийн явцуу аюулгүй анхдагч. Байгууллагын өөр аргаар
  баталсан хаяг (`workspace.email_verifications` — харилцагчийн хаяг ч тэнд орно), гишүүний
  баталгаажсан хаягийн шаардлага, эсвэл админ зөвшөөрсөн гадны хаягийн жагсаалтыг зөвшөөрөх эсэхийг
  код шийдэх боломжгүй тул нэмээгүй.
- **Хаана:** [`scheduler.go`](../backend/internal/workspace/reporting/scheduler.go)
  (`memberRecipients`, `keepMembers`, `skippedNote`, `produceAndDeliver`, `run`); баримт
  [`REPORTS.md`](../docs/REPORTS.md) «Хүргэлт ба экспорт». Migration байхгүй. Хуваарь хадгалах зам
  (`nexus.ReportSchedules`) өөрчлөгдөөгүй — жагсаалт урьдын адил хадгалагдана, шүүлт илгээх үед.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр: DB-гүй
  [`scheduler_recipients_test.go`](../backend/internal/workspace/reporting/scheduler_recipients_test.go)
  (хүснэгтэн тест) ба DB-тэй `TestAScheduledReportGoesOnlyToActiveMembers`
  ([`scheduler_runtime_db_test.go`](../backend/internal/workspace/reporting/scheduler_runtime_db_test.go)):
  гишүүн, хуучин гишүүн, өөр байгууллагын гишүүн, гадны хаяг. Одоо байсан
  `TestAScheduledRunChecksAgainAtRunTime`-ийн хүлээн авагч гишүүний хаяг болсон.
- **Үлдсэн:** `docs/` өөрчлөгдсөн тул `backend/internal/workspace/ai/knowledge/pack.json` хуучирсан —
  CI-ийн artifact-аас дахин оруулна.
