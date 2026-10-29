package mn.gerege.nexus.net

/**
 * `/api/v1/auth/eid/start`, `…/start-id` — платформын RP-ийн session.
 *
 * `flowToken` нь энэ session-ийг зөвхөн энэ апп дуусгах токен: session id нь
 * QR-д ил тул poll дээр түүнийг заавал буцааж илгээнэ (backend `platform/eid/flow`).
 */
data class AuthSession(val sessionId: String, val vc: String?, val flowToken: String, val deviceLink: String? = null)

/** `/api/v1/auth/eid/poll` — терминал төлөв ба иргэний блок. */
data class AuthResult(val state: String?, val identity: AuthIdentity?) {
    val isComplete get() = state == "COMPLETE"
}

/**
 * Цөмийн `eid.EIDIdentity`. Нэр нь МОНГОЛООР ирдэг тул латин галигийг нөхөх
 * нэмэлт дуудлага (`/api/dashboard`) хэрэггүй.
 */
data class AuthIdentity(
    val civilId: String?,
    val regNumber: String?,
    val firstName: String?,
    val lastName: String?,
    val certificateSerial: String?,
    val verified: Boolean,
) {
    /** «Эцгийн нэр Нэр» (ж: «Цэнддорж Эрдэнэбат»). */
    val mongolianName: String?
        get() = listOfNotNull(lastName, firstName)
            .map { it.trim() }.filter { it.isNotEmpty() }
            .takeIf { it.isNotEmpty() }?.joinToString(" ")
}

/** Нэвтэрсэн иргэний snapshot — Keystore-оор шифрлэгдэж хадгалагдана. */
data class StoredIdentity(
    val documentNumber: String,
    val fullName: String,
    val civilId: String,
    val nationalId: String,
    val certificateLevel: String,
    val loginAt: String,
)

