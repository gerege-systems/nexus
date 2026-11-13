/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package integration

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/workspace/auth"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
	"github.com/go-chi/chi/v5"
)

// screenPath is where an organisation's connectors live: «Файлын сан», the Drives connected and their
// files on one screen. The OAuth callback returns the browser there with the outcome in the query.
const screenPath = "/settings/storage"

// homeScreenPath is a person's own: their home's «Миний тохиргоо» › «Файлын сан».
const homeScreenPath = "/account/settings/storage"

// aiScreenPath is Token Hub's: the assistant's own connections (/work/connectors), in either workspace.
const aiScreenPath = "/work/connectors"

// Handler serves the platform's integration connectors API.
type Handler struct {
	mgr      *Manager
	sessions SessionResolver
}

// SessionResolver says whose a session token is (auth.SessionStore): the OAuth
// callback, mounted outside the session middleware, reads the session itself.
type SessionResolver interface {
	Resolve(ctx context.Context, token string) (nexus.UserClaims, error)
}

// NewHandler constructs the integration HTTP handler.
func NewHandler(mgr *Manager, sessions SessionResolver) *Handler {
	return &Handler{mgr: mgr, sessions: sessions}
}

// PublicRoutes mounts the OAuth redirect a connected provider sends the
// browser back to. Outside the session middleware on purpose: every outcome,
// a refusal included, is the settings screen with the result in the query, not
// a 401. The single-use state row says whose connector this is (oauth.go), and
// the callback reads the session itself to check that the person returning is
// the one who began it (startedBySession).
func (h *Handler) PublicRoutes(api chi.Router) {
	api.Get("/integrations/oauth/callback", h.HandleOAuthCallback)
}

// Routes mounts the connector administration behind the session. Binding an
// outside account to the organisation is an administrator's act, as the
// screen (AdminOnly) already assumes.
func (h *Handler) Routes(pr chi.Router, requireAdmin func(http.Handler) http.Handler) {
	pr.Route("/integrations", func(ir chi.Router) {
		ir.Use(requireAdmin)
		ir.Get("/", h.HandleList)
		ir.Post("/", h.HandleRegister)
		ir.Get("/providers", h.HandleProviders)
		ir.Get("/deliveries", h.HandleDeliveries)
		ir.Put("/{id}", h.HandleUpdate)
		ir.Delete("/{id}", h.HandleDelete)
		ir.Post("/{id}/connect", h.HandleConnect)
		ir.Post("/{id}/disconnect", h.HandleDisconnect)
		ir.Get("/{id}/usage", h.HandleUsage)
		// A file put into the connector by hand: a signed PDF saved to the person's Drive.
		ir.Post("/{id}/files", h.HandleExportFile)
		// The files dialog on the Drive card: what is there, and one file's bytes.
		ir.Get("/{id}/files", h.HandleDriveFiles)
		ir.Get("/{id}/files/{fileID}", h.HandleDriveFile)
	})
}

// integrationSaveRequest is the wire shape of the connector form.
type integrationSaveRequest struct {
	Provider  string            `json:"provider"`
	Name      string            `json:"name"`
	TargetURL string            `json:"target_url"`
	Secret    string            `json:"secret_key"`
	Status    string            `json:"status"`
	Config    map[string]string `json:"config"`
}

func (r integrationSaveRequest) toSave() SaveRequest {
	return SaveRequest{
		Provider:  Provider(r.Provider),
		Name:      r.Name,
		TargetURL: r.TargetURL,
		Secret:    r.Secret,
		Status:    ConnectorStatus(r.Status),
		Config:    r.Config,
	}
}

func integrationError(w http.ResponseWriter, err error) {
	var invalid *InvalidError
	switch {
	case errors.Is(err, ErrNotFound):
		httpx.Error(w, http.StatusNotFound, "integration not found")
	case errors.Is(err, ErrDuplicateName):
		httpx.Error(w, http.StatusConflict, err.Error())
	case errors.Is(err, ErrNoEncryptionKey),
		errors.Is(err, ErrProviderUnavailable):
		httpx.Error(w, http.StatusServiceUnavailable, err.Error())
	case errors.As(err, &invalid):
		httpx.Error(w, http.StatusBadRequest, invalid.Error())
	default:
		slog.Error("integration: request failed", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "the integration could not be saved")
	}
}

func (h *Handler) HandleList(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	list, err := h.mgr.List(r.Context(), tenantID)
	if err != nil {
		httpx.ServerError(w, r, err, "failed to load integrations")
		return
	}
	httpx.JSON(w, http.StatusOK, list)
}

func (h *Handler) HandleProviders(w http.ResponseWriter, r *http.Request) {
	httpx.JSON(w, http.StatusOK, map[string]any{
		"providers":             Catalog(),
		"encryption_configured": EncryptionConfigured(),
		"redirect_uri":          RedirectURI(),
	})
}

