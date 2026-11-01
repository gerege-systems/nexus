#!/usr/bin/env bash
#
# Нэвтрэх дэлгэцийн орчуулгыг цөмөөс дахин экспортлох — ЭНЭ БРЭНДИЙН нэрээр.
#
# Орчуулгууд нь цөмийн frontend-ийн `i18n:export-native`-ийн гаралт бөгөөд энэ
# репо frontend барьдаггүй. Экспортлогч нь толь бичгийн `{brand}` тэмдгийг
# ба `{eid}` тэмдгийг ЭКСПОРТЫН МӨЧИД задалдаг — `BRAND_NAME`, `EID_PROVIDER`
# хоёр нь серверийнхтэй ИЖИЛ байх ёстой. Анхдагч нь экспортлогчийнхтэй ижил
# («Gerege Nexus», e-ID Mongolia); өөр байрлуулалт өөрийн утгаа дамжуулна.
#
# Тиймээс гараар бүү экспортол — үүнийг ажиллуул:
#
#   native-apps/sync-i18n.sh          # цөм нь ЭНЭ репо
#
# Экспортлогч дөрвөн хэлбэрийг бичдэг ч энэ репод ГУРАВ нь л байна:
# generated-i18n/*.json, Android-ийн res/values*/auth.xml, iOS-ийн
# Login.xcstrings. Windows-ийн Login*.resx нь ХУУЧИН WPF бүрхүүлийнх байсан —
# ширээний клиент нь одоо eID-ийн бүтэн апп бөгөөд өөрийн
# Strings/<culture>/Resources.resw-тэй (`desktop/macos/scripts/gen_l10n.py` нь
# macOS-ийн каталогийг ТЭДГЭЭРЭЭС үүсгэдэг). Тиймээс тэдгээр мөр «алгасав»
# гэж гарах нь хэвийн, дутуу биш.
#
# Экспортлогч цөмийн repo дотор бичдэг тул энд хуулж авна.

set -euo pipefail

CORE="${1:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
BRAND="${BRAND_NAME:-Gerege Nexus}"
EID="${EID_PROVIDER:-}"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CORE="$(cd "$CORE" && pwd)" || { echo "цөмийн репо олдсонгүй: $1" >&2; exit 1; }
[ -f "$CORE/frontend/scripts/export-native-auth-i18n.mjs" ] || {
    echo "$CORE нь цөмийн репо биш байна (export-native-auth-i18n.mjs алга)" >&2; exit 1; }
command -v node >/dev/null || { echo "node олдсонгүй" >&2; exit 1; }

# Цөмийн ажлын мод хөндөгдөхгүй: экспортлогч нь гаралтаа cwd-ээс хамааруулан
# `../native-apps` руу бичдэг тул хэрэгтэй файлуудыг түр хавтас руу хуулж,
# тэндээс ажиллуулна. Цөм рүү шууд бичих нь өөр хүний ажлын модыг бохирдуулна.
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/frontend/src/shared/i18n/addons" "$tmp/native-apps"
cp -R "$CORE/frontend/scripts" "$tmp/frontend/scripts"
cp "$CORE/frontend/src/shared/i18n/addons/auth.ts" "$tmp/frontend/src/shared/i18n/addons/"
# `{eid}`-ийн нэрийг вэбтэй НЭГ эх сурвалжаас уншина.
cp "$CORE/frontend/src/shared/eid-provider.ts" "$tmp/frontend/src/shared/"
# Экспортлогч нь mn ба en-ийг auth.ts-ээс, бусдыг locale бүрийн core.ts-ээс авна.
for l in ar zh fr ru es; do
    mkdir -p "$tmp/frontend/src/shared/i18n/locales/$l"
    cp "$CORE/frontend/src/shared/i18n/locales/$l/core.ts" "$tmp/frontend/src/shared/i18n/locales/$l/"
done

( cd "$tmp/frontend" && BRAND_NAME="$BRAND" EID_PROVIDER="$EID" node scripts/export-native-auth-i18n.mjs )

# Гаралт нь дөрвөн газарт. Байгаа файлыг л дарж бичнэ — экспортлогч шинэ зам
# нэмбэл энэ жагсаалт түүнийг алгасах бөгөөд тэр нь чимээгүй байхаас дээр:
# доорх тоолол хэдэн файл шинэчлэгдсэнийг хэлнэ.
n=0
while IFS= read -r src; do
    rel="${src#$tmp/native-apps/}"
    dst="$HERE/$rel"
    [ -f "$dst" ] || { echo "  алгасав (энэ репод алга): $rel"; continue; }
    cp "$src" "$dst"
    n=$((n + 1))
done < <(find "$tmp/native-apps" -type f)

echo "$n файл шинэчлэгдэв, брэнд: $BRAND"

# Шалгалт: байрлуулалтын тэмдэг (`{brand}`, `{eid}`) үлдэх ёсгүй — native багц
# тэдгээрийг хэзээ ч бөглөхгүй. Экспортлогч өөрөө ч шалгадаг; энэ нь хуулсан
# гаралт дээрх давхар хамгаалалт. (`{time}`, `{provider}` зэрэг ажиллах үеийн
# тэмдэг хэвээр үлдэнэ.)
if grep -rqE '\{(brand|eid)\}' "$HERE/generated-i18n" 2>/dev/null; then
    echo "АЛДАА: экспортын дараа {brand}/{eid} үлдлээ" >&2
    exit 1
fi
echo "OK: байрлуулалтын тэмдэг бүгд задарсан"
