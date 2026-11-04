#!/usr/bin/env python3
"""Орчуулгыг ширээний аппаас Android руу ҮҮСГЭНЭ.

iOS нь ширээний Swift файлуудыг ШУУД хуваалцдаг (project.yml → sources).
Android тэгж чадахгүй тул эндээс үүсгэнэ:

  Presentation/Localization/ → res/values*/eid_strings.xml (mn, en) — зөвхөн
  Android-ийн код (`R.string.X`, `@string/X`) ашигладаг түлхүүрүүд. Каталогийг
  macOS, iOS хуваалцдаг тул бусад нь тэнд үлдэнэ, энд үүсгэгдэхгүй.

Яагаад үүсгэдэг вэ: гараар хуулсан орчуулга ЧИМЭЭГҮЙ салбарладаг. Энэ скрипт
нь тэр зөрүүг боломжгүй болгоно.

    python3 scripts/gen_from_swift.py

Гаралтын файлууд ҮҮСГЭГДСЭН — гараар бүү зас.
"""
import re
import pathlib
import xml.sax.saxutils as sax

HERE = pathlib.Path(__file__).resolve().parent.parent          # native-apps/mobile/android
MAC = HERE.parent.parent / "desktop" / "macos"
CATALOG_SWIFT = MAC / "Presentation" / "Localization" / "L10nCatalog.swift"
SERVICE_SWIFT = MAC / "Presentation" / "Localization" / "LocalizationService.swift"

RES_DIR = HERE / "app/src/main/res"
# Swift дээрх catalog-ийн property нэр → Android-ийн resource хавтас.
# `mn` нь анхдагч (values/) — энэ бүтээгдэхүүний үндсэн хэл.
LOCALES = {"mn": "values", "en": "values-en"}

HEADER = "// ҮҮСГЭСЭН ФАЙЛ — scripts/gen_from_swift.py. Гараар бүү зас.\n// Эх сурвалж: native-apps/desktop/macos/{src}\n"


def swift_dicts(text: str) -> dict:
    """`static let mn: [String: String] = [ "Key": "Утга", ... ]` блокуудыг уншина."""
    out = {}
    for lang in LOCALES:
        # Хоёр нэршил: каталогийн `let mn:` ба үйлчилгээний `let extraMn:`
        # (сүүлийнх нь каталогт байхгүй, гараар нэмсэн мөрүүд).
        names = [lang, "extra" + lang.capitalize()]
        for name in names:
            m = re.search(r'(?:static |private static )?let %s\s*:\s*\[String\s*:\s*String\]\s*=\s*\[(.*?)\n\s*\]' % name,
                          text, re.S)
            if not m:
                continue
            pairs = re.findall(r'"((?:[^"\\]|\\.)*)"\s*:\s*"((?:[^"\\]|\\.)*)"', m.group(1))
            out.setdefault(lang, {}).update({k: v for k, v in pairs})
    return out


def used_keys() -> set:
    """String keys the app's sources reference — the only ones worth generating."""
    found = set()
    for f in (HERE / "app/src/main").rglob("*"):
        if f.suffix in (".kt", ".xml") and f.name != "eid_strings.xml":
            found.update(re.findall(r'(?:R\.string\.|@string/)(\w+)', f.read_text(encoding="utf-8")))
    return found


def gen_strings() -> int:
    used = used_keys()
    merged = {lang: {} for lang in LOCALES}
    for path in (CATALOG_SWIFT, SERVICE_SWIFT):
        for lang, pairs in swift_dicts(path.read_text(encoding="utf-8")).items():
            merged[lang].update(pairs)
    written = 0
    for lang, folder in LOCALES.items():
        pairs = {k: v for k, v in (merged.get(lang) or {}).items() if k in used}
        target = RES_DIR / folder
        if not pairs:
            # Nothing shared any more: a stale generated file would keep dead strings.
            (target / "eid_strings.xml").unlink(missing_ok=True)
            continue
        target.mkdir(parents=True, exist_ok=True)
        rows = [HEADER.format(src="Presentation/Localization/*.swift").replace("//", "<!--", 1).replace("\n// ", " -->\n<!-- ").rstrip() + " -->",
                '<resources>']
        for key in sorted(pairs):
            value = pairs[key].replace('\\"', '"').replace("\\n", "\n")
            # Android-д ганц хашилт, & нь escape шаарддаг — эс бөгөөс aapt2 унана.
            escaped = sax.escape(value).replace("'", "\\'")
            rows.append(f'    <string name="{key}">{escaped}</string>')
        rows.append('</resources>')
        (target / "eid_strings.xml").write_text("\n".join(rows) + "\n", encoding="utf-8")
        written += len(pairs)
    return written


if __name__ == "__main__":
    print(f"мөр:  {gen_strings()} орчуулга → res/values*/eid_strings.xml")
