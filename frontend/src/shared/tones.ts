/**
 * The 2026-10 design's colours for the signed-in screens: the landing page's
 * six tones (app/landing.css `t-*`), each meaning one kind of thing wherever
 * it appears, so a colour says what something is before its label does.
 *
 *   blue    people, organisations, identity — and the default (the accent)
 *   teal    healthy, data, backups, security
 *   amber   the operator and the console, quotas, warnings
 *   violet  apps, AI, developers
 *   sky     monitoring, activity, sessions
 *   red     errors, alerts, deletion
 *
 * The CSS (`tone-*` in app/globals.css) derives each tone's wash, hairline
 * and ink from its one colour, so dark mode follows by itself.
 */
export const TONES = ["blue", "teal", "violet", "amber", "sky", "red"] as const;
export type Tone = (typeof TONES)[number];

/** The order cards in a row take when none of them names a tone. */
const ROW: Tone[] = ["blue", "teal", "violet", "amber", "sky"];
export const toneAt = (index: number): Tone => ROW[((index % ROW.length) + ROW.length) % ROW.length];

// What a thing's id or name says it is. First match wins; ids and English and
// Mongolian words both, because a tile is known by its app id and a card by its
// label.
const MEANINGS: [RegExp, Tone][] = [
  [/alert|error|danger|delet|fail|incident|сэрэмж|алдаа|устга/i, "red"],
  [/monitor|activ|session|metric|log|trace|grafana|хяналт|үйлдэл|идэвх/i, "sky"],
  [/backup|data|dwh|warehouse|health|secur|audit|нөөц|дата|аюулгүй|аудит|эрүүл/i, "teal"],
  [/console|operator|quota|config|setting|flag|cp\b|консол|оператор|квот|тохиргоо/i, "amber"],
  [/app|store|catalog|ai|assistant|dev|module|апп|туслах|хөгжүүл/i, "violet"],
  [/user|people|person|member|org|tenant|team|identity|eid|profile|хүн|хэрэглэгч|байгууллага|гишүүн|профайл/i, "blue"],
];

/** The tone a thing's id or name means; something unknown gets a stable one of its own. */
export function toneFor(key: string): Tone {
  for (const [pattern, tone] of MEANINGS) if (pattern.test(key)) return tone;
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return toneAt(Math.abs(hash));
}
