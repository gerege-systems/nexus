package security

import (
	"net/http"
	"strings"
)

// The embed line: this platform opened inside somebody else's (a Telegram
// mini app, a bank's app, another Nexus) at embed.<domain>. docs/MINI_APPS.md.
//
// Inside a frame on another site every cookie this platform sets is a
// third-party cookie, and SameSite=Lax — what the session and every flow cookie
// use — is exactly the attribute that keeps it from being sent there. Rather
// than teach each of the dozen places that set a cookie about frames, the
// response is rewritten once on its way out, and only on that host:
// SameSite=None so the browser sends it in the frame, Secure because None
// requires it, and Partitioned (CHIPS) so the cookie is keyed to the site doing
// the framing — a session made inside one host's frame is not the session of
// the same browser on another host, or on the platform's own origin.
//
// CSRF is unchanged: the frame's requests to its own origin are same-origin,
// and Sec-Fetch-Site says so.

// IsEmbedHost reports whether a Host header names the embed line — by its
// first label, like the device lines (frontends/classic/src/shell/device-line.ts), so staging
// and localhost need no configuration.
func IsEmbedHost(host string) bool {
	host = strings.ToLower(strings.TrimSpace(host))
	if i := strings.IndexByte(host, '.'); i >= 0 {
		return host[:i] == "embed"
	}
	return false
}

// EmbedCookiesMiddleware rewrites Set-Cookie for the embed line and passes
// every other host through untouched.
func EmbedCookiesMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !IsEmbedHost(r.Host) {
			next.ServeHTTP(w, r)
			return
		}
		next.ServeHTTP(&embedCookieWriter{ResponseWriter: w}, r)
	})
}

type embedCookieWriter struct {
	http.ResponseWriter
	done bool
}

func (w *embedCookieWriter) rewrite() {
	if w.done {
		return
	}
	w.done = true
	cookies := w.Header()["Set-Cookie"]
	for i, cookie := range cookies {
		cookies[i] = PartitionCookie(cookie)
	}
}

func (w *embedCookieWriter) WriteHeader(status int) {
	w.rewrite()
	w.ResponseWriter.WriteHeader(status)
}

func (w *embedCookieWriter) Write(b []byte) (int, error) {
	w.rewrite()
	return w.ResponseWriter.Write(b)
}

func (w *embedCookieWriter) Flush() {
	w.rewrite()
	if f, ok := w.ResponseWriter.(http.Flusher); ok {
		f.Flush()
	}
}

// Unwrap lets http.ResponseController reach the connection underneath.
func (w *embedCookieWriter) Unwrap() http.ResponseWriter { return w.ResponseWriter }

// PartitionCookie turns one Set-Cookie value into its third-party-frame form.
func PartitionCookie(cookie string) string {
	parts := strings.Split(cookie, ";")
	out := parts[:1]
	for _, attr := range parts[1:] {
		name := strings.ToLower(strings.TrimSpace(strings.SplitN(attr, "=", 2)[0]))
		if name == "samesite" || name == "secure" || name == "partitioned" {
			continue
		}
		out = append(out, attr)
	}
	return strings.Join(out, ";") + "; Secure; SameSite=None; Partitioned"
}
