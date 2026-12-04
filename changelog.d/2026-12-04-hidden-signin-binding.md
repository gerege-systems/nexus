### Security — нууц нэвтрэх зам (Hidden) хөтөчтэй холбогдлоо (2026-12-04)

- **Өмнө:** `SignInButton.Hidden` нэвтрэлт `federated.SignIn`-ээс шууд `signInSocial` руу орж,
  ямар хөтөч эхлүүлсэнийг шалгадаггүй байв. Нэг хүний чатад баталсан нэвтрэх холбоосыг өөр
  хүнд дамжуулбал холбогдоогүй identity-д хүлээн авагчийн хөтөчид `gerege_bind` cookie тавигдаж,
  түүний e-ID зөвшөөрлөөр илгээгчийн identity хүлээн авагчийн бүртгэлд холбогдох (binding.go-д
  тайлбарласан халдлага), холбогдсон identity-д login CSRF болох боломжтой байв.
- **Одоо:** дистрибьюшн `FederatedSignIn.Begin`-ийг хэрэглэгчийн хөтөчөөс дуудаж, богино
  хугацаатай `gerege_signin_start_<digest>` cookie (эхлэл бүрд тусдаа, хоёр tab бие биеэ дарахгүй; SameSite=Lax, HttpOnly) авч, буцаасан start-ыг
  өөрийн урсгалаар дамжуулж `FederatedIdentity.Start`-д өгнө. `SignIn` Hidden товчинд cookie
  ба start таарахыг шаардаж (таарахгүй бол `not_from_this_site`), нэг удаа зарцуулна.
- **Яагаад:** дамжуулсан холбоос өөр хөтөчид нэвтрэлт/холболт үүсгэхгүй байх.
- **Хаана:** `backend/pkg/nexus/signin.go` (API нэмэлт; `testdata/api.txt`, `api_changes.txt`),
  `backend/internal/workspace/identity/federated.go`, `federated_e2e_test.go`.
- **Нийцэл:** Hidden товчтой дистрибьюшн `Begin` дуудаж `Start` дамжуулах ёстой; эс бөгөөс
  Hidden нэвтрэлт татгалзагдана. Бусад товч өөрчлөгдөхгүй.

Шалгасан: статик уншилт, `gofmt -l`; тест CI дээр (локалд ажиллуулаагүй).
