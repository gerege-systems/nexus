import {
  Activity,
  AppWindow,
  ArchiveRestore,
  BarChart3,
  BookOpen,
  BookText,
  Boxes,
  Building2,
  Cable,
  Code2,
  Database,
  FileText,
  Fingerprint,
  GitBranch,
  Globe,
  History,
  KeyRound,
  Languages,
  Laptop,
  Layers,
  List,
  Lock,
  Mail,
  Map,
  Monitor,
  MonitorSmartphone,
  Network,
  Package,
  PenLine,
  Plug,
  Puzzle,
  Search,
  Server,
  ServerCog,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  TabletSmartphone,
  Terminal,
  TriangleAlert,
  Usb,
  type LucideIcon,
} from "lucide-react";

/** Each docs group's colour, icon and English name — the same on the door, down the side and on the page. */
const GROUP: Record<string, { tone: string; Icon: LucideIcon; en: string; about: [string, string] }> = {
  Танилцуулга: {
    tone: "tone-blue",
    Icon: BookOpen,
    en: "Introduction",
    about: ["Платформын тойм — долоон хэлээр.", "The platform overview — in seven languages."],
  },
  Платформ: {
    tone: "tone-violet",
    Icon: Building2,
    en: "Platform",
    about: ["Бүх зүйлийн суурь — урсгал, өгөгдөл, нэвтрэлт.", "The foundation — planes, data, sign-in."],
  },
  App: {
    tone: "tone-teal",
    Icon: Boxes,
    en: "Apps",
    about: ["Платформ дээр app бичиж, түгээх.", "Writing and shipping apps on the platform."],
  },
  Ажиллагаа: {
    tone: "tone-amber",
    Icon: ServerCog,
    en: "Operations",
    about: ["Ажиллуулах, эвдэрсэн үед сэргээх.", "Running it, and recovering when it breaks."],
  },
  "Дэд системүүд": {
    tone: "tone-gold",
    Icon: Cable,
    en: "Subsystems",
    about: ["Платформын өөрийн аппууд, тус бүр өөрийн дэд домэйн дээр.", "The platform's own apps, each on its own subdomain."],
  },
  "Гадны системүүд": {
    tone: "tone-slate",
    Icon: Plug,
    en: "External systems",
    about: [
      "Платформ ярьдаг гадны үйлчилгээ — юунд, тохиргоо хаана, унавал юу болох.",
      "The outside services the platform talks to — what for, where they are set, what happens when they fail.",
    ],
  },
  Клиент: {
    tone: "tone-sky",
    Icon: Code2,
    en: "Clients",
    about: ["Native бүрхүүл, mini app, орчуулга.", "Native shells, mini apps, translation."],
  },
  "Native Apps": {
    tone: "tone-pink",
    Icon: MonitorSmartphone,
    en: "Native apps",
    about: [
      "macOS, Windows, iOS, Android — нэг бүтээгдэхүүн, гурван зарчим.",
      "macOS, Windows, iOS, Android — one product, three principles.",
    ],
  },
  "Төслийн журам": {
    tone: "tone-red",
    Icon: ShieldCheck,
    en: "Project policy",
    about: ["Хөгжүүлэлт, аюулгүй байдал, түүх.", "Development, security, history."],
  },
};

export const groupOf = (name: string) =>
  GROUP[name] ?? { tone: "tone-blue", Icon: BookOpen, en: name, about: ["", ""] as [string, string] };

/**
 * The docs site's two languages, from the address: /docs/<page> is Mongolian,
 * /docs/<page>/en (and /docs/en for the door) English. Any other translation
 * (/docs/index/ar) is read with the English frame.
 */
export function docsLanguage(pathname: string): { slug: string | undefined; lang: string | undefined; english: boolean } {
  const [, , first, second] = pathname.split("/");
  if (first === "en" && !second) return { slug: undefined, lang: "en", english: true };
  return { slug: first, lang: second, english: !!second };
}

/** Where a page is in a language: the Mongolian original, or its English address. */
export const docHref = (slug: string, english: boolean) => `/docs/${slug}${english ? "/en" : ""}`;

/** Each page's icon in the side menu, as the design draws it; a page without one is a document. */
const PAGE_ICON: Record<string, LucideIcon> = {
  index: BookOpen,
  documents: List,
  architecture: Layers,
  diagrams: Network,
  identity: KeyRound,
  modules: Code2,
  distribution: Package,
  reports: BarChart3,
  signing: PenLine,
  packages: Package,
  operations: Server,
  runbooks: TriangleAlert,
  systems: Map,
  "systems-subdomains": Globe,
  "systems-console": Shield,
  "systems-monitoring": Activity,
  "systems-dwh": Database,
  "systems-backups": ArchiveRestore,
  "systems-docs": BookText,
  "systems-developer": Terminal,
  "systems-eid": Fingerprint,
  "systems-esign-hsm": Lock,
  "systems-gerege-core": Building2,
  "systems-app-store": Store,
  "systems-ai": Sparkles,
  "systems-notify": Mail,
  "shell-contract": Cable,
  "mini-apps": AppWindow,
  translation: Languages,
  native: MonitorSmartphone,
  "native-macos": Laptop,
  "native-windows": Monitor,
  "native-ios": Smartphone,
  "native-android": TabletSmartphone,
  "native-shell-kit": Puzzle,
  "native-token-kit": Usb,
  development: GitBranch,
  security: ShieldCheck,
  changelog: History,
};

export const pageIcon = (slug: string): LucideIcon => PAGE_ICON[slug] ?? FileText;
