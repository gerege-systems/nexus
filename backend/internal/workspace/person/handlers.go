/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package person

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/gerege-systems/nexus/backend/internal/platform/httpx"
	"github.com/gerege-systems/nexus/backend/internal/platform/joinform"
	"github.com/gerege-systems/nexus/backend/internal/platform/live"
	"github.com/gerege-systems/nexus/backend/internal/platform/pgerr"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// deletionSignInWindow is how recently somebody must have signed in to schedule
// the deletion of their account or of an organisation they founded — the
// window the platform's other step-ups use (nexus.RequireFreshSignIn).
const deletionSignInWindow = 10 * time.Minute

// doorPerMinute and doorBurst are what one caller address may ask of the join
// door and of asking through it, together. The door is the one route in this
// tree a stranger can put any name to, so it is budgeted; the numbers leave
// room for a hall of people scanning the same QR from one network.
const (
	doorPerMinute = 60
	doorBurst     = 30
)

// Routes mounts what a person asks for on their own behalf.
//
// The gate is handed in rather than imported, and that is the whole reason this
// package can sit beside the workspace plane instead of inside it. Resolving a
// session is the workspace plane's work — it owns the table, the cookie and the
// rules about suspension — and importing it here would bring every query in
// that package with it, each one written for somebody acting inside an
// organisation. So the host, which is the one file allowed to name more than
// one of these trees, passes the middleware in. See internal/server/server.go.
func (s *Store) Routes(r chi.Router, gate func(http.Handler) http.Handler) {
	// An organisation's door (/join/<slug>, the QR on its wall): readable by
	// anybody, so the page can say whose door it is before asking them to
	// sign in. Read as the public role (Store.Door), on a budget per caller
	// address that asking to join (below) shares.
	doorLimit := nexus.RateLimit(doorPerMinute, doorBurst)
	r.With(doorLimit).Get("/api/v1/join/{slug}", s.HandleDoor)
	// A «Work» page shared by its link, and the Telegram bot's webhook
	// (work_tools.go, channels.go): no session, each checks its own token.
	r.Get("/api/v1/pages/{token}", s.HandleSharedPage)
	r.Post("/api/v1/channels/telegram/webhook", s.HandleTelegramWebhook)
	r.Route("/api/v1/me", func(mr chi.Router) {
		mr.Use(gate)
		mr.Get("/items", s.HandleItems)
		mr.With(doorLimit).Post("/join-requests", s.HandleAsk)
		mr.Delete("/join-requests/{id}", s.HandleWithdraw)
		mr.Get("/representations", s.HandleRepresentations)
		mr.Post("/organisations", s.HandleFound)
		mr.Post("/organisation/representatives", s.HandleRepresentativesFromEID)
		mr.Get("/organisations/founded", s.HandleFounded)
		mr.Get("/sandbox", s.HandleSandbox)
		mr.Post("/sandbox", s.HandleOpenSandbox)
		// Scheduling a deletion asks for a fresh sign-in: an old cookie must
		// not be enough to end an account or an organisation. Taking one back
		// (DELETE) protects, so it is never slowed down.
		fresh := nexus.RequireFreshSignIn(deletionSignInWindow)
		mr.With(fresh).Post("/organisations/{id}/deletion", s.HandleOrganisationDeletion)
		mr.Delete("/organisations/{id}/deletion", s.HandleOrganisationDeletion)
		mr.With(fresh).Post("/deletion", s.HandleAccountDeletion)
		mr.Get("/directory", s.HandleDirectory)
		mr.Get("/directory/organisations", s.HandleOrganisationDirectory)
		mr.Get("/notifications", s.HandleNotifications)
		mr.Get("/received", s.HandleReceivedList)
		mr.Get("/received/{id}", s.HandleReceived)
		mr.Delete("/received/{id}", s.HandleReceived)
		// «Work»: the person's tasks and the conversation of each (work.go).
		mr.Get("/tasks", s.HandleTasks)
		mr.Post("/tasks", s.HandleTasks)
		mr.Get("/tasks/{id}", s.HandleTask)
		mr.Patch("/tasks/{id}", s.HandleTask)
		mr.Delete("/tasks/{id}", s.HandleTask)
		mr.Post("/tasks/{id}/turns", s.HandleTaskTurn)
		mr.Get("/projects", s.HandleProjects)
		mr.Post("/projects", s.HandleProjects)
		mr.Patch("/projects/{id}", s.HandleProject)
		mr.Delete("/projects/{id}", s.HandleProject)
		mr.Get("/skills", s.HandleSkills)
		mr.Post("/skills", s.HandleSkills)
		mr.Post("/skills/{id}", s.HandleSkill)
		mr.Get("/connectors", s.HandleConnectors)
		mr.Post("/connectors", s.HandleConnectors)
		mr.Post("/connectors/callback", s.HandleConnectCallback)
		mr.Post("/connectors/{id}/connect", s.HandleConnect)
		mr.Patch("/connectors/{id}", s.HandleConnector)
		mr.Delete("/connectors/{id}", s.HandleConnector)
		mr.Patch("/skills/{id}", s.HandleSkill)
		mr.Delete("/skills/{id}", s.HandleSkill)
		mr.Get("/schedules", s.HandleSchedules)
		mr.Post("/schedules", s.HandleSchedules)
		mr.Patch("/schedules/{id}", s.HandleSchedule)
		mr.Delete("/schedules/{id}", s.HandleSchedule)
		mr.Post("/schedules/{id}/run", s.HandleSchedule)
		mr.Get("/pages", s.HandlePages)
		mr.Post("/pages", s.HandlePages)
		mr.Get("/pages/{id}", s.HandlePage)
		mr.Patch("/pages/{id}", s.HandlePage)
		mr.Delete("/pages/{id}", s.HandlePage)
		mr.Get("/channels", s.HandleChannels)
		mr.Post("/channels/{kind}", s.HandleChannel)
		mr.Delete("/channels/{kind}", s.HandleChannel)
		mr.Get("/api-keys", s.HandleAPIKeys)
		mr.Post("/api-keys", s.HandleAPIKeys)
		mr.Delete("/api-keys/{id}", s.HandleAPIKey)
		// What changed, as it does: a Server-Sent Events stream of topics to read again (platform/live).
		mr.Get("/live", live.Default.Handler(func(r *http.Request) (string, bool) {
			claims, err := nexus.UserFromContext(r.Context())
			return claims.UserID, err == nil && claims.UserID != ""
		}))
		mr.Get("/notifications/unread-count", s.HandleUnreadCount)
		mr.Post("/notifications/read-all", s.HandleMarkRead)
		mr.Post("/notifications/{id}/read", s.HandleMarkRead)
		mr.Get("/notifications/email-mutes", s.HandleEmailMutes)
		mr.Get("/notifications/email-kinds", s.HandleEmailKinds)
		mr.Put("/notifications/email-mutes/{kind}", s.HandleEmailMute)
		mr.Delete("/notifications/email-mutes/{kind}", s.HandleEmailMute)
		mr.Get("/rp-applications", s.HandleRPApplications)
		mr.Post("/rp-applications", s.HandleApplyRP)
	})
}

