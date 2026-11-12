### Security — Хүний connector-ийн OAuth: state 15 минут амьдарна, хаягууд https байна (2026-11-12)

- **Юу:** «Work»-ийн сангийн connector-т нэвтрэх урсгалд (`/work/connectors`) хоёр хязгаар нэмэгдсэн.
  - Нэвтрэлтийн `state` одоо гарсан мөчөө өөртөө агуулна (`<секунд, 36-тын тоо>.<санамсаргүй хэсэг>`)
    ба `connectorStateTTL` = 15 минутаас хэтэрсэн бол `POST …/connectors/callback` хэзээ ч гараагүй
    state-тэй адил `404` өгч, хадгалсан `oauth_state`, `oauth_verifier`-ийг арилгана. Байгууллагын
    connector-ийн `oauthStateTTL`-тэй ижил хугацаа.
  - Үйлчилгээний өөрөө нэрлэсэн хаягууд (resource metadata, authorization server metadata,
    `authorization_endpoint`, `token_endpoint`, `registration_endpoint`) `https` байх ёстой, хэрэглэгчийн
    нэр/нууц үг агуулаагүй, 500 тэмдэгтээс урт биш. Энгийн `http`-г зөвхөн `ENVIRONMENT` нь `development`
    эсвэл `test` үед зөвшөөрнө (`config.IsProduction`). Шалгалт дуудлага бүрийн өмнө (`getJSON`,
    `register`, `exchange`) хийгддэг тул хуучин хадгалсан `token_endpoint`-оор токен сэргээх ч хамрагдана.
- **Яагаад:** state хэзээ ч хуучирдаггүй байсан — дуусаагүй нэвтрэлтийн state ба битүүмжилсэн verifier
  мөрөнд хязгааргүй үлдэж, хэдэн өдрийн дараа ч дуусгаж болдог байв. Connector-ийн өөрийн хаяг `https`
  байх ёстой (DB-ийн CHECK) боловч түүний нэрлэсэн OAuth хаягуудад тийм шаардлага байгаагүй, ингэснээр
  код, verifier, токен шифрлэгдээгүй сувгаар явах боломжтой байв.
- **Зан төлөв:** нэвтрэлтийг эхлүүлээд 15 минутаас удсан хүн «Холбох»-ыг дахин дарна. Энэ хувилбар
  гарах мөчид явж байсан (хуучин хэлбэрийн state-тэй) нэвтрэлт мөн дахин эхэлнэ. `http` OAuth хаяг
  нэрлэдэг үйлчилгээ прод-д холбогдохгүй.
- **Хаана:** [`connector_oauth.go`](../backend/internal/workspace/person/connector_oauth.go)
  (`newState`, `stateLive`, `secureEndpoint`, `finishOAuth`). Migration байхгүй:
  `registry.person_connectors`-д хугацааны багана алга тул хугацааг state-ийн утгад хадгалсан — зөвхөн
  хадгалсантай яг тэнцүү state хүлээн авагддаг тул түүнээс уншсан цаг нь серверийн өөрийн бичсэн цаг.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. Шинэ тестүүд CI дээр ажиллана:
  [`connector_oauth_test.go`](../backend/internal/workspace/person/connector_oauth_test.go) (state-ийн
  цонхны хүснэгт, хаягийн хүснэгт, гурван дуудлага `http` хаягаас татгалзах) ба DB-тэй
  `TestAConnectorSignInLeftTooLongIsNotFinished`
  ([`connectors_db_test.go`](../backend/internal/workspace/person/connectors_db_test.go)).
- **Үлдсэн:** redirect-ээр `https`-ээс `http` рүү буух тохиолдлыг энэ засвар хаагаагүй (`netguard`
  клиентийн redirect-ийн дүрэм тусдаа ажил). Код солилцоо амжилтгүй болсон state хугацаа дуустал
  дахин ашиглагдах боломжтой хэвээр.
