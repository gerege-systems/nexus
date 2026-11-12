### Security — Байгууллагын холбогчийн OAuth холболт эхлүүлсэн хүний session-д уягдана (2026-11-12)

- **Юу:** `GET /integrations/oauth/callback` нь state-ийг зөвхөн тэр холболтыг эхлүүлсэн хүний, тэр
  байгууллага дахь session-тэй хүсэлтэд зарцуулна. Хэн, аль байгууллагад эхлүүлснийг state-ийн мөр
  (`workspace.integration_oauth_states.user_id`, `tenant_id`) аль хэдийн хадгалдаг; callback session cookie-г
  өөрөө уншиж (`auth.SessionStore.Resolve`) тулгана. Session байхгүй, өөр хүнийх, эсвэл ижил хүний өөр
  байгууллагын session бол урьдын алдааны хуудас руу (`connected=0`, шалтгаан нь «өөр нэвтрэлтээр эхэлсэн»)
  буцааж, state-ийг **зарцуулахгүй** — эхлүүлсэн хүн холболтоо дуусгаж чадна.
- **Яагаад:** state нэг удаагийн, PKCE-тэй байсан ч хэн буцаж ирснийг заадаггүй байв — өөр хүний
  зөвшөөрлийн холбоосыг нээсэн хүн өөрийн Drive/Dropbox бүртгэлийг тэр хүний байгууллагад холбож чаддаг байв.
- **Хянагчийн олдвороор засагдсан (2026-11-13):** эхний хувилбар state-ийг `POST /connect`-ийн хариунд
  тогтмол нэртэй `integration_flow` cookie-д тавьдаг байв. Тэр cookie нь connect дуудсан host дээр л
  тогтдог тул callback өөр host дээр (`PUBLIC_ORIGIN` / `INTEGRATION_OAUTH_ORIGIN`) буувал хүрдэггүй, мөн
  зэрэг эхэлсэн хоёр холболт нэг нэгнийхээ cookie-г дарж бичдэг байв. Cookie-г бүрмөсөн авч хаясан:
  - **Олон холболт зэрэг:** state бүр өөрийн мөрөөр тулгагдах тул хоёулаа дуусна.
  - **Өөрийн домэйнтэй distribution:** өөрийн `PUBLIC_ORIGIN`-тэй тул callback нь shell ба session cookie-той
    ижил host дээр буудаг; SameSite=Lax session cookie нь provider-оос буцах top-level GET-д явдаг.
  - **Callback-ийн host-оос өөр host дээр эхлүүлбэл** (нэмэлт alias, төхөөрөмжийн мөр, `INTEGRATION_OAUTH_ORIGIN`
    өөр host-той dev): тэр хүн callback-ийн host дээр мөн нэвтэрсэн (ижил байгууллагад) бол дуусна, үгүй бол
    татгалзана. Callback буцаадаг тохиргооны дэлгэц (`PUBLIC_ORIGIN`) ч тэр session-гүйгээр ажиллахгүй.
    «Callback-ийн host-оор дамжсан GET эхлэл cookie тавиад provider руу чиглүүлэх» хувилбарыг авсангүй: тэр
    холбоос өөрөө дамжуулж болох тул халдлагыг буцааж нээнэ.
- **Зан үйл өөрчлөгдсөн:** зөвшөөрлийн холбоосыг өөр хөтөч рүү хуулбал тэнд ижил хүн, ижил байгууллагад
  нэвтэрсэн бол л дуусна. `INTEGRATION_OAUTH_ORIGIN` дээр хүн нэвтэрсэн байх ёстой (`.env.example`).
- **Хаана:** `backend/internal/workspace/integration/handlers.go` (`startedBySession`, `NewHandler`-д
  `SessionResolver`), `oauth.go` (`startedBy`), `backend/internal/server/app/wire.go`; migration байхгүй.
- **Шалгалт:** `connect_flow_test.go` — session-гүй, байхгүй token, хамт ажиллагчийн, өөр байгууллагын session-тэй
  callback татгалзаж state үлдэнэ, provider-т код илгээгдэхгүй; зэрэг эхэлсэн хоёр холболт хоёулаа `connected=1`;
  эхлүүлсэн session болон callback-ийн host дээрх ижил хүний өөр session хоёулаа дуусгана; connect cookie тавихгүй.
- **Загвар:** хүний MCP холбогчийн урсгал (`person/connector_oauth.go`) кодоо session дотроос дуусгадаг тул
  аль хэдийн уягдсан.
