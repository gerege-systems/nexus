package mn.gerege.nexus.shell

import java.net.URI

/**
 * https холбоосыг (App Link, push) ажлын мужийн зам болгоно — GeregeShellKit-ийн
 * `WorkAreaLink.swift`-ийн хуулбар. Зөвхөн зам ба query үлдэнэ: ажлын муж түүнийг
 * үргэлж өөрийн суурь хаяг дээр ачаална, тиймээс холбоос origin сонгож чадахгүй.
 */
object WorkAreaLink {
    fun path(url: String, hosts: List<String>): String? {
        val u = runCatching { URI(url) }.getOrNull() ?: return null
        val host = u.host?.lowercase() ?: return null
        if (!"https".equals(u.scheme, ignoreCase = true) || hosts.none { it.equals(host, ignoreCase = true) }) return null
        if (u.rawUserInfo != null || (u.port != -1 && u.port != 443)) return null
        val path = u.rawPath.orEmpty().ifEmpty { "/" }
        if (!path.startsWith("/") || path.startsWith("//") || '\\' in path) return null
        val out = u.rawQuery?.let { "$path?$it" } ?: path
        return out.takeIf { it.length <= 2048 }
    }
}