// HandleItems answers "what did I ask for, and where has it got to".
//
// Behind the ordinary authenticated group, with no permission of its own. A
// permission would be the wrong shape: this endpoint answers for the workspace
// the request already acts in, and in a home that is one person — there is
// nobody to withhold it from. The row-level policy is what makes that true, and
// it is true whether the workspace is a home or a company: an organisation that
// nothing has published into gets an empty list, not somebody else's.
func (s *Store) HandleItems(w http.ResponseWriter, r *http.Request) {
	limit := 0
	if raw := r.URL.Query().Get("limit"); raw != "" {
		limit, _ = strconv.Atoi(raw)
	}
	items, err := s.Items(r.Context(), limit)
	if err != nil {
		httpx.ServerError(w, r, err, "failed to list requests")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"items": items})
}

// HandleWithdraw takes back the person's own join request while nobody has answered it (Store.Withdraw).
func (s *Store) HandleWithdraw(w http.ResponseWriter, r *http.Request) {
	claims, err := nexus.UserFromContext(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	switch err := s.Withdraw(r.Context(), claims.UserID, chi.URLParam(r, "id")); {
	case err == nil:
		w.WriteHeader(http.StatusNoContent)
	case errors.Is(err, ErrNoOpenRequest):
		httpx.Error(w, http.StatusNotFound, "no open request of yours")
	default:
		httpx.ServerError(w, r, err, "could not withdraw the request")
	}
}

// HandleAsk is somebody asking an organisation to let them in.
//
// By slug, because that is the name a person is given when they are told where
// to apply — it is in the address of every screen that organisation serves. The
// alternative is a picker over every organisation on the deployment, which is a
// directory, and a directory is a decision about what a citizen may enumerate
// rather than a detail of this endpoint.
func (s *Store) HandleAsk(w http.ResponseWriter, r *http.Request) {
	claims, err := nexus.UserFromContext(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	var body struct {
		Slug    string            `json:"slug"`
		Message string            `json:"message"`
		Answers map[string]string `json:"answers"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<16)).Decode(&body); err != nil {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}

	// The organisation's form is checked before anything is asked: a missing
	// answer is the person's to fix, and a request in the queue without it
	// would be one the administrator cannot decide.
	form, err := s.JoinForm(r.Context(), body.Slug)
	if errors.Is(err, ErrNotAsked) {
		httpx.Error(w, http.StatusNotFound, "no organisation answers to that name")
		return
	}
	if err != nil {
		slog.Error("person: could not read a join form", "error", err, "slug", body.Slug)
		httpx.Error(w, http.StatusInternalServerError, "could not read the organisation's form")
		return
	}
	answers, err := joinform.Check(form, body.Answers)
	if err != nil {
		httpx.Error(w, http.StatusBadRequest, err.Error())
		return
	}

	outcome, err := s.Ask(r.Context(), claims.UserID, body.Slug, body.Message)
	if err == nil && len(answers) > 0 {
		if aerr := s.Answer(r.Context(), claims.UserID, outcome.RequestID, answers); aerr != nil {
			slog.Error("person: could not keep the answers to a join form", "error", aerr, "user_id", claims.UserID)
			httpx.Error(w, http.StatusInternalServerError, "could not keep your answers; send the form again")
			return
		}
	}
	switch {
	case err == nil:
		// `joined` rather than a second endpoint: the person pressed one
		// button and the organisation's policy decided what that button did.
		// The screen reads this to know whether to say "asked" or "you are in"
		// — and, in the second case, to reload a workspace list that just
		// gained an entry.
		httpx.JSON(w, http.StatusOK, map[string]any{
			"ok":             true,
			"joined":         outcome.Joined,
			"workspace_id":   outcome.WorkspaceID,
			"workspace_name": outcome.WorkspaceName,
		})
	case errors.Is(err, ErrNotAsked):
		httpx.Error(w, http.StatusNotFound, "no organisation answers to that name")
	default:
		status, message, known := askRefusal(err)
		if !known {
			slog.Error("person: could not ask an organisation to let somebody in",
				"error", err, "user_id", claims.UserID)
		}
		// A code the screen can say in the reader's language: three of these
		// are a 409, which alone reads as «something changed meanwhile».
		if code := askRefusalCodes[message]; code != "" {
			httpx.ErrorCode(w, status, code, message)
			return
		}
		httpx.Error(w, status, message)
	}
}

// SQLSTATEs registry.request_to_join raises its refusals with.
const (
	sqlstateNoDataFound            = "P0002"
	sqlstateNotInPrerequisiteState = "55000"
	sqlstateUniqueViolation        = "23505"
)

// askRefusal turns request_to_join's refusals into fixed sentences.
//
// The function's RAISE EXCEPTIONs are things the person can act on — already a
// member, the organisation is closed — and they used to travel back verbatim as
// err.Error(). That was also the path for every other database failure, whose
// text describes the schema. So the three refusals are recognised by the
// SQLSTATE the function raises them with together with its message, and
// answered in words this file owns; anything else is ours, logged by the
// caller, and answered with a generic 500.
//
// The codes are the function's own (00089, unchanged through 00124):
// no_data_found, object_not_in_prerequisite_state and unique_violation. This
// used to match P0001, which the function has never raised, so an unknown name
// and a closed organisation were 500s and "already a member" fell through to
// the 23505 below and was told it had already asked. The member refusal is
// checked before that fallback because it shares the code with a real
// duplicate request.
// askRefusalCodes names each refusal for the screen (frontend shared/api/error BY_CODE).
var askRefusalCodes = map[string]string{
	"no organisation answers to that name":          "no_such_organisation",
	"this organisation is not accepting members":    "not_accepting_members",
	"you are already a member of this organisation": "already_member",
	"you have already asked this organisation":      "already_asked",
}

func askRefusal(err error) (status int, message string, known bool) {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch {
		case pgErr.Code == sqlstateNoDataFound &&
			strings.HasPrefix(pgErr.Message, "request_to_join: no organisation with slug"):
			return http.StatusNotFound, "no organisation answers to that name", true
		case pgErr.Code == sqlstateNotInPrerequisiteState &&
			strings.HasPrefix(pgErr.Message, "request_to_join: ") &&
			strings.HasSuffix(pgErr.Message, " is not accepting members"):
			return http.StatusConflict, "this organisation is not accepting members", true
		case pgErr.Code == sqlstateUniqueViolation &&
			strings.HasPrefix(pgErr.Message, "request_to_join: already a member of"):
			return http.StatusConflict, "you are already a member of this organisation", true
		}
	}
	if pgerr.IsUniqueViolation(err) {
		return http.StatusConflict, "you have already asked this organisation", true
	}
	return http.StatusInternalServerError, "could not send the request", false
}

// HandleDirectory answers "who does this".
//
// Behind the same gate as the rest: it is a public statement, but a
// deployment-wide list of every organisation is still something to ask a
// signed-in person for rather than the open internet.
func (s *Store) HandleDirectory(w http.ResponseWriter, r *http.Request) {
	limit := 0
	if raw := r.URL.Query().Get("limit"); raw != "" {
		limit, _ = strconv.Atoi(raw)
	}
	found, err := s.Directory(r.Context(), r.URL.Query().Get("code"), limit)
	if err != nil {
		httpx.ServerError(w, r, err, "failed to search the directory")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"providers": found})
}

// HandleOrganisationDirectory answers GET /me/directory/organisations?q=: the
// registered organisations by name or address, to ask to join.
func (s *Store) HandleOrganisationDirectory(w http.ResponseWriter, r *http.Request) {
	claims, err := nexus.UserFromContext(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	found, err := s.Organisations(r.Context(), claims.UserID, r.URL.Query().Get("q"), 0)
	if err != nil {
		slog.Error("person: could not list the organisations", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "failed to search the organisations")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"organisations": found})
}

// HandleDoor answers the public join page: whose door this is and what it asks.
//
// Only an open door answers. One that is shut — suspended, being deleted, or
// closed to citizens by its administrator — is answered exactly as a name
// nobody holds: the route has no session, and telling the two apart would let
// anybody list the organisations of this deployment by trying names. A person
// who is signed in and asks anyway is told why by HandleAsk.
func (s *Store) HandleDoor(w http.ResponseWriter, r *http.Request) {
	door, err := s.Door(r.Context(), chi.URLParam(r, "slug"))
	if errors.Is(err, ErrNotAsked) || (err == nil && !door.Accepting) {
		httpx.Error(w, http.StatusNotFound, "no organisation answers to that name")
		return
	}
	if err != nil {
		slog.Error("person: could not read an organisation's door", "error", err)
		httpx.Error(w, http.StatusInternalServerError, "could not read the organisation")
		return
	}
	httpx.JSON(w, http.StatusOK, door)
}

// HandleRepresentations lists the organisations e-ID says this person may act
// for, and which of them they may open here.
func (s *Store) HandleRepresentations(w http.ResponseWriter, r *http.Request) {
	claims, err := nexus.UserFromContext(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	reps, err := s.MyRepresentations(r.Context(), claims.UserID)
	if errors.Is(err, ErrNoEID) {
		httpx.ErrorCode(w, http.StatusConflict, "no_eid", err.Error())
		return
	}
	if err != nil {
		slog.Error("person: could not read representations", "error", err, "user_id", claims.UserID)
		httpx.Error(w, http.StatusBadGateway, "e-ID did not answer; try again")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"representations": reps})
}

// HandleRepresentativesFromEID is «e-ID-ээс шинэчлэх» on the organisation's representative details
// (RepresentativesFromEID). Filling the director is an administrator's act: the details are theirs.
func (s *Store) HandleRepresentativesFromEID(w http.ResponseWriter, r *http.Request) {
	claims, err := nexus.UserFromContext(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	tenantID, ok := nexus.RequireWorkspace(w, r)
	if !ok {
		return
	}
	director, err := s.RepresentativesFromEID(r.Context(), claims.UserID, tenantID)
	var pgErr *pgconn.PgError
	switch {
	case err == nil:
		httpx.JSON(w, http.StatusOK, map[string]bool{"director": director})
	case errors.Is(err, ErrNoRegister):
		httpx.ErrorCode(w, http.StatusConflict, "no_register", err.Error())
	case errors.Is(err, ErrNoEID):
		httpx.ErrorCode(w, http.StatusConflict, "no_eid", err.Error())
	case errors.As(err, &pgErr) && pgErr.Code == "42501":
		httpx.Error(w, http.StatusForbidden, "only an administrator fills the director")
	default:
		slog.Error("person: could not refresh the representatives from e-ID", "error", err, "tenant_id", tenantID)
		httpx.Error(w, http.StatusBadGateway, "e-ID did not answer; try again")
	}
}

// HandleFound opens an organisation the person represents, with them as its
// first administrator.
func (s *Store) HandleFound(w http.ResponseWriter, r *http.Request) {
	claims, err := nexus.UserFromContext(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	var body struct {
		Register string `json:"register"`
		Slug     string `json:"slug"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<12)).Decode(&body); err != nil {
		httpx.Error(w, http.StatusBadRequest, "malformed request body")
		return
	}
	id, name, err := s.Found(r.Context(), claims.UserID, body.Register, body.Slug)
	switch {
	case err == nil:
		httpx.JSON(w, http.StatusCreated, map[string]any{"workspace_id": id, "workspace_name": name})
	case errors.Is(err, ErrBadSlug):
		httpx.ErrorCode(w, http.StatusBadRequest, "slug_invalid", err.Error())
	case errors.Is(err, ErrNotRepresentative):
		httpx.ErrorCode(w, http.StatusForbidden, "not_representative", err.Error())
	case errors.Is(err, ErrNoEID):
		httpx.ErrorCode(w, http.StatusConflict, "no_eid", err.Error())
	case errors.Is(err, ErrSlugTaken):
		httpx.ErrorCode(w, http.StatusConflict, "slug_taken", err.Error())
	case errors.Is(err, ErrRegisterTaken):
		httpx.ErrorCode(w, http.StatusConflict, "register_taken", err.Error())
	default:
		slog.Error("person: could not found an organisation", "error", err, "user_id", claims.UserID)
		httpx.Error(w, http.StatusInternalServerError, "could not register the organisation")
	}
}

// HandleFounded lists the organisations this person founded, with their
// deletion state.
func (s *Store) HandleFounded(w http.ResponseWriter, r *http.Request) {
	claims, err := nexus.UserFromContext(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	orgs, err := s.FoundedOrganisations(r.Context(), claims.UserID)
	if err != nil {
		slog.Error("person: could not list founded organisations", "error", err, "user_id", claims.UserID)
		httpx.Error(w, http.StatusInternalServerError, "could not list your organisations")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"organisations": orgs})
}

// HandleOrganisationDeletion schedules (POST) or takes back (DELETE) the
// deletion of an organisation this person founded.
func (s *Store) HandleOrganisationDeletion(w http.ResponseWriter, r *http.Request) {
	claims, err := nexus.UserFromContext(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	tenantID := chi.URLParam(r, "id")
	var due time.Time
	if r.Method == http.MethodDelete {
		err = s.RestoreOrganisation(r.Context(), claims.UserID, tenantID)
	} else {
		due, err = s.DeleteOrganisation(r.Context(), claims.UserID, tenantID)
	}
	switch {
	case err == nil && r.Method == http.MethodDelete:
		httpx.JSON(w, http.StatusOK, map[string]any{"restored": true})
	case err == nil:
		slog.Warn("person: a founder scheduled their organisation's deletion",
			"user_id", claims.UserID, "tenant_id", tenantID, "due", due)
		httpx.JSON(w, http.StatusOK, map[string]any{"deletion_scheduled_at": due})
	case errors.Is(err, ErrNotFounder):
		httpx.ErrorCode(w, http.StatusForbidden, "not_founder", err.Error())
	case errors.Is(err, ErrAlreadyScheduled):
		httpx.ErrorCode(w, http.StatusConflict, "already_scheduled", err.Error())
	default:
		slog.Error("person: could not change an organisation's deletion", "error", err,
			"user_id", claims.UserID, "tenant_id", tenantID)
		httpx.Error(w, http.StatusInternalServerError, "could not change the deletion")
	}
}

// HandleAccountDeletion schedules this person's own account for deletion.
// Every session ends with it, this one included.
func (s *Store) HandleAccountDeletion(w http.ResponseWriter, r *http.Request) {
	claims, err := nexus.UserFromContext(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	due, err := s.DeleteAccount(r.Context(), claims.UserID)
	var sole *SoleAdminError
	switch {
	case err == nil:
		slog.Warn("person: an account was scheduled for deletion by its owner",
			"user_id", claims.UserID, "due", due)
		httpx.JSON(w, http.StatusOK, map[string]any{"deletion_scheduled_at": due})
	case errors.As(err, &sole):
		httpx.ErrorCode(w, http.StatusConflict, "sole_admin", sole.Error())
	default:
		slog.Error("person: could not schedule an account deletion", "error", err, "user_id", claims.UserID)
		httpx.Error(w, http.StatusInternalServerError, "could not delete the account")
	}
}