func (h *Handler) HandleRegister(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	var req integrationSaveRequest
	if httpx.DecodeLimited(r, &req, 32<<10) != nil {
		httpx.Error(w, http.StatusBadRequest, "invalid integration configuration")
		return
	}
	// The platform's connectors are set once, in the console, for every
	// organisation; an organisation does not register its own.
	if provider := req.toSave().Provider; !Shown(provider) {
		httpx.Error(w, http.StatusBadRequest, string(provider)+" is not offered on this platform")
		return
	}
	if spec, err := SpecFor(req.toSave().Provider); err == nil && spec.PlatformURLKey != "" {
		httpx.Error(w, http.StatusBadRequest, string(spec.Provider)+" is provided by the platform and set in the admin console")
		return
	}
	conn, err := h.mgr.Create(r.Context(), tenantID, req.toSave())
	if err != nil {
		integrationError(w, err)
		return
	}
	claims, _ := auth.UserFromContext(r.Context())
	nexus.Audit(r.Context(), tenantID, claims.UserID, "integration.create", "integration",
		map[string]any{"id": conn.ID, "provider": conn.Provider})
	httpx.JSON(w, http.StatusCreated, conn)
}

func (h *Handler) HandleUpdate(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	var req integrationSaveRequest
	if httpx.DecodeLimited(r, &req, 32<<10) != nil {
		httpx.Error(w, http.StatusBadRequest, "invalid integration configuration")
		return
	}
	conn, err := h.mgr.Update(r.Context(), tenantID, chi.URLParam(r, "id"), req.toSave())
	if err != nil {
		integrationError(w, err)
		return
	}
	claims, _ := auth.UserFromContext(r.Context())
	nexus.Audit(r.Context(), tenantID, claims.UserID, "integration.update", "integration",
		map[string]any{"id": conn.ID})
	httpx.JSON(w, http.StatusOK, conn)
}

func (h *Handler) HandleDelete(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	id := chi.URLParam(r, "id")
	if err := h.mgr.Delete(r.Context(), tenantID, id); err != nil {
		integrationError(w, err)
		return
	}
	claims, _ := auth.UserFromContext(r.Context())
	nexus.Audit(r.Context(), tenantID, claims.UserID, "integration.delete", "integration",
		map[string]any{"id": id})
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

func (h *Handler) HandleConnect(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	claims, _ := auth.UserFromContext(r.Context())
	authURL, err := h.mgr.BeginConnect(r.Context(), tenantID, claims.UserID, chi.URLParam(r, "id"))
	if err != nil {
		integrationError(w, err)
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"authorization_url": authURL})
}

// startedBySession reports whether the callback request's session is the
// person, in the workspace, that began the connect state names — the state row
// records both (BeginConnect). The state alone said which organisation, not
// who was returning: whoever opened somebody else's authorization link attached
// their own account to that organisation.
//
// The session, not a cookie of the connect's own: the callback lands on
// RedirectURI's host, which is PUBLIC_ORIGIN — the host the shell and its
// session cookie live on (a distribution on its own domain has its own
// PUBLIC_ORIGIN), and the cookie is SameSite=Lax, so the provider's top-level
// redirect back carries it. Each state is checked on its own, so connects
// begun side by side do not displace each other. A connect begun on another
// host finishes when the person is signed in on the callback's host too, in the
// same workspace; without that it is refused, as the settings screen it would
// return to (PUBLIC_ORIGIN) would not know them either.
//
// An unknown or expired state reports true: CompleteConnect answers it as a
// spent link, which is the truer sentence.
func (h *Handler) startedBySession(r *http.Request, state string) (bool, error) {
	tenantID, userID, found, err := h.mgr.startedBy(r.Context(), state)
	if err != nil {
		return false, err
	}
	if !found {
		return true, nil
	}
	claims, err := h.sessions.Resolve(r.Context(), auth.TokenFromRequest(r))
	if errors.Is(err, auth.ErrSessionInvalid) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return claims.UserID == userID && claims.WorkspaceID == tenantID, nil
}

// HandleUsage is a connected Token Hub account's balance and this month's spend, in ₮.
func (h *Handler) HandleUsage(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	usage, err := h.mgr.TokenHubUsage(r.Context(), tenantID, chi.URLParam(r, "id"))
	if err != nil {
		providerFailure(w, err)
		return
	}
	httpx.JSON(w, http.StatusOK, usage)
}

func (h *Handler) HandleDisconnect(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	id := chi.URLParam(r, "id")
	if err := h.mgr.Disconnect(r.Context(), tenantID, id); err != nil {
		integrationError(w, err)
		return
	}
	claims, _ := auth.UserFromContext(r.Context())
	nexus.Audit(r.Context(), tenantID, claims.UserID, "integration.disconnect", "integration",
		map[string]any{"id": id})
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "disconnected"})
}

// MaxExportBody is the largest file HandleExportFile takes, the multipart envelope included: a
// signed PDF (e-ID's PAdES input is at most ~10 MB; the stamp adds little).
const MaxExportBody = 16 << 20

