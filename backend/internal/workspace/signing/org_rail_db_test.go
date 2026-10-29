/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Signing in an organisation's name, against a database, with eID faked.
 */

package signing

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/eidsign"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/audit"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/workspace/identity/eidmongolia"
	"github.com/gerege-systems/nexus-gerege-private/backend/pkg/nexus"
)

// fakeOrgEID stands in for eID. audited records, at the moment a ceremony is
// started, whether the audit row was already in the table.
type fakeOrgEID struct {
	pool       *pgxpool.Pool
	tenantID   string
	reps       []eidmongolia.Representation
	signErr    error
	completed  eidmongolia.Completed
	asked      []string // personEtsi per Representations call
	onBehalfOf string
	signed     string // "pdf" or "digest"
	audited    bool
}

func (f *fakeOrgEID) Enabled() bool { return true }

func (f *fakeOrgEID) Representations(_ context.Context, personEtsi string) ([]eidmongolia.Representation, error) {
	f.asked = append(f.asked, personEtsi)
	return f.reps, nil
}

func (f *fakeOrgEID) sawAudit() bool {
	var n int
	_ = f.pool.QueryRow(context.Background(),
		`SELECT count(*) FROM workspace.audit_events WHERE tenant_id = $1::uuid AND action = 'esign.org_sign_requested'`,
		f.tenantID).Scan(&n)
	return n > 0
}

func (f *fakeOrgEID) SignPDF(_ context.Context, in eidmongolia.SignRequest) (eidmongolia.InitResult, error) {
	f.signed, f.onBehalfOf, f.audited = "pdf", in.OnBehalfOfOrg, f.sawAudit()
	return eidmongolia.InitResult{SessionID: "s-pdf", VerificationCode: "1234"}, f.signErr
}

func (f *fakeOrgEID) SignDigest(_ context.Context, _, _, _, _, _, onBehalfOfOrg string) (eidmongolia.InitResult, error) {
	f.signed, f.onBehalfOf, f.audited = "digest", onBehalfOfOrg, f.sawAudit()
	return eidmongolia.InitResult{SessionID: "s-digest", VerificationCode: "5678"}, f.signErr
}

func (f *fakeOrgEID) Completed(context.Context, string, string) (eidmongolia.Completed, error) {
	return f.completed, nil
}

type fakePerms map[string]bool

func (p fakePerms) GetUserPermissions(context.Context, string, string) (map[string]bool, error) {
	return p, nil
}

func actingAs(tenantID, userID string, admin bool) context.Context {
	return nexus.WithUser(nexus.WithWorkspaceID(context.Background(), tenantID),
		nexus.UserClaims{UserID: userID, WorkspaceID: tenantID, IsAdmin: admin})
}

