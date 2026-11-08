### Added — Хөгжүүлэгч байгууллага суурьт (root tenant) (2026-11-08)

- **Юу:** deployment бүр migration-оос л онцгой эрхтэй нэг root tenant-тай болно —
  Гэрэгэ системс (регистр 6235972; мэдээллийг api.gerege.mn-ээс авсан). Консолд «эхний
  байгууллага үүсгэх» алхам байхгүй: оператор эхний админыг шууд энэ байгууллагын хуудаснаас нэмнэ.
- **Онцгой эрх:** `platform_admin` claim нь зөвхөн root-ийн админд очно (өмнө нь «хамгийн эртний
  байгууллага»); assistant connector-ийн client root-д харьяалагдана; root-ийг түдгэлзүүлэх, устгах,
  шилжүүлэхийг консол (409) ба DB trigger (`root_stays_root`) хоёулаа хориглоно.
- **Хаана:** migration `00195_the_developer_organisation.sql` (`registry.tenants.root`,
  `tenants_one_root`), `ssoprovider/claims.go`, `ssoprovider/connector.go`,
  `console/tenants/{bootstrap,lifecycle,deletion}.go`, `console/operator/tenantstate.go`; консолын
  «Эхлүүлэх» текст.
- **Ялгаа:** 00194-ийн «root» нь байгууллага бүрийн eID-ээр үүсгэсэн захирлын *үүрэг*; энэ нь
  deployment-ийн ганц *байгууллага* (`registry.tenants.root`). Хоорондоо хамааралгүй.
- **Хуучин deployment:** шинэ мөр үүсгэхгүй — хамгийн эртний байгууллага root болно
  (nexus.gerege.net дээр `gerege`, 6235972).
- **Шалгасан:** шинэ DB дээр migrate + `go test -p 1 ./...` бүгд ногоон, `tsc --noEmit`.
