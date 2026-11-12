package mn.gerege.nexus.net

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import mn.gerege.nexus.AppConfig
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.concurrent.TimeUnit
import javax.net.ssl.SSLPeerUnverifiedException

/**
 * Web backend-ийн нийтийн `/api/…` route-ууд — ширээний `APIClient.swift`-ийн дүйцэл.
 *
 * JSON-ыг `org.json`-оор уншиж байгаа нь санаатай: талбарууд цөөхөн бөгөөд
 * serialization plugin нэмэх нь энэ хэмжээний ачаанд илүүц.
 */
object ApiClient {
    class ApiException(message: String) : Exception(message)

    /** The server's certificate was refused (`TlsPinning`): nothing was sent. */
    class UntrustedServerException : Exception()

    private val json = "application/json; charset=utf-8".toMediaType()
    private val client = OkHttpClient.Builder()
        // `/api/v1/auth/eid/poll` is a long poll: the server holds the request for
        // up to 25 s (`eid.PollWindow`), so both timeouts sit well above that.
        .callTimeout(90, TimeUnit.SECONDS)
        .readTimeout(90, TimeUnit.SECONDS)
        .build()

    /** SPKI pinning (`TlsPinning`, Release build бүрд) — pool-оо хуваалцсан хуулбар. */
    private fun clientFor(host: String): OkHttpClient =
        if (TlsPinning.enabled()) client.newBuilder().certificatePinner(TlsPinning.pinner(host)).build() else client

