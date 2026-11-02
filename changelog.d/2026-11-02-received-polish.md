### Fixed — «AI-аас ирсэн»-ийн давхар гарчиг, MCP хуудасны ChatGPT заавар (2026-11-02)

- Claude, ChatGPT агуулгаа гарчгаараа эхлүүлдэг тул хуудсан дээр гарчиг хоёр удаа гардаг байв. Эхний
  гарчиг нь хуудасны гарчиг (эсвэл түүний эхлэл) бол харуулахгүй (`withoutTitle`,
  `frontend/src/features/received/markdown.ts`).
- mcp.nexus.gerege.net: ChatGPT-ийн цэс хувилбараас хамаарч «Apps», «Connectors», «Integrations →
  Plugins» гэж өөр байдаг тул заавар Settings-ийн хайлтаар Developer mode-ийг олохыг зааж байна;
  утсан дээр header-ийн «AI-аас ирсэн» товч тасардаг байсныг нуусан.
- Шалгалт: `withoutTitle`-ийн тест; header 390 ба 1280px-д зургаар; frontend тест бүгд.
