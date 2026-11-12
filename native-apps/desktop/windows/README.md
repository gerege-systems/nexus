# Nexus Work — Windows клиент (NexusDesktop)

C# / WinUI 3 (.NET 8, Windows App SDK) дээрх нимгэн бүрхүүл, macOS аппын ихэр: native e-ID
нэвтрэлт, дараа нь вэбийн Work (`/work`) WebView2 дотор. **First-party** клиент — RP secret,
HMAC device secret, API түлхүүр байхгүй; backend-тэй ярих цорын ганц service нь
`CitizenAuthService` (`POST /api/v1/auth/eid/start`, `start-id`, `poll`, `qr`).

Бүрэн баримт (стек, solution-ийн бүтэц, тохиргоо, аюулгүй байдал, USB токен, MSIX, тест):
[docs/native/WINDOWS.md](../../../docs/native/WINDOWS.md). Дөрвөн клиентийн нийтлэг зарчим:
[native клиентүүд](../../README.md). MSIX багцлах: [tools/README.md](tools/README.md).

2026-11-12 хүртэл энэ файл апп порт хийгдсэн өмнөх бүтээгдэхүүнийг (RP header `X-RP-Client`,
HMAC, `PasswordVault`, Windows Hello, FCM, `/rp/v1`) тайлбарладаг байв — тэдгээрийн аль нь ч
энэ кодод байхгүй. [BACKEND-INTEGRATION.md](BACKEND-INTEGRATION.md) нь тэр шилжилтийн түүхэн
тэмдэглэл.

## Барих

```powershell
dotnet restore
dotnet build NexusDesktop.sln -c Debug /p:Platform=x64
dotnet test
```

Visual Studio 2022 17.10+ (*Windows application development*), startup төсөл
`NexusDesktop.Client`. macOS дээр WinUI/MSIX барих боломжгүй — CI-ийн `windows` job
(`.github/workflows/native-clients.yml`) Release-ээр барьж тестийг гүйлгэнэ.
