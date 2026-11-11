### Changed — «Мессеж» нь «Харилцаа» боллоо, board дээр header-ийн хэсэг, нүүр хуудас (2026-11-11)

- **Нэр:** цэс, header, хуудасны гарчиг дахь «Мессеж» нь «Харилцаа» (en: Communication) болов
  (`backend/internal/workspace/menu/menu.go`, `messages.view.title`). Ярианы tab нь «Мессеж» хэвээр.
- **Board (Easy):** header-ийн хэсгүүд Харилцаа · Үйлчилгээ · Самбар · Тохиргоо. Харилцаа нь board-ын
  нүүр: Classic самбар (`/account/dashboard`, `/organisation/dashboard`) болон лого тийш хүргэнэ.
  Таван tab нь board-ын бусад дэлгэцийн адил зүүн цэс (`features/board/side-menu`), утсан дээр tile-ийн мөр.
- **Classic:** tab-ууд гарчгийн доор нэртэй, хүсэлтийн төлөвийн шүүлтүүр тэр мөрийн төгсгөлд, хоёулаа
  нэг загвартай (`shared/messages-shell`). Цэсэнд «Үйлчилгээ» «Хэрэглэгчид»-ийн дээр.
- **Утас:** ажлын орчин солих нь header-ээс дансны цэсний «Ажлын орчин солих» мөр рүү шилжив
  (`shell/phone-account-menu`); header-т орчны нэр зөвхөн мэдээлэл болж үлдэнэ.
- Шалгасан: локал дээр Classic, board, утасны өргөнөөр; frontend 565/565, backend menu тест.
