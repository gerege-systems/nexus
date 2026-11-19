### Fixed — Teams багцын анхдагч хост ажилладаггүй хаяг байсан (2026-11-19)

- **Юу:** `scripts/teams-package.mjs`-ийн `--domain` анхдагч `embed.nexus.gerege.net` байсан — цөмийн суулгацад embed
  шугам байхгүй тул тэр хаягаар бүтээсэн багц ажиллахгүй. Одоо `--domain` заавал (distribution-ий амьд embed
  шугам, жишээ нь `embed.docarys.mn`); өгөөгүй бол тодорхой алдаа. `messages/handlers.go`-ийн «polling» гэсэн
  хуучирсан тайлбар live урсгал (`/api/v1/me/live`)-ыг заадаг болов.
- **Шалгасан:** `check-teams-package.mjs`, `--domain`-гүй ажиллуулахад алдаа, `go build`.
