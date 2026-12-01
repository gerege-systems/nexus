/**
 * The words the primitives in this folder say on their own (aria-labels, "Close", the error state's
 * defaults) — in Mongolian, the words the former gerege-ui library's `mnStrings` gave through its provider.
 * They need no provider. The platform's own copy stays in src/shared/i18n.
 */
export const uiStrings = {
  alert: { dismiss: "Хаах" },
  dialog: { close: "Хаах" },
  sheet: { close: "Хаах" },
  toast: { close: "Хаах", region: "Мэдэгдлүүд" },
  command: { suggestions: "Санал болгох" },
  commandDialog: { title: "Командын самбар" },
  confirmationDialog: { confirm: "Баталгаажуулах", cancel: "Болих" },
  stepper: { label: "Явц", complete: "Бэлэн", current: "Одоогийн", upcoming: "Дараагийн" },
  topNav: { label: "Үндсэн" },
  sidebar: {
    label: "Үндсэн цэс",
    collapse: "Хажуугийн самбарыг хураах",
    expand: "Хажуугийн самбарыг дэлгэх",
    collapseShort: "Хураах",
  },
  select: { placeholder: "Сонгох…" },
  pagination: {
    showing: (from: number, to: number, total: number) => `${total}-с ${from}–${to}`,
    rowsPerPage: "Хуудсанд",
    first: "Эхний хуудас",
    last: "Сүүлийн хуудас",
    prev: "Өмнөх хуудас",
    next: "Дараагийн хуудас",
    page: (n: number) => `${n}-р хуудас`,
    perPage: (n: number) => `${n} / хуудас`,
    nav: "Хуудаслалт",
  },
  combobox: {
    placeholder: "Сонгох…",
    empty: "Илэрц алга",
    loadError: "Сонголтуудыг ачаалж чадсангүй.",
  },
  autocomplete: { keepTyped: "Жагсаалтад алга — бичсэнээр тань хадгална." },
  input: { clear: "Цэвэрлэх", showPassword: "Нууц үг харуулах", hidePassword: "Нууц үг нуух" },
  spinner: { loading: "Ачаалж байна" },
  errorState: {
    notFoundTitle: "Хуудас олдсонгүй",
    notFoundDescription: "Таны хайсан зүйл олдсонгүй.",
    serverTitle: "Алдаа гарлаа",
    serverDescription: "Бид шалгаж байна. Хэсэг хугацааны дараа дахин оролдоно уу.",
    genericTitle: "Гэнэтийн алдаа",
    genericDescription: "Энэ үйлдэл тасалдлаа.",
    forbiddenTitle: "Танд хандах эрх байхгүй",
    forbiddenDescription: "Админаас эрх нээлгэхийг хүснэ үү.",
    tryAgain: "Дахин оролдох",
  },
  table: { scrollRegion: "Гүйлгэх боломжтой хүснэгт" },
  chart: {
    series: "{n}-р цуваа",
    noData: "өгөгдөл алга",
    loading: "График ачаалж байна…",
    empty: "Харуулах өгөгдөл алга.",
    error: "Графикийг ачаалж чадсангүй.",
    viewAsTable: "Хүснэгтээр харах",
    hideTable: "Хүснэгтийг нуух",
    tableCaption: "{name} — өгөгдлийн хүснэгт",
    summary: "{name}: {count} цэг, мин {min}, макс {max}, сүүлийн {x}: {y}",
    point: "{x}: {y}",
    seriesNav: "{name}, {count} цэг. Сумны товчоор цэг хооронд шилжинэ.",
  },
  relativeTime: {
    justNow: "дөнгөж сая",
    minutesAgo: "{n} мин өмнө",
    hoursAgo: "{n} цаг өмнө",
    daysAgo: "{n} өдрийн өмнө",
    inMinutes: "{n} мин дараа",
    inHours: "{n} цагийн дараа",
    inDays: "{n} өдрийн дараа",
  },
} as const;

/** `formatString("{n} мин өмнө", { n: 3 })` → "3 мин өмнө"; an unknown key is left as written. */
export function formatString(template: string, values: Record<string, string | number | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = values[key];
    return value === undefined ? match : String(value);
  });
}
