"use client";

import { useEffect, useState } from "react";

import type { Service, ServiceId } from "@/features/landing/services-data";
import { useBrand } from "@/shared/brand-context";
import { Glyph, I, Mark, Tag, useSay, type Say, type Tone } from "@/shared/landing-kit";

/**
 * The rest of the deployment, around the platform: eID, the console and the
 * warehouse on one side, backups, monitoring and the manual on the other.
 *
 * Each card is the link to its service, in a new tab — these are separate
 * applications with their own sign-in. A service with no address is not drawn
 * (src/features/landing/services-data.ts reads them from the deployment's environment), except eID:
 * it is how every visitor signs in, so it is always named, and is a link only
 * when the deployment gives its address.
 */
export default function Services({ services }: { services: Service[] }) {
  const say = useSay();
  const brand = useBrand();
  // The platform's own address is wherever the reader is; read after
  // hydration, since the server cannot know which host it was asked by.
  const [host, setHost] = useState("");
  useEffect(() => setHost(window.location.host), []);
  const byId = new Map(services.map((service) => [service.id, service]));
  const card = (id: ServiceId) => {
    const service = byId.get(id);
    if (!service && id !== "eid") return null;
    const look = LOOK[id];
    const copy = look.copy(say);
    const Tagname = service ? "a" : "div";
    return (
      <Tagname
        key={id}
        className={`lx-box lx-ring__card t-${look.tone}`}
        {...(service ? { href: service.href, target: "_blank", rel: "noopener" } : {})}
      >
        <span className="lx-headrow">
          <span className="lx-icon lx-icon--lg lx-icon--soft">
            <Glyph d={look.icon} size={26} />
          </span>
          <span>
            <b className="lx-b19">{copy.name}</b>
            <span className="lx-mono lx-fg">{service ? new URL(service.href).host : "eidmongolia.mn"}</span>
          </span>
        </span>
        <p className="lx-body15">{copy.text}</p>
        <span className="lx-wrap lx-push">
          {copy.tags.map((tag) => (
            <span key={tag} className="lx-chip lx-chip--grey">
              {tag}
            </span>
          ))}
        </span>
      </Tagname>
    );
  };

  return (
    <section className="lx-s" id="services" aria-labelledby="lx-services-title">
      <div className="lx-center">
        <Tag>{say("NEXUS-ИЙГ ТОЙРСОН ҮЙЛЧИЛГЭЭ", "THE SERVICES AROUND NEXUS")}</Tag>
        <h2 className="lx-h2" id="lx-services-title">
          {say("Нэг платформ, ", "One platform, ")}
          <em>{say("зургаан хаяг", "six addresses")}</em>
        </h2>
        <p className="lx-p">
          {say(
            "Nexus бол ганц сайт биш. Хэсэг бүр өөрийн хаягтай, өөрийн хамгаалалттай — тиймээс нэг нь унавал нөгөө нь хамт унахгүй, нэг cookie бүх хаалгыг онгойлгохгүй.",
            "Nexus is not one site. Each part has its own address and its own guard, so one going down does not take another with it, and no single cookie opens every door.",
          )}
        </p>
      </div>
      <div className="lx-row lx-ring">
        <div className="lx-ring__side">{LEFT.map(card)}</div>
        <div className="lx-ring__hub">
          <Mark size={96} />
          <b className="lx-ring__name">{brand.name}</b>
          {host ? <span className="lx-chip lx-chip--white lx-mono t-blue">{host}</span> : null}
          <span className="lx-body14">
            {say(
              "Платформ өөрөө — вэб бүрхүүл ба /api/v1. Next.js + Go.",
              "The platform itself: the web shell and /api/v1. Next.js and Go.",
            )}
          </span>
          <span className="lx-ring__note">
            {say(
              "Хаягууд кодод биш, суулгацын тохиргоонд. Тохируулаагүй үйлчилгээ нүүрэнд харагдахгүй.",
              "The addresses live in the installation's settings, not in the code. A service that is not configured is not shown here.",
            )}
          </span>
        </div>
        <div className="lx-ring__side">{RIGHT.map(card)}</div>
      </div>
    </section>
  );
}

const LEFT: ServiceId[] = ["eid", "admin", "dwh"];
const RIGHT: ServiceId[] = ["backups", "monitor", "docs"];

