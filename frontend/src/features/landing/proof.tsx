"use client";

import { Glyph, I, useSay, type Tone, min } from "@/shared/landing-kit";

/**
 * Numbers counted from the repository, with the day they were counted.
 *
 * ponytail: written in by hand (git ls-files, the routes golden file, the
 * migrations directory) and so true of the day on the chip, not of every
 * release after it. Generate them in CI if they are to stay current.
 */
const COUNTED_ON = "2026-10-24";

export default function Proof() {
  const say = useSay();
  const facts: [Tone, string, string, string][] = [
    ["blue", I.code, "74 266", say("Go эх кодын мөр", "lines of Go source")],
    ["teal", I.tick, "74%", say("Тестийн мөр эх кодтой харьцуулахад · 361 файл", "test lines against source · 361 files")],
    ["sky", "M4 12h16M14 6l6 6-6 6", "250", say("HTTP зам — golden файлд түгжигдсэн", "HTTP routes, locked in a golden file")],
    [
      "amber",
      "M4 5c0 1.7 3.6 3 8 3s8-1.3 8-3-3.6-3-8-3-8 1.3-8 3zM4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5",
      "158",
      say("PostgreSQL миграц", "PostgreSQL migrations"),
    ],
    [
      "violet",
      "M3 4h18v14H3zM8 21h8M12 18v3",
      "532",
      say("TypeScript файл — вэб бүрхүүл ба консол", "TypeScript files — the web shell and the console"),
    ],
    [
      "red",
      "M5 8l6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6",
      "7",
      say("Хэл — монгол, англи + 5 overlay", "languages — Mongolian, English and 5 overlays"),
    ],
  ];
  return (
    <section className="lx-s lx-s--band" aria-labelledby="lx-proof-title">
      <div className="lx-band lx-band--proof t-blue">
        <div className="lx-headsplit lx-headsplit--16">
          <h2 className="lx-h2 lx-h2--md" id="lx-proof-title">
            {say("Тоо нь амлалт биш — ", "The numbers are not promises: ")}
            <em>{say("кодоос тоолсон", "they were counted from the code")}</em>
          </h2>
          <span className="lx-chip lx-chip--white t-grey lx-mono lx-chip--date">
            <i className="lx-dot t-teal" />
            main · {COUNTED_ON}
          </span>
        </div>
        <div className="lx-grid lx-grid--even" style={min("180px")}>
          {facts.map(([tone, icon, value, label]) => (
            <div key={label} className={`lx-proofcard t-${tone}`}>
              <span className="lx-icon lx-icon--xs lx-icon--soft">
                <Glyph d={icon} size={18} />
              </span>
              <b className="lx-ink">{value}</b>
              <span className="lx-body13">{label}</span>
            </div>
          ))}
        </div>
        <span className="lx-body13 lx-subtle">
          {say("Бүгд ", "All counted with ")}
          <code className="lx-mono">git ls-files</code>
          {say(
            "-ээр тоологдоно. Зам, schema-ийн тоог CI өөрөө golden файл ба тестээр шалгадаг.",
            ". CI itself checks the route and schema counts with golden files and tests.",
          )}
        </span>
      </div>
    </section>
  );
}
