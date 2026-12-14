### Security — Go 1.26.12, golang.org/x/net 0.64.0 (2026-12-14)

- **Юу:** `backend/go.mod`-ийн `toolchain` go1.26.11 → go1.26.12, `golang.org/x/net` v0.63.0 → v0.64.0
  (`x/crypto` v0.60.0 дагаж ахисан).
- **Яагаад:** govulncheck GO-2026-7052, GO-2026-7051 (HTTP/2; `net/http` ба `x/net`)-ийг дуудагдах замтай гэж
  мэдээлж, Security workflow `main` болон нээлттэй PR бүр дээр улаан болсон.
- **Шалгасан:** `go build ./...` (darwin, linux/amd64), `ENVIRONMENT=test go test ./...` ногоон; govulncheck-ийг CI
  ажиллуулна.