// HandleExportFile stores one uploaded file (multipart field "file") in the connector {id} — Google
// Drive or Dropbox — and answers where it went (ExportResult: its link included).
func (h *Handler) HandleExportFile(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, MaxExportBody)
	file, header, err := r.FormFile("file")
	if err != nil {
		httpx.Error(w, http.StatusBadRequest, "a file is required (multipart field \"file\")")
		return
	}
	defer func() { _ = file.Close() }()
	content, err := io.ReadAll(file)
	if err != nil {
		httpx.Error(w, http.StatusBadRequest, "the file could not be read")
		return
	}
	id := chi.URLParam(r, "id")
	res, err := h.mgr.ExportFile(r.Context(), tenantID, id, header.Filename, content, "manual")
	if err != nil {
		providerFailure(w, err)
		return
	}
	claims, _ := auth.UserFromContext(r.Context())
	nexus.Audit(r.Context(), tenantID, claims.UserID, "integration.file_export", "integration",
		map[string]any{"id": id, "file": header.Filename})
	httpx.JSON(w, http.StatusOK, res)
}

func (h *Handler) HandleDeliveries(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	limit := 50
	if raw := r.URL.Query().Get("limit"); raw != "" {
		if parsed, convErr := strconv.Atoi(raw); convErr == nil {
			limit = parsed
		}
	}
	list, err := h.mgr.Deliveries(r.Context(), tenantID, limit)
	if err != nil {
		httpx.ServerError(w, r, err, "failed to load delivery history")
		return
	}
	httpx.JSON(w, http.StatusOK, list)
}

func (h *Handler) HandleOAuthCallback(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	// Read before the state is redeemed below: it names the workspace the connect began in.
	settingsURL := strings.TrimRight(strings.TrimSpace(os.Getenv("PUBLIC_ORIGIN")), "/") + h.mgr.screenFor(r.Context(), query.Get("state"))

	if providerErr := query.Get("error"); providerErr != "" {
		http.Redirect(w, r, settingsURL+"?connected=0&reason="+url.QueryEscape(providerErr), http.StatusFound)
		return
	}
	// Before the state is redeemed: a session that did not begin this connect
	// leaves the state where it is, for the one that did.
	if state := query.Get("state"); state != "" {
		started, err := h.startedBySession(r, state)
		if err != nil {
			slog.Warn("integration: oauth callback could not check who began the connect", "error", err)
			http.Redirect(w, r, settingsURL+"?connected=0", http.StatusFound)
			return
		}
		if !started {
			slog.Warn("integration: oauth callback from a session that did not begin the connect")
			http.Redirect(w, r, settingsURL+"?connected=0"+connectFailureReason(errConnectOtherSession), http.StatusFound)
			return
		}
	}

	res, err := h.mgr.CompleteConnect(r.Context(), query.Get("state"), query.Get("code"))
	if err != nil {
		slog.Warn("integration: oauth callback failed", "error", err)
		http.Redirect(w, r, settingsURL+"?connected=0"+connectFailureReason(err), http.StatusFound)
		return
	}

	nexus.Audit(r.Context(), res.TenantID, res.UserID, "integration.connected", "integration",
		map[string]any{
			"id":            res.Connector.ID,
			"provider":      res.Connector.Provider,
			"account_label": res.Connector.AccountLabel,
		})

	http.Redirect(w, r, settingsURL+"?connected=1&name="+url.QueryEscape(res.Connector.Name), http.StatusFound)
}

// connectFailureReason is what a failed connect tells the settings screen: the
// two refusals written for the person, in their own words, and nothing for any
// other failure. A database's or a provider's text is logged by the caller;
// the screen has its own sentence for a connect that failed without a reason.
func connectFailureReason(err error) string {
	for _, refusal := range []error{errConnectIncomplete, errConnectLinkSpent, errConnectOtherSession} {
		if errors.Is(err, refusal) {
			return "&reason=" + url.QueryEscape(refusal.Error())
		}
	}
	return ""
}

// HandleDriveFiles lists the files in the Google Drive connector {id}.
func (h *Handler) HandleDriveFiles(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	files, err := h.mgr.DriveFiles(r.Context(), tenantID, chi.URLParam(r, "id"))
	if err != nil {
		providerFailure(w, err)
		return
	}
	httpx.JSON(w, http.StatusOK, files)
}

// HandleDriveFile answers one Drive file's bytes, for the dialog's download.
func (h *Handler) HandleDriveFile(w http.ResponseWriter, r *http.Request) {
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	body, kind, err := h.mgr.DriveFileContent(r.Context(), tenantID, chi.URLParam(r, "id"), chi.URLParam(r, "fileID"))
	if err != nil {
		providerFailure(w, err)
		return
	}
	if kind == "" {
		kind = "application/octet-stream"
	}
	w.Header().Set("Content-Type", kind)
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Content-Disposition", "attachment")
	_, _ = w.Write(body)
}

// providerFailure maps our own refusals as usual and anything past them — the
// provider's answer — to 502, logged with the provider's own explanation.
func providerFailure(w http.ResponseWriter, err error) {
	var invalid *InvalidError
	if errors.Is(err, ErrNotFound) || errors.Is(err, ErrNoEncryptionKey) ||
		errors.Is(err, ErrProviderUnavailable) || errors.As(err, &invalid) {
		integrationError(w, err)
		return
	}
	slog.Error("integration: provider call failed", "error", err)
	httpx.Error(w, http.StatusBadGateway, "the connected service refused the request")
}
