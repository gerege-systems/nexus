import type { ShellLine } from "@/shell/shell";

/**
 * Шугам бүрийн нүүр дэлгэцийн агуулга.
 *
 * Шугамууд өнгө, гарчгаараа биш **байрлалаараа** ялгаатай: хүн тухайн
 * төхөөрөмжтэй бие махбодоор хэрхэн харьцдаг вэ гэдэг нь дэлгэцийн нягтрал,
 * товчны хэмжээ, юуг эхэнд тавихыг шийднэ. Ширээн дээрх Mac ба зогсож байгаа
 * хүний хүрдэг kiosk хоёр ижил дэлгэц байх ёсгүй.
 *
 * Яг тэр шалтгаанаар Mac ба Windows хоёр НЭГ дэлгэц: хүн тэр хоёрын аль
 * дээр нь ч сандал дээр суугаад, гар талдаа байлгаж ажилладаг. Тэдгээрийг
 * тусад нь бичих гэсэн оролдлого нь ижил дэлгэцийг өөр үгээр хоёр удаа
 * бичихэд хүргэсэн. Платформ ялгах шаардлага үнэхээр гарвал бүрхүүл
 * `window.GeregeShell.platform`-оор өөрийгөө хэлдэг — дэлгэц дотроос
 * салаалж болно.
 */
export type LinePosture = "desk" | "hand" | "public";

export interface LineContent {
  /** Тамганы дээрх мөр — шугамыг нэрлэнэ. Гарчиг, тайлбарын хамт толь бичгийн түлхүүр. */
  eyebrow: string;
  title: string;
  lede: string;
  posture: LinePosture;
  /**
   * Тухайн шугамын хайлш. Гэрэгэ нь зэрэг тус бүрдээ өөр металлаар цутгагдаж
   * байсан — хараад л алийг нь барьж байгаагаа мэднэ. Энд ч мөн адил: парк
   * удирддаг хүн зургаан дэлгэцийг өнгөөр нь ялгана.
   *
   * Гэрэлтэй ба харанхуй хоёуланд уншигдахын тулд бүгд дунд өнгөтэй.
   */
  alloy: string;
  alloyRGB: string;
}

export const LINE_ORDER: ShellLine[] = ["desktop", "mobile", "kiosk"];

export const LINES: Record<ShellLine, LineContent> = {
  desktop: {
    eyebrow: "line.desktop.eyebrow",
    title: "line.desktop.title",
    lede: "line.desktop.lede",
    posture: "desk",
    alloy: "#6B7A99",
    alloyRGB: "107 122 153",
  },
  mobile: {
    eyebrow: "line.mobile.eyebrow",
    title: "line.mobile.title",
    lede: "line.mobile.lede",
    posture: "hand",
    alloy: "#0E9AA7",
    alloyRGB: "14 154 167",
  },
  kiosk: {
    eyebrow: "line.kiosk.eyebrow",
    title: "line.kiosk.title",
    lede: "line.kiosk.lede",
    posture: "public",
    alloy: "#C8791A",
    alloyRGB: "200 121 26",
  },
};

export function isLine(value: string): value is ShellLine {
  return value in LINES;
}
