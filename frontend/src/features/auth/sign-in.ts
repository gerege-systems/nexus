/**
 * Энэ суулгац хүнийг өөрөө таидаг уу, эсвэл өөр газар таидаг уу.
 *
 * Landing page-ийн hero нь eID-ийн картыг өөртөө агуулдаг — платформ өөрөө
 * нэвтрүүлдэг бол зөв зүйл. SSO клиент болсон суулгацад тэр карт худал:
 * `/api/v1/auth/eid/*` нь `requireLocalLogin`-ий цаана байдаг тул 403
 * хариулна. Зочин регистрийн дугаараа бичээд, товч дараад, юу ч болохгүй.
 *
 * Тиймээс энэ асуулт. Хариу нь `/login`-ий асуудаг яг тэр эх сурвалжаас —
 * хоёр дэлгэц нэвтрэлтийн тухай өөр өөр хариулт хэлэх ёсгүй.
 *
 * Серверийн зүгээс асуух нь `src/features/store/storefront.ts`-ийн шалтгаанаар: клиент
 * талд асуувал карт нэг зурагдаад дараа нь алга болно, JS ажиллуулдаггүй
 * робот зөвхөн эхнийхийг нь харна.
 */

/** Нүүр хуудсанд нэвтрэлтийн тухай мэдэх хоёр зүйл. */
export type SignInShape = {
  /** Энэ суулгац өөрөө нэвтрүүлдэг (SSO клиент биш). */
  local: boolean;
  /** Нэвтрэх нэр, нууц үг асаалттай (auth.username_login): карт нь /login-д. */
  usernameLogin: boolean;
};

/**
 * Дотоод нэвтрэлт боломжтой юу, нууц үгийн нэвтрэлт асаалттай юу.
 *
 * Аливаа алдаанд `local: true` — өнөөг хүртэлх зан төлөв. Fetch унасан учраас
 * нэвтрэх картаа нуудаг хуудас нь картаа харуулдаг хуудаснаас дор:
 * эхнийх нь зочныг гарцгүй үлдээнэ, сүүлийнх нь хамгийн муудаа 403.
 * `usernameLogin` нь алдаанд backend-ийн анхдагч (true): тэгвэл hero нь
 * /login руу хөтөлнө, тэр хуудас өөрөө зөв картаа сонгоно.
 */
export async function signInOnServer(): Promise<SignInShape> {
  const fallback = { local: true, usernameLogin: true };
  const base = process.env.API_INTERNAL_URL;
  if (!base) return fallback;
  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/auth/sso/config`, {
      // Нэвтрэлтийн чиглэл нь .env-ийн мөр ба консолын тохиргоо. Минут
      // тутам асуух нь хангалттай хурдан.
      next: { revalidate: 60 },
    });
    if (!res.ok) return fallback;
    const cfg = (await res.json()) as { enabled?: boolean; local_login?: boolean; username_login?: boolean };
    return {
      // Federation унтраалттай суулгац бол дотоод нэвтрэлт нь цорын ганц зам,
      // `local_login` юу ч гэж хэлсэн бай.
      local: !(cfg.enabled === true && cfg.local_login === false),
      usernameLogin: cfg.username_login !== false,
    };
  } catch {
    return fallback;
  }
}
