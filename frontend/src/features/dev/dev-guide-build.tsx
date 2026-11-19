"use client";

import type { ReactNode } from "react";

import { I, useSay } from "@/shared/landing-kit";
import { CardGrid, Code, DocLink, Facts, PageBody, PageFoot, PageHead, Section, Steps } from "@/features/dev/developer-site";

/**
 * /dev/build — how an app reaches a Nexus platform: the hard rule (never in the
 * core), the three kinds (local, App Store, package), pkg/nexus, menus, the
 * App Store's publish flow, mini apps and the AI connector. Read from
 * docs/APPS.md, docs/MODULES.md, docs/PACKAGES.md, docs/systems/APP_STORE.md,
 * docs/MINI_APPS.md and docs/systems/AI_CONNECTORS.md.
 */

const prose = "max-w-[760px] text-[15px] leading-relaxed text-muted";
const mono = "font-mono text-[13px] text-foreground";

export default function DevGuideBuild() {
  const say = useSay();
  const c = (text: string) => <code className={mono}>{text}</code>;
  // say() takes strings; this is its twin for text with code in it.
  const mn = say("mn", "en") === "mn";
  const pick = (mnText: ReactNode, enText: ReactNode) => (mn ? mnText : enText);

  return (
    <PageBody>
      <PageHead
        eyebrow={say("Заавар · Апп", "Guide · Apps")}
        title={pick(
          <>
            Апп <span>өөрийн repo-д</span> бүтээх
          </>,
          <>
            Build apps <span>in your own repo</span>
          </>,
        )}
        lead={say(
          "Апп pkg/nexus-ийн нийтийн гэрээгээр бичигдэж, distribution-ий локал апп эсвэл App Store-оор платформд ирнэ.",
          "An app is written against pkg/nexus, the public contract, and reaches a platform as a distribution's local app or through the App Store.",
        )}
      />

      <Section
        id="rule"
        eyebrow={say("Хатуу дүрэм", "The hard rule")}
        title={say("Nexus бол цэвэр цөм", "Nexus is a bare core")}
        lead={say(
          "Nexus repo-д бизнесийн модуль, апп — демо, туршилтын апп ч — бичихгүй, нэмэхгүй.",
          "No business module or app — not even a demo or a test app — is written into the Nexus repo.",
        )}
      >
        <p className={prose}>
          {say(
            "Цөм зөвхөн олон апп ашиглах ерөнхий чадварыг эзэмшинэ: танилт ба эрх, байгууллага ба хүн, апп суулгах механизм, цэс, хүсэлт ба мэдэгдэл, файл, гарын үсэг, тайлан, AI, консол. Шинэ зүйл нэг асуултаар шийдэгдэнэ: олон апп ашиглах ерөнхий чадвар уу, эсвэл нэг бизнесийн домэйн уу? Домэйн бол цөмд орохгүй.",
            "The core owns only what many apps share: identity and permissions, organisations and people, installing apps, menus, requests and notifications, files, signing, reports, AI and the console. One question decides anything new: a general capability many apps use, or one business domain? A domain stays out of the core.",
          )}{" "}
          <DocLink slug="apps">{say("APPS.md §0", "APPS.md §0")}</DocLink>
        </p>
      </Section>

      <Section
        id="kinds"
        eyebrow={say("Гурван хэлбэр", "Three kinds")}
        title={say("Апп хаанаас ирэх вэ", "Where an app comes from")}
        lead={say(
          "Ялгаа нь зөвхөн хаанаас ирэх нь: суулгах, эрх, цэс, хүсэлт, migration — бүгд ижил дүрэмтэй.",
          "Only the source differs: installing, permissions, menus, requests and migrations follow the same rules.",
        )}
      >
        <CardGrid
          items={[
            {
              tone: "teal",
              icon: I.building,
              title: say("Локал апп", "Local app"),
              tag: "host.Options",
              text: say(
                "Distribution-ий repo-д, түүний каталогт бүртгэгдэнэ. Зөвхөн тэр платформд үйлчилнэ.",
                "Lives in a distribution's repo and its catalogue. Serves only that platform.",
              ),
            },
            {
              tone: "blue",
              icon: I.shieldTick,
              title: say("App Store апп", "App Store app"),
              tag: "pkg/nexus",
              text: say(
                "Өөрийн repo-д. Гарын үсэгтэй каталогоор түгээгдэж, review-ээр нийтлэгдэнэ.",
                "Its own repo. Shipped through the signed catalogue, published after review.",
              ),
            },
            {
              tone: "violet",
              icon: I.servers,
              title: say("Багц апп", "Package app"),
              tag: 'type: "package"',
              text: say(
                "Container image. Платформ кодоо binary-д нэмэлгүйгээр татаж өөрөө ажиллуулна.",
                "A container image. The platform pulls and runs it — no code added to the host binary.",
              ),
            },
          ]}
        />
        <div className="mt-4">
          <Facts
            rows={[
              [
                say("Локал апп", "Local app"),
                pick(
                  <>
                    Бүртгэл: {c("catalog/apps.json")} + {c("catalog/manifests/")}, эсвэл distribution-ий код. Шинэчлэлт платформын
                    release-тэй хамт. Хяналт — платформын баг. Core апп болгож болно ({c("host.Options.CoreApps")}).
                  </>,
                  <>
                    Registered in {c("catalog/apps.json")} + {c("catalog/manifests/")}, or the distribution’s code. Updates ship with the
                    platform’s release. Reviewed by the platform’s own team. Can be a core app ({c("host.Options.CoreApps")}).
                  </>,
                ),
              ],
              [
                say("App Store апп", "App Store app"),
                say(
                  "Бүртгэл: App Store-ын registry (гарын үсэгтэй каталог). Каталогийг авсан бүх платформд суулгагдана. Шинэ хувилбар нийтлэгдмэгц шинэчлэгдэнэ. Хяналт — App Store-ын review. Ижил id-тай бол App Store-ын хувилбар давуу.",
                  "Registered in the App Store registry (a signed catalogue). Installable on every platform that takes the catalogue. Updates as soon as a new version is published. Reviewed by the App Store. With the same id, the App Store's version wins.",
                ),
              ],
              [
                say("Багц апп", "Package app"),
                pick(
                  <>
                    {c("package.image")} нь заавал {c("repository@sha256:…")}. package-runner image-ийг татаж, {c("nexus_pkg_<slug>")}{" "}
                    schema, RLS-тэй өөрийн role-оор ажиллуулна. API {c("/api/v1/apps/<slug>/api/")}, дэлгэц {c("/ui/entry.js")}, health{" "}
                    {c("GET /healthz")}. {c("PACKAGES_ENABLED=true")} үед л суулгагдана.
                  </>,
                  <>
                    {c("package.image")} must be {c("repository@sha256:…")}. package-runner pulls it and runs it with its own role and{" "}
                    {c("nexus_pkg_<slug>")} schema under RLS. API at {c("/api/v1/apps/<slug>/api/")}, screens from {c("/ui/entry.js")},
                    health at {c("GET /healthz")}. Installed only where {c("PACKAGES_ENABLED=true")}.
                  </>,
                ),
              ],
            ]}
          />
        </div>
      </Section>

      <Section
        id="pkg-nexus"
        eyebrow="pkg/nexus"
        title={say("Хамгийн бага апп", "The smallest app")}
        lead={say(
          "main.go дотор хэдхэн мөр. Апп цөмтэй зөвхөн pkg/nexus-ээр харилцана: internal/, distribution-ий код, өөр аппын хүснэгтэд хүрэхгүй.",
          "A few lines in main.go. An app talks to the core only through pkg/nexus: never internal/, a distribution's code or another app's tables.",
        )}
      >
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          <Code
            label="main.go"
            code={`func main() {
    if err := host.Run(host.Options{
        Modules: func(p nexus.Platform) { mymodule.New(p) }, // calls nexus.Register
    }); err != nil {
        log.Fatal(err)
    }
}`}
          />
          <Code
            label="pkg/nexus — Module"
            code={`type Module interface {
    ID() string
    Name() string
    Version() string
    Dependencies() []Dependency
    Permissions() []PermissionDefinition
    Menus() []MenuDefinition
    RegisterRoutes(r chi.Router, workspaceAuth func(http.Handler) http.Handler)
}`}
          />
        </div>
        <p className={`${prose} mt-4`}>
          {pick(
            <>
              Manifest-д заавал: {c("id")} ({c("<улс>.<байгууллага>.<апп>")}), {c("name")}, {c("short_name")} (12 үсэг хүртэл),{" "}
              {c("version")} (semver), {c("platform")}, {c("surfaces")}, {c("labels.mn")}. Өгөгдөл аппын өөрийн schema-д, өөрийн
              migration-оор. Эрхийг {c("Permissions")}-ээр ({c(".read")}/{c(".manage")}) платформд даалгана.
            </>,
            <>
              The manifest must carry {c("id")} ({c("<country>.<org>.<app>")}), {c("name")}, {c("short_name")} (up to 12 letters),{" "}
              {c("version")} (semver), {c("platform")}, {c("surfaces")} and {c("labels.mn")}. Data lives in the app’s own schema, with its
              own migrations. Permissions are handed to the platform through {c("Permissions")} ({c(".read")}/{c(".manage")}).
            </>,
          )}
        </p>
      </Section>

      <Section
        id="menus"
        eyebrow={say("Цэс", "Menus")}
        title={say("Бүлгээ дотор нь юу байгаагаар нэрлэ", "Name each group by what is in it")}
        lead={say(
          "Платформ «Модуль / Тохиргоо» гэсэн тогтмол бүлэг өгөхгүй. Бүлэг нь path-гүй мөр; дэлгэц бүр parent_id-ээр өөрийн аппын бүлгийг нэрлэнэ. Монгол нэр labels-д.",
          "The platform gives no fixed “Modules / Settings” group. A group is a row with no path; every screen names its own app's group with parent_id. Mongolian names go in labels.",
        )}
      >
        <Code
          label="manifest.json — menus"
          code={`"menus": [
  { "id": "contracts", "label": "Contracts", "labels": { "mn": "Гэрээ" }, "icon": "file-text", "order": 10 },
  { "id": "contract_list", "parent_id": "contracts", "label": "All contracts",
    "labels": { "mn": "Бүх гэрээ" }, "path": "/apps/contracts", "icon": "list", "order": 10 }
]`}
        />
        <p className={`${prose} mt-4`}>
          {pick(
            <>
              Ирсэн, Илгээсэн, Тохиргоог апп өөрөө зурахгүй — {c('place: "inbox"')}, {c('"outbox"')}, {c('"settings"')}. Иргэнд үзүүлэх
              үйлчилгээ бүр {c('place: "services"')} + {c("description")}.
            </>,
            <>
              An app draws no inbox, outbox or settings of its own — it uses {c('place: "inbox"')}, {c('"outbox"')}, {c('"settings"')}.
              Every service offered to citizens is declared with {c('place: "services"')} + {c("description")}.
            </>,
          )}
        </p>
      </Section>

      <Section
        id="publish"
        eyebrow="App Store"
        title={say("Нийтлэх урсгал", "The publish flow")}
        lead={say(
          "Илгээх нь нийтлэх биш: хүн review хийж байж нийтлэгдэнэ. Каталогийн гарын үсэг таарахгүй бол нэг ч талбар платформд хүрэхгүй.",
          "Submitting is not publishing: a person reviews before it goes live. If the catalogue's signature does not match, not one field reaches a platform.",
        )}
      >
        <Steps
          items={[
            {
              title: say("Бэлдэх", "Prepare"),
              text: say(
                "Manifest бүрэн; багц бол image-ийг digest-ээр түгжинэ.",
                "A complete manifest; a package pins its image by digest.",
              ),
            },
            {
              title: say("Илгээх", "Submit"),
              text: pick(
                <>
                  Manifest-ийг тамгалж {c("/account/publishing")}-ээр илгээнэ → {c("in_review")}.
                </>,
                <>
                  Seal the manifest and submit it at {c("/account/publishing")} → {c("in_review")}.
                </>,
              ),
            },
            {
              title: "Review",
              text: say("App Store-ын хянагч шалгаад нийтэлнэ.", "An App Store reviewer checks it and publishes."),
            },
            {
              title: say("Суулгах", "Install"),
              text: say(
                "Платформууд дараагийн sync-ээр авч, консолоос нэмнэ; байгууллагууд суулгана.",
                "Platforms pick it up on their next sync and add it from the console; organisations install it.",
              ),
            },
          ]}
        />
      </Section>

      <Section
        id="mini-apps"
        eyebrow={say("Бусад зам", "Other ways in")}
        title={say("Mini app ба AI холбогч", "Mini apps and the AI connector")}
      >
        <CardGrid
          items={[
            {
              tone: "sky",
              icon: I.link,
              title: "Mini app",
              tag: 'external.embed: "iframe"',
              doc: "mini-apps",
              text: pick(
                <>
                  Өөрийн вэб аппаа {c('type: "external"')} болгон бүртгэвэл бүрхүүл {c("/apps/ext/<slug>")}-д frame-ээр нээнэ. Апп{" "}
                  {c("/miniapp-sdk.js")}-ийг ачаалж {c("ready")}, {c("setTitle")}, {c("openLink")}, {c("theme")}, {c("close")} дуудна.
                </>,
                <>
                  Register your web app as {c('type: "external"')} and the shell opens it in a frame at {c("/apps/ext/<slug>")}. The app
                  loads {c("/miniapp-sdk.js")} and calls {c("ready")}, {c("setTitle")}, {c("openLink")}, {c("theme")}, {c("close")}.
                </>,
              ),
            },
            {
              tone: "violet",
              icon: I.sparkle,
              title: say("AI холбогч (MCP)", "AI connector (MCP)"),
              tag: "nexus.send",
              doc: "systems-ai-connectors",
              text: pick(
                <>
                  Nexus бол MCP сервер: Claude, ChatGPT, Gemini {c("send_to_nexus")} хэрэгслээр хүний «AI-аас ирсэн» руу илгээнэ. Нэвтрэлт
                  нь платформын OAuth, scope {c("nexus.send")}.
                </>,
                <>
                  Nexus is an MCP server: Claude, ChatGPT and Gemini send to a person’s “From AI” with the {c("send_to_nexus")} tool.
                  Sign-in is the platform’s OAuth, scope {c("nexus.send")}.
                </>,
              ),
            },
          ]}
        />
      </Section>

      <PageFoot
        docs={[
          { slug: "apps", label: say("Шинэ апп хөгжүүлэх дүрэм", "Rules for a new app") },
          { slug: "modules", label: say("App бичих", "Writing an app") },
          { slug: "packages", label: say("Багц апп", "Package apps") },
          { slug: "systems-app-store", label: "App Store" },
          { slug: "mini-apps", label: "Mini App" },
          { slug: "systems-ai-connectors", label: say("AI холбогч", "AI connectors") },
        ]}
      />
    </PageBody>
  );
}
