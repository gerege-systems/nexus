package nexus

import (
	"context"
	"net/http"
)

// ConsoleOperator is who is signed in to the platform console, on a request to
// a console app's own API (ConsoleApp.RegisterConsoleRoutes). The app's gate
// has already checked ConsoleCapability; this is for an app whose routes need
// different capabilities — one that reads for every role, and lets the help
// desk answer while only an operator publishes.
type ConsoleOperator struct {
	ID    string
	Email string
	Name  string
	// Role is the operator's role: superadmin, operator, support or auditor.
	Role string
	may  func(capability string) bool
}

// NewConsoleOperator is the core's: the console's gate builds one per request,
// with the role's own check.
func NewConsoleOperator(id, email, name, role string, may func(capability string) bool) ConsoleOperator {
	return ConsoleOperator{ID: id, Email: email, Name: name, Role: role, may: may}
}

// May reports whether the operator's role holds the capability ("settings.write",
// "support.act" …), as the core's own routes decide it.
func (o ConsoleOperator) May(capability string) bool { return o.may != nil && o.may(capability) }

type consoleOperatorKey struct{}

// WithConsoleOperator puts the operator on a console app's request (the core's gate).
func WithConsoleOperator(ctx context.Context, op ConsoleOperator) context.Context {
	return context.WithValue(ctx, consoleOperatorKey{}, op)
}

// ConsoleOperatorFrom reads who is signed in to the console; false outside a
// console app's API.
func ConsoleOperatorFrom(ctx context.Context) (ConsoleOperator, bool) {
	op, ok := ctx.Value(consoleOperatorKey{}).(ConsoleOperator)
	return op, ok
}

// RequireConsoleCapability gates one of a console app's routes on a capability
// of the operator's role: 401 with no operator, 403 when the role does not hold it.
func RequireConsoleCapability(capability string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			op, ok := ConsoleOperatorFrom(r.Context())
			if !ok {
				Error(w, http.StatusUnauthorized, "unauthorized")
				return
			}
			if !op.May(capability) {
				Error(w, http.StatusForbidden, "forbidden: this role may not "+capability)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}
