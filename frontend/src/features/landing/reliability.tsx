"use client";

import { Glyph, I, Tag, useSay, type Tone, min } from "@/shared/landing-kit";

/** Load, failure and disaster: the shedder, the backups, the alerts. */
export default function Reliability() {
  const say = useSay();
  const cards: { tone: Tone; icon: string; big: string; title: string; text: string; foot: string }[] = [
    {
      tone: "blue",
      icon: I.gauge,
      big: "1000",
      title: say("Зэрэг хүсэлтийн тааз", "A ceiling on concurrent requests"),
      foot: "LoadShedder",
      text: say(
        "Түүнээс хойш шууд 503 — дараалал уртсаж бүгд хүлээхээс, зарим нь шууд хариу авах нь дээр.",
        "Past it, an immediate 503: better that some get an answer now than everyone waits in a growing queue.",
      ),
    },
    {
      tone: "teal",
      icon: I.refresh,
      big: "03:15",
      title: say("Өдөр бүрийн нөөц", "A backup every day"),
      foot: "restic · age · off-site",
      text: say(
        "Хостоос гарахаас өмнө шифрлэгдэж, эх сервер устгаж чадахгүй газар хадгалагдана.",
        "Encrypted before it leaves the host, and kept where the source server cannot delete it.",
      ),
    },
    {
      tone: "sky",
      icon: I.pulse,
      big: "OTel",
      title: say("Метрик → trace", "Metric → trace"),
      foot: "Prometheus · Loki · Grafana",
      text: say(
        "Удаан цэг бүр тухайн хүсэлтийн trace руу нээгдэнэ. Гадаад систем бүрийн хоцрогдол тусдаа.",
        "Every slow point opens onto that request's trace. Each outside system's latency is measured on its own.",
      ),
    },
    {
      tone: "amber",
      icon: I.servers,
      big: "N×",
      title: say("Олон replica", "Many replicas"),
      foot: "Redis · shared rate limit",
      text: say(
        "Redis-ээр кэш цэвэрлэгээ ба rate limit дундаа. Redis-гүй бол ганц процессын горимоор ажиллана.",
        "Cache invalidation and rate limits are shared through Redis. Without Redis it runs as a single process.",
      ),
    },
  ];
  const backup: [Tone, string, string, string][] = [
    ["teal", "01 · 03:15", "pg_dump", say("Өдөр бүр", "Daily")],
    ["amber", "02", say("age шифрлэлт", "age encryption"), "Fail-closed"],
    ["blue", "03", say("Гадаад bucket", "An outside bucket"), say("Эх сервер устгаж чадахгүй", "The source server cannot delete it")],
    [
      "violet",
      say("04 · 7 хоног", "04 · weekly"),
      say("Бүрэн сэргээлт", "A full restore"),
      say("Хаягдах контейнерт шалгана", "Tested in a throwaway container"),
    ],
  ];
  const deploys = [
    say("Хуучин хувилбар шинэ нь бэлэн болтол ажилласаар.", "The old version keeps serving until the new one is ready."),
    say(
      "Миграц expand → contract: нэг хувилбарын турш хойш нийцтэй.",
      "Migrations expand, then contract: backward compatible for one release.",
    ),
    say("Миграц бүр өөрийн транзакцад — унавал буцна.", "Each migration in its own transaction, rolled back if it fails."),
  ];
  const alerts: [Tone, string, string, string][] = [
    [
      "blue",
      I.pulse,
      "API",
      say("Унтарсан, латенси, алдааны төсөв хурдан ба удаан шатах", "Down, latency, error budget burning fast and slow"),
    ],
    [
      "sky",
      I.servers,
      say("Дэд бүтэц", "Infrastructure"),
      say("Диск, санах ой, Postgres, Redis, контейнер, TLS", "Disk, memory, Postgres, Redis, containers, TLS"),
    ],
    [
      "amber",
      I.shield,
      say("Консол", "Console"),
      say("Нэвтрэлт унах, түгжээ, break-glass ашиглалт", "Failing sign-ins, lockouts, break-glass use"),
    ],
    [
      "violet",
      I.link,
      say("Гадаад систем", "Outside systems"),
      say("Удаан, доройтсон, бүтэлгүй — систем бүрээр", "Slow, degraded, failing — per system"),
    ],
    ["teal", I.refresh, say("Нөөцлөлт", "Backups"), say("Бүтэлгүй, хуучирсан, хостоос гараагүй", "Failed, stale, never left the host")],
    [
      "red",
      I.bell,
      say("Хяналт өөрөө", "Monitoring itself"),
      say("Alertmanager чимээгүй, дүрэм тооцоолж чадахгүй", "Alertmanager silent, rules failing to evaluate"),
    ],
  ];
  return (
    <section className="lx-s" aria-labelledby="lx-reliability-title">
      <div className="lx-center">
        <Tag tone="sky">{say("НАЙДВАРТАЙ АЖИЛЛАГАА", "RELIABILITY")}</Tag>
        <h2 className="lx-h2" id="lx-reliability-title">
          {say("Ачаалал, алдаа, гамшигт ", "Ready for load, failure and ")}
          <em>{say("бэлэн", "disaster")}</em>
        </h2>
        <p className="lx-p">
          {say(
            "Хэт ачаалалд унахгүй, алдааг түрүүлж мэдэнэ, өгөгдлөө хэзээ ч алдахгүй.",
            "It does not fall over under load, it knows about failures first, and it never loses its data.",
          )}
        </p>
      </div>

      <div className="lx-grid lx-grid--even" style={min("270px")}>
        {cards.map((card) => (
          <div key={card.foot} className={`lx-tint lx-tint--24 lx-tint--fade t-${card.tone}`}>
            <span className="lx-spread">
              <span className="lx-icon">
                <Glyph d={card.icon} size={22} />
              </span>
              <b className="lx-big lx-ink">{card.big}</b>
            </span>
            <b className="lx-b17">{card.title}</b>
            <span className="lx-body14">{card.text}</span>
            <span className="lx-tint__foot lx-mono lx-ink">{card.foot}</span>
          </div>
        ))}
      </div>

      <div className="lx-row">
        <div className="lx-box lx-col" style={{ flex: "1 1 560px" }}>
          <span className="lx-spread lx-spread--wrap">
            <b className="lx-b17">{say("Нөөцлөлтийн зам", "The way a backup goes")}</b>
            <span className="lx-body12">
              {say("Шифрлэх түлхүүргүй бол юу ч хостоос гарахгүй", "Without the encryption key, nothing leaves the host")}
            </span>
          </span>
          <ol className="lx-steps4">
            {backup.map(([tone, kicker, title, note]) => (
              <li key={title} className={`t-${tone}`}>
                <span className="lx-mono lx-ink">{kicker}</span>
                <b className="lx-b14">{title}</b>
                <span className="lx-body12">{note}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="lx-box lx-col lx-col--14" style={{ flex: "1 1 360px" }}>
          <b className="lx-b17">{say("Тасалдалгүй шинэчлэл", "Updates without downtime")}</b>
          {deploys.map((line) => (
            <span key={line} className="lx-check t-teal">
              <Glyph d={I.tick} size={18} width={2.4} />
              {line}
            </span>
          ))}
        </div>
      </div>

      <div className="lx-alerts">
        <div className="lx-col lx-col--14" style={{ flex: "1 1 300px" }}>
          <span className="lx-headrow">
            <span className="lx-icon lx-icon--lift t-red">
              <Glyph d={I.bell} size={22} width={2.2} />
            </span>
            <span>
              <b className="lx-b19">{say("Сэрэмжлүүлэг", "Alerts")}</b>
              <span className="lx-body13 lx-subtle">{say("6 бүлэг · эвдрэхээс өмнө мэдэгдэнэ", "6 groups · told before it breaks")}</span>
            </span>
          </span>
          <span className="lx-wrap lx-mono">
            <span className="lx-chip lx-chip--white t-grey">Prometheus</span>
            <span className="lx-chain__to" aria-hidden="true">
              →
            </span>
            <span className="lx-chip lx-chip--white t-grey">Alertmanager</span>
            <span className="lx-chain__to" aria-hidden="true">
              →
            </span>
            <span className="lx-chip t-red">{say("Мэдэгдэл", "Notification")}</span>
          </span>
          <div className="lx-alert t-red lx-push">
            <span className="lx-wrap">
              <i className="lx-dot" />
              <b className="lx-mono lx-ink">NexusBackupNotLeavingTheHost</b>
            </span>
            <span className="lx-body13">
              {say("Нөөц хостоос гараагүй — шалтгаан нь ", "The backup did not leave the host; the reason is in ")}
              <code className="lx-mono">nexus_backup_offsite_status</code>
              {say("-д.", ".")}
            </span>
          </div>
        </div>
        <div className="lx-tri" style={{ flex: "2 1 560px" }}>
          {alerts.map(([tone, icon, title, text]) => (
            <div key={title} className={`lx-alertcard t-${tone}`}>
              <span className="lx-spread">
                <span className="lx-icon lx-icon--xs lx-icon--soft">
                  <Glyph d={icon} size={18} />
                </span>
                <i className="lx-dot" />
              </span>
              <b className="lx-b14">{title}</b>
              <span className="lx-body12">{text}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
