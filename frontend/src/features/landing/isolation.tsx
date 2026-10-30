"use client";

import { Glyph, I, Tag, useSay, type Tone, min } from "@/shared/landing-kit";

/**
 * Tenant isolation: the filter in every query, and row-level security under
 * it (internal/platform/dbguard) for the query that forgets.
 */
export default function Isolation() {
  const say = useSay();
  const guards: [Tone, string, string, string][] = [
    [
      "blue",
      I.database,
      say("Гурван schema", "Three schemas"),
      say(
        "workspace · registry · operator — хүснэгтийн тоог тест тоолж, хил давахыг барина",
        "workspace · registry · operator — a test counts their tables and stops anything crossing between them",
      ),
    ],
    [
      "teal",
      "M5 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM19 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM19 21.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM7.5 12h5M14.5 6.5 12.5 12l2 5.5",
      say("Урсгалын хил", "Plane boundaries"),
      say(
        "Ажлын, хүний, операторын урсгал хоорондоо import хийхгүйг компиляцын граф шалгана",
        "The import graph checks that the workspace, person and operator planes never import each other",
      ),
    ],
    [
      "amber",
      "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 15l2 2 4-4",
      say("Замын golden файл", "A golden file of routes"),
      say(
        "Шинэ HTTP зам бүр файлд бичигдэнэ — санамсаргүй нэмэгдэж чадахгүй",
        "Every new HTTP route is written into a file, so none can appear by accident",
      ),
    ],
  ];
  return (
    <section className="lx-s lx-s--band" id="isolation" aria-labelledby="lx-isolation-title">
      <div className="lx-band t-blue">
        <div className="lx-headsplit">
          <div>
            <Tag tone="teal" card>
              {say("ӨГӨГДЛИЙН ТУСГААРЛАЛТ", "DATA ISOLATION")}
            </Tag>
            <h2 className="lx-h2" id="lx-isolation-title">
              {say("Мартагдсан WHERE\u00a0ч", "Even a forgotten WHERE")}
              <br />
              <em>{say("өөр байгууллагын мөр буцаахгүй", "returns no other organisation's rows")}</em>
            </h2>
          </div>
          <p className="lx-p">
            {say(
              "Хоёр давхар хана. Ирээдүйд өөр хүний бичсэн app-д шүүлт дутвал — бусдын өгөгдөл биш, хоосон хариу буцна.",
              "Two walls. When an app somebody writes later misses its filter, the answer is empty, not somebody else's data.",
            )}
          </p>
        </div>

        <div className="lx-row">
          <div className="lx-layers" style={{ flex: "1 1 520px" }}>
            <div className="lx-layer t-blue">
              <div className="lx-layer__head">
                <span className="lx-num">1</span>
                <span className="lx-stack">
                  <b className="lx-b17">{say("Query бүрийн шүүлт", "A filter in every query")}</b>
                  <span className="lx-ink lx-b12">
                    {say("Аппын код дотор · үндсэн хяналт", "In the application code · the first check")}
                  </span>
                </span>
              </div>
              <div className="lx-layer__body">
                <code className="lx-code">
                  SELECT … FROM invoices <em>WHERE tenant_id = $1</em>
                </code>
                <span className="lx-body14">
                  {say("Query бүр байгууллагын түлхүүрийг авч явна.", "Every query carries the organisation's key.")}
                </span>
              </div>
            </div>
            <div className="lx-layers__down t-teal" aria-hidden="true">
              <i />
              <svg width="14" height="10" viewBox="0 0 14 10">
                <path d="M1 1l6 7 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div className="lx-layer t-teal">
              <div className="lx-layer__head">
                <span className="lx-num">2</span>
                <span className="lx-stack">
                  <b className="lx-b17">{say("Өгөгдлийн сангийн RLS — dbguard", "Row-level security in the database — dbguard")}</b>
                  <span className="lx-ink lx-b12">
                    {say("PostgreSQL дотор · код мартсан ч ажиллана", "Inside PostgreSQL · works when the code forgets")}
                  </span>
                </span>
              </div>
              <div className="lx-layer__body">
                <code className="lx-code lx-code--pre">
                  <em>SET ROLE</em> gerege_nexus_tenant{"\n"}
                  <em>SET</em> app.current_tenant = &lt;id&gt;
                </code>
                <span className="lx-body14">
                  {say(
                    "Холболт гарах мөчид хэн, аль байгууллага гэдгийг Postgres өөрөө мэднэ — бодлого нь шүүлтийг дахин хийнэ.",
                    "From the moment a connection is handed out, Postgres itself knows who it is and for which organisation, and its policies apply the filter again.",
                  )}
                </span>
              </div>
            </div>
          </div>

          <div className="lx-box lx-forgot" style={{ flex: "1 1 420px" }}>
            <span className="lx-stack">
              <b className="lx-b18">{say("Хэрэв app-д WHERE мартагдвал?", "What if an app forgets its WHERE?")}</b>
              <span className="lx-body13 lx-subtle">{say("Нэг л query, хоёр өөр үр дүн", "One query, two outcomes")}</span>
            </span>
            <code className="lx-code lx-code--dashed">
              SELECT … FROM invoices <span className="lx-red">{say("-- WHERE байхгүй", "-- no WHERE")}</span>
            </code>
            <div className="lx-verdict t-red">
              <span className="lx-verdict__mark">
                <Glyph d="M18 6 6 18M6 6l12 12" size={16} width={2.6} />
              </span>
              <span className="lx-stack">
                <b>{say("Ганц давхар хамгаалалттай бол", "With one wall")}</b>
                <span className="lx-body13">
                  {say("Бүх байгууллагын нэхэмжлэл нэг дэлгэцэнд гарна.", "Every organisation's invoices on one screen.")}
                </span>
              </span>
            </div>
            <div className="lx-verdict t-teal">
              <span className="lx-verdict__mark">
                <Glyph d={I.tick} size={16} width={2.6} />
              </span>
              <span className="lx-stack">
                <b>{say("Nexus дээр", "On Nexus")}</b>
                <span className="lx-body13">
                  {say(
                    "Зөвхөн өөрийн байгууллагын мөр — бусдынх нь RLS-ийн цаана үлдэнэ.",
                    "Only your own organisation's rows; the rest stay behind RLS.",
                  )}
                </span>
              </span>
            </div>
            <span className="lx-foot">
              {say(
                "Байгууллагагүй ажил (нэвтрэлт, OAuth callback) тусдаа нэвтрэх role-оор явна — цоорхой биш, зориулалтын зам.",
                "Work with no organisation yet (sign-in, the OAuth callback) runs under a separate sign-in role: a path made for it, not a hole.",
              )}
            </span>
          </div>
        </div>

        <div className="lx-grid" style={min("260px")}>
          {guards.map(([tone, icon, title, text]) => (
            <div key={title} className={`lx-guard t-${tone}`}>
              <span className="lx-icon lx-icon--sm lx-icon--soft">
                <Glyph d={icon} size={20} />
              </span>
              <span className="lx-stack">
                <b className="lx-b15">{title}</b>
                <span className="lx-body13">{text}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
