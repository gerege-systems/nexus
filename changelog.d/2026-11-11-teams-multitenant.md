### Added — Teams: олон байгууллагын апп (2026-11-11)

- `EMBED_HOSTS`-ийн `teams` төрөлд `"tenant":"organizations"` — Teams Store-д гаргасан (multitenant)
  апп: ямар ч байгууллагын Entra ID токен өөрийн tenant-ын issuer-ээр шалгагдаж, холбоос тэр issuer-ийн
  дор хадгалагдана, тиймээс нэг tenant-аас шилжихэд өмнөх холбоос алдагдахгүй. Нэвтрэхийн өмнө e-ID-ээр
  нэг удаа холбох дүрэм хэвээр (`backend/internal/workspace/identity/embed.go`,
  [MINI_APPS.md](../docs/MINI_APPS.md#microsoft-teams)).
- Шалгасан: `go test ./internal/workspace/identity` (issuer сонголт, холбоосын түлхүүр, tenant-гүй токен).
