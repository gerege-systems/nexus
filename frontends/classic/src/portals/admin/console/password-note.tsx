import { KeyRound, ShieldCheck, Timer } from "lucide-react";

import { useI18n } from "@/shared/i18n";

/**
 * The left of the console's password tab: what this way in asks, beside the
 * three fields — as the e-ID tab puts its QR code beside the code and steps.
 */
export function PasswordNote() {
  const { locale } = useI18n();
  const mn = locale === "mn";
  const points = [
    { icon: <KeyRound />, text: mn ? "Операторын бүртгэлтэй и-мэйл, нууц үг" : "The operator account's e-mail and password" },
    {
      icon: <Timer />,
      text: mn
        ? "Authenticator апп дээрх 6 оронтой код — 30 секунд тутам шинэчлэгдэнэ"
        : "The 6-digit code in your authenticator app — new every 30 seconds",
    },
    { icon: <ShieldCheck />, text: mn ? "Оролдлого бүр аудитад бичигдэнэ" : "Every attempt is written to the audit" },
  ];
  return (
    <div className="flex h-full flex-col gap-4 rounded-[20px] border border-[var(--lx-line)] bg-[linear-gradient(135deg,var(--lx-accent-soft),transparent)] p-4">
      <div className="flex flex-col gap-1">
        <b className="text-[15px] font-extrabold text-[var(--lx-ink)]">{mn ? "Хоёр шаттай нэвтрэлт" : "Two-step sign-in"}</b>
        <span className="text-[13px] leading-snug text-[var(--lx-ink-muted)]">
          {mn ? "Нууц үг дээр нэмээд утсан дээрх код асууна." : "A password, and a code from your phone on top of it."}
        </span>
      </div>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {points.map((p) => (
          <li key={p.text} className="flex items-start gap-2.5 text-[13px] leading-snug font-semibold text-[var(--lx-ink)]">
            <span
              aria-hidden="true"
              className="grid size-7 shrink-0 place-items-center rounded-lg bg-[var(--lx-card)] text-[var(--lx-accent-ink)] [&>svg]:size-4"
            >
              {p.icon}
            </span>
            {p.text}
          </li>
        ))}
      </ul>
    </div>
  );
}
