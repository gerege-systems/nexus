### Security — Mini app-ын launch токен нэг удаа, холболт зөвхөн тэр хүнд (2026-12-23)

**Юу.**
- `POST /auth/embed/exchange`: `oidc` host-ийн launch токен нэг л удаа солигдоно; давтвал `401`.
- `EMBED_HOSTS`-ийн `oidc` host-д `"same_person": true`: анхны холболтыг зөвхөн launch токеныг нь гаргасан иргэн
  (`ge_id`) өөрийн e-ID-ээр хийнэ. Өөр хүний e-ID `403 SIGN_IN_REFUSED`, host дээр e-ID-гүй хүн `403 HOST_EID_REQUIRED`.
  Тавиагүй host-д зан төлөв хэвээр.

**Яагаад.** Токен URL-ийн fragment-аар ирж, 5 минут хүчинтэй тул хуулж авсан хүн дахин илгээж session авч чаддаг
байв. Мөн launch холбоосоо өөр хүнд илгээж, тэр хүн e-ID-ээр зөвшөөрвөл илгээгчийн host-ийн данс түүний дансанд холбогдож,
илгээгч цаашид түүгээр нэвтрэх боломжтой байв.

**Хаана.** `backend/internal/workspace/identity/embed.go`, `binding.go`; migration 00244 (`registry.embed_launches`);
[`docs/MINI_APPS.md`](../docs/MINI_APPS.md).

**Шалгалт.** `embed_launch_db_test.go`: issuer, audience, хугацаа, давталт (гарын үсгийг өөрөөр бичсэн ч), өөр хүний e-ID.