const LOOK: Record<ServiceId, { tone: Tone; icon: string; copy: (say: Say) => { name: string; text: string; tags: string[] } }> = {
  eid: {
    tone: "eid",
    icon: I.fingerprint,
    copy: (say) => ({
      name: "eID Mongolia",
      text: say(
        "Иргэнийг таних үндэсний дэд бүтэц. Nexus нууц үг хадгалахын оронд түүнээс асууна — QR, регистр эсвэл App2App. Gerege-ийнх биш, улсынх.",
        "The national infrastructure for identifying a citizen. Instead of keeping passwords, Nexus asks it — by QR, by registry number or App2App. It is the state's, not Gerege's.",
      ),
      tags: ["QR", say("Регистрээр push", "Push by registry no."), "App2App", "PIN1 · PIN2"],
    }),
  },
  admin: {
    tone: "amber",
    icon: "M2 4h20v14H2zM8 22h8M12 18v4M7 9l3 2-3 2M13 13h4",
    copy: (say) => ({
      name: say("Операторын консол", "Operator console"),
      text: say(
        "Байгууллага үүсгэх, түр зогсоох, эрх олгох, аудит унших. Хэрэглэгчийн нэвтрэлтээс тусдаа бүртгэл, тусдаа cookie, хоёр дахь хүчин зүйл заавал.",
        "Create and suspend organisations, grant access, read the audit trail. Separate accounts and a separate cookie from the users' sign-in, and a second factor always.",
      ),
      tags: ["TOTP", say("4 үүрэг", "4 roles"), say("Аудиттай", "Audited")],
    }),
  },
  dwh: {
    tone: "teal",
    icon: I.database,
    copy: (say) => ({
      name: say("Дата агуулах", "Data warehouse"),
      text: say(
        "Үйл ажиллагааны системүүдээс цаг тутам ачаалж, бизнесийн нэр томьёогоор загварчилсан агуулах. Дээр нь BI самбар ба үгээр асуух AI — консолын операторын дансаар.",
        "A warehouse loaded hourly from the operational systems and modelled in the business's own terms. A BI dashboard and an AI you ask in words on top — with the console's operator account.",
      ),
      tags: [say("Цаг тутам", "Hourly"), "BI", "AI"],
    }),
  },
  backups: {
    tone: "red",
    icon: I.refresh,
    copy: (say) => ({
      name: say("Нөөцлөлт", "Backups"),
      text: say(
        "Өдөр бүр 02:45-д бүтэн dump, restic-ээр шифрлэж тусдаа сервер дээрх S3 руу. Сүүлийн нөөц, хэмжээ, сэргээлтийн туршилт — консолын дансаар нэг дэлгэцэнд; 26 цаг, 30 хоногийн дүрэмтэй.",
        "A full dump every day at 02:45, encrypted with restic and sent to S3 on a separate server. The last backup, its size and the restore tests on one screen, with the console's account — and the 26-hour, 30-day rule.",
      ),
      tags: ["restic", "S3", say("6 сар хадгална", "Kept 6 months")],
    }),
  },
  monitor: {
    tone: "sky",
    icon: I.pulse,
    copy: (say) => ({
      name: say("Хяналт", "Monitoring"),
      text: say(
        "API-ийн ачаалал, алдаа, p95, гадаад системүүд, дэд бүтэц, дохио — Prometheus-ээс хугацааны графикаар, консолын операторын дансаар. Хэмжигдээгүй зүйл эвдэрсэн ч мэдэгддэггүй.",
        "API load, errors and p95, the external systems, the infrastructure and the alerts — from Prometheus, over time, with the console's operator account. What is not measured breaks without anyone knowing.",
      ),
      tags: ["Prometheus", "Alertmanager", say("Консолын нэвтрэлт", "Console sign-in")],
    }),
  },
  docs: {
    tone: "violet",
    icon: I.book,
    copy: (say) => ({
      name: say("Баримт бичиг", "Documentation"),
      text: say(
        "Кодоос уншиж бичсэн архитектур, app бичих, танилт, ажиллагаа. Зорилго биш — одоогийн байдал. Долоон хэлээр.",
        "Architecture, writing an app, identity and operations, written from reading the code. How it is, not how it is meant to be. In seven languages.",
      ),
      tags: ["MkDocs", say("7 хэл", "7 languages"), say("Кодоос шалгагдсан", "Code-checked")],
    }),
  },
};
