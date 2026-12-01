### Changed — Modern-ийн маягт бүр shadcn-ий `Field` стандартаар, сонголт бүр `Combobox` (2026-12-01)

- **Юу:** `frontends/modern`-ийн маягтын талбар бүр `Field` + `FieldLabel` (дээр, зүүн тийш) + удирдлага +
  `FieldDescription`/`FieldError` (`aria-invalid`, `aria-describedby`); маягт доторх сонголт бүр `Combobox` (native
  `<select>`, маягтын `Select` үгүй болсон); бүлэг нь `FieldSet` + `FieldLegend`; удирдлагад өөрийн хүрээ, өнгө
  байхгүй. Хүснэгтийн мөр, хэрэгслийн мөрөн дэх ≤4 сонголттой шилжүүлэгч `Select` хэвээр.
- **Хаана:** 76 файл — профайлын мэдээлэл, байгууллага (элсэх хаалга, урилга), консол (оператор, зарлал,
  байгууллагын квот, тохиргоо, setup), нэвтрэх ба нууц үг (`password-form.tsx`, `new-password-fields.tsx`), тайлан
  (`report-forms.tsx`), App Store нийтлэгч (`publisher-dialogs.tsx`), Work, засаг захиргааны нэгж (`admin-units.tsx`).
- **Шалгасан:** tsc, 697 unit тест, lint (0 алдаа), prettier, i18n.
