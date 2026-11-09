import type { ReactNode } from "react";

import { brandFromEnv } from "@/shell/brand-env";

import SiteFooter from "./site-footer";
import SiteHeader from "./site-header";
import "./site.css";

// The two pages a sign-in provider asks for before it lets the public in
// (Meta's Facebook Login: a privacy policy URL and data deletion instructions).
// Mongolian first, English beside it: the people are here, the reviewers are not.

export const CONTACT = "privacy@gerege.mn";

function LegalPage({ path, title, children }: { path: string; title: string; children: ReactNode }) {
  return (
    <div className="site [min-height:100vh] [background:#f5f7fc] [color:#0f1a4a] [font-family:var(--font-landing)] [font-size:15px] [overflow-x:hidden]">
      <SiteHeader active={path} />
      <main className="[max-width:760px] [margin:0_auto] [padding:64px_20px_0] [line-height:1.7] [&_h2]:[margin:32px_0_8px] [&_h2]:[font-size:20px] [&_h2]:[font-weight:800] [&_ul]:[padding-left:20px] [&_ul]:[list-style:disc] [&_p]:[margin:8px_0] [&_a]:[color:var(--site-accent)] [&_a]:[text-decoration:underline]">
        <h1 className="[font-size:34px] [font-weight:800] [letter-spacing:-0.02em]">{title}</h1>
        <p className="[color:#5f6989]">Сүүлд шинэчилсэн / Last updated: 2026-11-10</p>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

export function PrivacyPage() {
  const name = brandFromEnv().name;
  return (
    <LegalPage path="/privacy" title="Нууцлалын бодлого · Privacy Policy">
      <h2>Ямар мэдээлэл авдаг вэ</h2>
      <ul>
        <li>e-ID Mongolia-аар нэвтрэхэд: овог нэр, регистрийн дугаар (иргэнийг танихад).</li>
        <li>
          Facebook, Google зэргээр нэвтрэхэд: тухайн үйлчилгээний таны дугаар (ID) ба нэр. Facebook-ээс зөвхөн public_profile авна; найзууд,
          пост, зураг авахгүй.
        </li>
        <li>Таны {name}-д өөрөө оруулсан мэдээлэл, нэвтрэлтийн бүртгэл (IP хаяг, хөтөч, цаг).</li>
      </ul>
      <h2>Юунд ашигладаг вэ</h2>
      <p>
        Зөвхөн таныг таньж нэвтрүүлэх, таны ашигладаг үйлчилгээг ажиллуулах, аюулгүй байдлыг хангахад. Зар сурталчилгаанд ашиглахгүй,
        гуравдагч этгээдэд худалдахгүй.
      </p>
      <h2>Хадгалалт</h2>
      <p>
        Мэдээлэл Монгол Улсад байрлах серверт шифрлэгдсэн холболтоор дамжиж хадгалагдана. Бүртгэлээ устгахад холбогдох мэдээлэл устгагдана;
        хуулиар хадгалах ёстой аудитын бүртгэл хуулийн хугацаанд хадгалагдана.
      </p>
      <h2>Таны эрх</h2>
      <p>
        Мэдээллээ харах, засах, устгуулах эрхтэй. Устгуулах заавар: <a href="/data-deletion">/data-deletion</a>. Холбоо барих:{" "}
        <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>Signing in with e-ID Mongolia: your name and national registration number, to identify you.</li>
        <li>
          Signing in with Facebook, Google or similar: your account ID and name at that service. From Facebook we request only
          public_profile — never friends, posts or photos.
        </li>
        <li>What you enter into {name} yourself, and sign-in records (IP address, browser, time).</li>
      </ul>
      <h2>How we use it</h2>
      <p>
        Only to identify you, sign you in, run the services you use and keep them secure. We do not use it for advertising and do not sell
        or share it with third parties.
      </p>
      <h2>Storage</h2>
      <p>
        Data travels over encrypted connections and is stored on servers in Mongolia. Deleting your account deletes its data, except audit
        records the law requires us to keep for the period it sets.
      </p>
      <h2>Your rights</h2>
      <p>
        You may see, correct and delete your data. How to delete it: <a href="/data-deletion">/data-deletion</a>. Contact:{" "}
        <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
      </p>
    </LegalPage>
  );
}

export function DataDeletionPage() {
  return (
    <LegalPage path="/data-deletion" title="Мэдээлэл устгуулах · Data Deletion">
      <h2>Facebook холболтоо салгах</h2>
      <ul>
        <li>
          Нэвтэрч ороод <a href="/account/settings">Тохиргоо</a> → нэвтрэх аргууд хэсгээс Facebook-ийг «Салгах». Бидэнд хадгалагдсан таны
          Facebook ID, нэр тэр даруй устна.
        </li>
        <li>Эсвэл Facebook дээр: Settings &amp; privacy → Settings → Apps and websites → энэ аппыг «Remove».</li>
      </ul>
      <h2>Бүртгэлээ бүхэлд нь устгуулах</h2>
      <p>
        <a href={`mailto:${CONTACT}`}>{CONTACT}</a> хаягаар нэвтэрдэг имэйл эсвэл нэрээ бичиж хүсэлт илгээнэ үү. 30 хоногийн дотор устгаж,
        хариу мэдэгдэнэ.
      </p>

      <h2>Remove the Facebook connection</h2>
      <ul>
        <li>
          Sign in, open <a href="/account/settings">Settings</a> → sign-in methods and choose “Unlink” next to Facebook. Your Facebook ID
          and name stored with us are deleted immediately.
        </li>
        <li>Or on Facebook: Settings &amp; privacy → Settings → Apps and websites → “Remove” this app.</li>
      </ul>
      <h2>Delete your whole account</h2>
      <p>
        Email <a href={`mailto:${CONTACT}`}>{CONTACT}</a> with the name or email you sign in with. We delete the account within 30 days and
        confirm by reply.
      </p>
    </LegalPage>
  );
}
