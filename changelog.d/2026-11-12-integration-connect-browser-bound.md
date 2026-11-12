### Security — Байгууллагын холбогчийн OAuth холболт эхлүүлсэн хөтөчдөө уягдана (2026-11-12)

- **Юу:** `POST /integrations/{id}/connect` нь state-ийг богино хугацааны (state-ийн TTL, 15 мин), HttpOnly,
  SameSite=Lax, зөвхөн callback-ийн замд хамаарах `integration_flow` cookie-д тавина.
  `GET /integrations/oauth/callback` нь state-ийг зөвхөн тэр cookie нь адил хөтөчид зарцуулна; cookie байхгүй
  эсвэл өөр бол урьдын алдааны хуудас руу (`connected=0`, шалтгаан нь «өөр хөтөчид эхэлсэн») буцааж,
  state-ийг **зарцуулахгүй** — эхлүүлсэн хөтөч холболтоо дуусгаж чадна. Cookie callback бүрд арилна.
- **Яагаад:** state нэг удаагийн, PKCE-тэй байсан ч ямар хөтөч эхлүүлснийг заадаггүй байв — өөр хүний
  зөвшөөрлийн холбоосыг нээсэн хүн өөрийн Drive/Dropbox бүртгэлийг тэр хүний байгууллагад холбож чаддаг байв.
- **Зан үйл өөрчлөгдсөн:** холболтыг эхлүүлсэн хөтөчдөө л дуусгана (зөвшөөрлийн холбоосыг өөр хөтөч, төхөөрөмж рүү
  хуулбал татгалзана). Хоёр холболтыг нэг хөтөчид зэрэг эхлүүлбэл зөвхөн сүүлийнх нь дуусна.
  `INTEGRATION_OAUTH_ORIGIN` нь хөтөч API-г дууддаг host байх ёстой (`.env.example`).
- **Хаана:** `backend/internal/workspace/integration/handlers.go`, `oauth.go`; migration байхгүй.
- **Шалгалт:** `connect_flow_test.go` — cookie-гүй ба өөр cookie-тэй callback татгалзаж state үлдэнэ, provider-т
  код илгээгдэхгүй; эхлүүлсэн хөтөчийн callback `connected=1`, state зарцуулагдана; cookie-ийн шинж чанар.
- **Загвар:** нэвтрэлтийн `ssoclient`-ийн flow cookie-тэй ижил (`httpx.SetCookie`). Хүний MCP холбогчийн урсгал
  (`person/connector_oauth.go`) кодоо session дотроос дуусгадаг тул аль хэдийн уягдсан.