    private suspend fun call(path: String, body: JSONObject?): JSONObject = withContext(Dispatchers.IO) {
        val request = Request.Builder()
            .url(AppConfig.baseUrl + path)
            // `X-Eid-Client` header БАЙХГҮЙ: платформ дээр RP нэг бөгөөд энэ апп
            // түүний өөрийн клиент (`rpclient.ts § RP_SELF`). Header нь юуг ч
            // сонгодоггүй болсон тул илгээх нь худал баримт үлдээхтэй адил.
            .apply { if (body != null) post(body.toString().toRequestBody(json)) else get() }
            .build()
        val answer = try {
            clientFor(request.url.host).newCall(request).execute()
        } catch (e: SSLPeerUnverifiedException) {
            // OkHttp's CertificatePinner (or the host name check) refused the server.
            // Its own message is the whole certificate chain in English — not
            // something to show a person; the widget has a sentence for this.
            throw UntrustedServerException()
        }
        answer.use { response ->
            // Нэвтрэлт амжилттай болоход энд `session_token` ирнэ — ажлын
            // мужийн цорын ганц нэвтрэлт. Дуудагч бүрт биш ЭНД байгаа нь
            // санаатай: аль route session өгөхийг клиент шийдэх ёсгүй.
            response.headers("Set-Cookie").forEach(WorkAreaSession::capture)
            val text = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                val message = runCatching { JSONObject(text).optString("error") }.getOrNull()
                throw ApiException(message?.takeIf { it.isNotEmpty() } ?: "HTTP ${response.code}")
            }
            if (text.isEmpty()) JSONObject() else JSONObject(text)
        }
    }

    /**
     * `POST /api/v1/auth/logout` — ends the server session. Best effort: any failure
     * is ignored, the local sign-out goes on regardless. Not through [call], so
     * its `Set-Cookie` can't land after the next sign-in's.
     */
    suspend fun logout(token: String) {
        withContext(Dispatchers.IO) {
            runCatching {
                val request = Request.Builder().url(AppConfig.baseUrl + "/api/v1/auth/logout")
                    .header("Authorization", "Bearer $token")
                    .post(ByteArray(0).toRequestBody(null))
                    .build()
                clientFor(request.url.host).newCall(request).execute().close()
            }
        }
    }

    /**
     * `POST /api/v1/auth/eid/start` — ЭНЭ ПЛАТФОРМЫН RP-ийн session.
     *
     * Доорх `/api/…` бүлэг нь e-ID Mongolia-гийн ӨӨРИЙН вэб аппынх: nginx
     * тэднийг `eidmongolia.mn` руу proxy хийдэг тул session нь ТЭДНИЙ demo
     * RP-ээр («RP Demo Bank») үүсч, иргэн утсан дээрээ тэр нэрийг уншдаг байв.
     * Нэвтрэлт нь хөтөчтэй ижил route-оор явна.
     *
     * `callbackUrl` нь энэ аппын custom URI. Гурван газарт зэрэг бүртгэгдсэн
     * байж гэмээнэ ажиллана: manifest-ийн intent-filter ба Nexus backend-ийн
     * `EID_APP_CALLBACKS` хоёрт бүтэн `gerege-nexus://auth`, e-ID RP-ийн
     * `callback_hosts`-д зөвхөн `gerege-nexus://` scheme. Аль нэг нь дутвал буцалт
     * чимээгүй унтарна — нэвтрэлт нь ажиллах ч хүн e-ID апп дотроо үлдэнэ,
     * учир нь poll нь үүнээс хамааралгүй.
     */
    suspend fun authStart(): AuthSession =
        call("/api/v1/auth/eid/start", JSONObject().put("callbackUrl", AppConfig.APP_TO_APP_CALLBACK)).let { session(it) }

    /** `POST /api/v1/auth/eid/start-id` — регистрээр утас руу push. */
    suspend fun authStartById(register: String): AuthSession =
        call("/api/v1/auth/eid/start-id",
             JSONObject().put("national_id", register).put("callbackUrl", AppConfig.APP_TO_APP_CALLBACK)).let { session(it) }

    /** `POST /api/v1/auth/eid/mock-approve` — dev only: a local server on the mock e-ID rail approves at once. */
    suspend fun authMockApprove(sessionId: String) {
        call("/api/v1/auth/eid/mock-approve", JSONObject().put("session_id", sessionId))
    }

    private fun session(it: JSONObject) =
        AuthSession(it.getString("session_id"), it.optString("verification_code").ifEmpty { null },
                    it.optString("flow_token"), it.optString("device_link").ifEmpty { null },
                    it.optString("expires_at").ifEmpty { null }, it.optBoolean("mock"),
                    it.optString("device_link_url").ifEmpty { null }, it.optBoolean("qr_refresh"))

    /** `POST /api/v1/auth/eid/qr` — this second's v3 QR frame; null when there is none. */
    suspend fun authQr(sessionId: String, flowToken: String): String? =
        call("/api/v1/auth/eid/qr", JSONObject().put("session_id", sessionId).put("flow_token", flowToken))
            .optString("device_link_url").ifEmpty { null }

    /**
     * `POST /api/v1/auth/eid/poll` — терминал төлөв хүртэл.
     *
     * Сервер тал хүсэлтийг 25 секунд хүртэл барина (`eid.PollWindow`) тул
     * завсарлага хэрэггүй: RUNNING буцах нь тэр цонх дүүрсэн гэсэн үг.
     */
    suspend fun waitForPlatformAuth(sessionId: String, flowToken: String, timeoutMs: Long = 300_000): AuthResult {
        val deadline = System.currentTimeMillis() + timeoutMs
        while (System.currentTimeMillis() < deadline) {
            val body = call("/api/v1/auth/eid/poll",
                            JSONObject().put("session_id", sessionId).put("flow_token", flowToken))
            val state = body.optString("state").ifEmpty { null }
            if (state == "RUNNING") continue
            val person = body.optJSONObject("identity")
            return AuthResult(
                state = state,
                identity = person?.let {
                    AuthIdentity(
                        civilId = it.optString("civil_id").ifEmpty { null },
                        regNumber = it.optString("reg_number").ifEmpty { null },
                        firstName = it.optString("first_name").ifEmpty { null },
                        lastName = it.optString("last_name").ifEmpty { null },
                        verified = it.optBoolean("verified_status", true),
                    )
                },
            )
        }
        throw ApiException("timeout")
    }
}