func TestSigningForAnOrganisation(t *testing.T) {
	s, pool := testStore(t)
	audit.UseDatabase(pool)
	t.Cleanup(func() { audit.UseDatabase(nil) })
	// Left in place: a nil func cannot withdraw a func-typed capability (it
	// boxes to a non-nil interface), and with the database withdrawn above
	// audit.Record is the log line every other test would get anyway.
	nexus.Provide[nexus.AuditSink](audit.Record)

	org := tenant(t, pool, "org-sign")
	register := "7" + time.Now().Format("150405")
	if _, err := pool.Exec(context.Background(),
		`UPDATE workspace.tenant_profiles SET registration_number = $2 WHERE tenant_id = $1::uuid`, org, register); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM workspace.audit_events WHERE tenant_id = $1::uuid`, org)
	})
	other := tenant(t, pool, "org-sign-other")
	member, etsi := citizen(t, pool, org)
	digest := strings.Repeat("ab", 32)
	request := func() nexus.OrgSignatureRequest {
		return nexus.OrgSignatureRequest{
			WorkspaceID: org, Permission: "registry.sign", DigestHex: digest,
			DisplayText: "Гэрээ №1", DocumentName: "geree-1",
		}
	}
	rail := func(perms fakePerms, reps ...eidmongolia.Representation) (orgRail, *fakeOrgEID) {
		eid := &fakeOrgEID{pool: pool, tenantID: org, reps: reps}
		return orgRail{store: s, perms: perms, eid: eid}, eid
	}
	ours := eidmongolia.Representation{OrgEtsi: "NTRMN-" + register, OrgRegister: register, OrgName: "Тест ХХК"}

	t.Run("a member without the permission is refused", func(t *testing.T) {
		r, eid := rail(fakePerms{"registry.read": true}, ours)
		_, err := r.SignForOrganisation(actingAs(org, member, false), request())
		if !errors.Is(err, nexus.ErrForbidden) {
			t.Fatalf("got %v, want ErrForbidden", err)
		}
		if len(eid.asked) != 0 || eid.signed != "" {
			t.Error("eID was asked before the permission check refused")
		}
	})

	t.Run("another workspace's id is refused", func(t *testing.T) {
		r, eid := rail(fakePerms{"registry.sign": true}, ours)
		req := request()
		req.WorkspaceID = other
		if _, err := r.SignForOrganisation(actingAs(org, member, true), req); !errors.Is(err, nexus.ErrForbidden) {
			t.Fatalf("got %v, want ErrForbidden", err)
		}
		if eid.signed != "" {
			t.Error("a ceremony started in another organisation's name")
		}
	})

	t.Run("an impersonated session is refused", func(t *testing.T) {
		r, _ := rail(fakePerms{"registry.sign": true}, ours)
		ctx := nexus.WithUser(nexus.WithWorkspaceID(context.Background(), org),
			nexus.UserClaims{UserID: member, WorkspaceID: org, IsAdmin: true, Impersonated: true})
		if _, err := r.SignForOrganisation(ctx, request()); !errors.Is(err, nexus.ErrForbidden) {
			t.Fatalf("got %v, want ErrForbidden", err)
		}
	})

	t.Run("an empty permission is not 'anyone'", func(t *testing.T) {
		r, _ := rail(fakePerms{"": true}, ours)
		req := request()
		req.Permission = ""
		if _, err := r.SignForOrganisation(actingAs(org, member, false), req); err == nil {
			t.Fatal("signed with no permission named")
		}
	})

	t.Run("a citizen eID does not list is not a representative", func(t *testing.T) {
		r, eid := rail(fakePerms{"registry.sign": true},
			eidmongolia.Representation{OrgEtsi: "NTRMN-0000001", OrgRegister: "0000001"},
			// Ours, but the right has lapsed.
			eidmongolia.Representation{OrgEtsi: ours.OrgEtsi, ValidTo: ptr(time.Now().Add(-time.Hour))})
		if _, err := r.SignForOrganisation(actingAs(org, member, false), request()); !errors.Is(err, nexus.ErrNotRepresentative) {
			t.Fatalf("got %v, want ErrNotRepresentative", err)
		}
		if len(eid.asked) != 1 || eid.asked[0] != etsi {
			t.Errorf("eID was asked about %v, want the caller %s", eid.asked, etsi)
		}
		if eid.signed != "" || eid.sawAudit() {
			t.Error("a refused representation reached the ceremony or the audit trail")
		}
	})

	t.Run("eID's own refusal is the same error", func(t *testing.T) {
		r, eid := rail(fakePerms{"registry.sign": true}, ours)
		eid.signErr = eidsign.ErrNotRepresentative
		if _, err := r.SignForOrganisation(actingAs(org, member, false), request()); !errors.Is(err, nexus.ErrNotRepresentative) {
			t.Fatalf("got %v, want ErrNotRepresentative", err)
		}
	})

	t.Run("a digest is signed in the organisation's name, audited first", func(t *testing.T) {
		_, _ = pool.Exec(context.Background(), `DELETE FROM workspace.audit_events WHERE tenant_id = $1::uuid`, org)
		r, eid := rail(fakePerms{"registry.sign": true}, ours)
		session, err := r.SignForOrganisation(actingAs(org, member, false), request())
		if err != nil {
			t.Fatal(err)
		}
		if eid.signed != "digest" || eid.onBehalfOf != "NTRMN-"+register {
			t.Errorf("signed %q on behalf of %q, want digest for NTRMN-%s", eid.signed, eid.onBehalfOf, register)
		}
		if !eid.audited {
			t.Error("the ceremony started before its audit row was written")
		}
		if session.SessionID != "s-digest" || session.OrgRegister != register || session.OrgName != "Тест ХХК" ||
			session.SignerRegNumber != civilIDFromEtsi(etsi) {
			t.Errorf("session = %+v", session)
		}
		var userID, onBehalfOf string
		if err := pool.QueryRow(context.Background(),
			`SELECT user_id, details->>'on_behalf_of' FROM workspace.audit_events
			  WHERE tenant_id = $1::uuid AND action = 'esign.org_sign_requested'`, org).Scan(&userID, &onBehalfOf); err != nil {
			t.Fatal(err)
		}
		if userID != member || onBehalfOf != "NTRMN-"+register {
			t.Errorf("audit row by %s for %s", userID, onBehalfOf)
		}
	})

	t.Run("a PDF goes the document way", func(t *testing.T) {
		r, eid := rail(fakePerms{"registry.sign": true}, ours)
		req := request()
		req.DigestHex, req.PDF = "", []byte(testPDF)
		if _, err := r.SignForOrganisation(actingAs(org, member, false), req); err != nil {
			t.Fatal(err)
		}
		if eid.signed != "pdf" || eid.onBehalfOf != "NTRMN-"+register {
			t.Errorf("signed %q on behalf of %q", eid.signed, eid.onBehalfOf)
		}
	})

	t.Run("a workspace with no register cannot sign in its name", func(t *testing.T) {
		r, _ := rail(fakePerms{"registry.sign": true}, ours)
		otherMember, _ := citizen(t, pool, other)
		req := request()
		req.WorkspaceID = other
		if _, err := r.SignForOrganisation(actingAs(other, otherMember, false), req); !errors.Is(err, nexus.ErrNoOrganisationRegister) {
			t.Fatalf("got %v, want ErrNoOrganisationRegister", err)
		}
	})
}

// The result names the organisation eID confirmed, and a personal ceremony is
// not handed back as the company's.
func TestAnOrganisationSignatureIsReadBackFromTheCeremony(t *testing.T) {
	at := time.Date(2026, 10, 22, 9, 0, 0, 0, time.UTC)
	eid := &fakeOrgEID{completed: eidmongolia.Completed{
		SignerName: "Бат Дорж", SignerSerial: "PNOMN-1", SignerCert: "MIIB", SignedAt: at,
		OnBehalfOfOrg: "NTRMN-1234567", OnBehalfOfOrgName: "Тест ХХК",
	}}
	r := orgRail{eid: eid}
	got, err := r.OrganisationSignature(context.Background(), "1", "s")
	if err != nil {
		t.Fatal(err)
	}
	want := nexus.OrgSignature{OrgRegister: "1234567", OrgName: "Тест ХХК", SignerRegNumber: "1",
		SignerName: "Бат Дорж", SignerSerial: "PNOMN-1", SignedAt: at, Certificate: "MIIB"}
	if got != want {
		t.Errorf("got %+v, want %+v", got, want)
	}

	eid.completed.OnBehalfOfOrg = ""
	if _, err := r.OrganisationSignature(context.Background(), "1", "s"); err == nil {
		t.Error("a personal signature came back as an organisation's")
	}
}

func ptr[T any](v T) *T { return &v }
