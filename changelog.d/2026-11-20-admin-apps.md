### Changed — classic: консолын аппууд админ порталд (2026-11-20)

- **Юу:** нөөцлөлт, агуулах (DWH), мониторингийн апп `src/portals/admin/{backups,dwh,monitor}`-д; route бүлэг
  `(console)` → `(admin)`. Хаяг, хост, session өөрчлөгдөөгүй.
- **Яагаад:** «console» гэдэг үг хоёр өөр зүйлийг нэрлэж байв — одоо зөвхөн операторын консол.
  [Гурван портал](../docs/PORTALS.md)-ын 4-р алхам.
- **Distribution-д:** `features/backups|dwh|monitor` → `portals/admin/…`, `app/(console)` → `app/(admin)`.
