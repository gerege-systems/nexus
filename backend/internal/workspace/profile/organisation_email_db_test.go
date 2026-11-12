package profile

import (
	"context"
	"net/http"
	"testing"
)

// An organisation's email is kept only once a code proved it reaches somebody
// there; clearing it needs no proof.
func TestAnOrganisationEmailIsKeptOnlyOnceProven(t *testing.T) {
	f := newProfileFixture(t)
	address := "office-" + f.tenantID[:8] + "@example.org"

	if res := f.do(t, http.MethodPut, "/api/v1/tenant/profile", `{"email":"`+address+`"}`); res.Code != http.StatusConflict {
		t.Fatalf("an unproven address answered %d, want 409: %s", res.Code, res.Body)
	}
	if _, err := f.pool.Exec(context.Background(),
		`INSERT INTO workspace.email_verifications (tenant_id, purpose, email, token_hash, status, expires_at, verified_at)
		 VALUES ($1::uuid, 'org_email', $2, repeat('0', 64), 'VERIFIED', now() + interval '10 minutes', now())`,
		f.tenantID, address); err != nil {
		t.Fatal(err)
	}
	if res := f.do(t, http.MethodPut, "/api/v1/tenant/profile", `{"email":"`+address+`"}`); res.Code != http.StatusOK {
		t.Fatalf("a proven address answered %d: %s", res.Code, res.Body)
	}
	if res := f.do(t, http.MethodPut, "/api/v1/tenant/profile", `{"email":""}`); res.Code != http.StatusOK {
		t.Fatalf("clearing answered %d: %s", res.Code, res.Body)
	}
}

// What e-ID vouched for at founding — the legal name and the register — is not
// typed over; sending it unchanged is not a change.
func TestWhatEIDVouchedForIsNotTypedOver(t *testing.T) {
	f := newProfileFixture(t)
	if _, err := f.pool.Exec(context.Background(),
		`UPDATE registry.tenants SET founded_by = $2::uuid WHERE id = $1::uuid`, f.tenantID, f.userID); err != nil {
		t.Fatal(err)
	}
	if _, err := f.pool.Exec(context.Background(),
		`UPDATE workspace.tenant_profiles SET legal_name = 'Бүртгэлийн ХХК', registration_number = '1234567' WHERE tenant_id = $1::uuid`,
		f.tenantID); err != nil {
		t.Fatal(err)
	}
	if res := f.do(t, http.MethodPut, "/api/v1/tenant/profile", `{"legal_name":"Өөр ХХК"}`); res.Code != http.StatusConflict {
		t.Errorf("retyping the legal name answered %d, want 409: %s", res.Code, res.Body)
	}
	if res := f.do(t, http.MethodPut, "/api/v1/tenant/profile", `{"registration_number":"1234567","phone":"77001100"}`); res.Code != http.StatusOK {
		t.Errorf("the register unchanged beside a phone answered %d: %s", res.Code, res.Body)
	}
}
