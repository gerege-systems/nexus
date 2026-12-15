/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Who may be asked to sign, and what: /esign/sign/init against a database,
 * with the e-ID ceremony mocked.
 */

package signing

import (
	"bytes"
	"context"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gerege-systems/nexus/backend/internal/workspace/identity/eidmongolia"
	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// signingRails is the e-ID rail over the test database, ceremonies mocked.
func signingRails(t *testing.T) (*Rails, *store, *pgxpool.Pool) {
	t.Helper()
	s, pool := testStore(t)
	// A mock runs only in a named non-production environment.
	t.Setenv("ENVIRONMENT", "test")
	t.Setenv("EID_SIGN_MOCK_MODE", "true")
	eid, err := eidmongolia.New(pool)
	if err != nil {
		t.Fatal(err)
	}
	return &Rails{db: pool, store: s, eid: eid}, s, pool
}

// citizen is a person with a linked e-ID, a member of tenantID when one is
// given. It returns their user id and ETSI id.
func citizen(t *testing.T, pool *pgxpool.Pool, tenantID string) (string, string) {
	t.Helper()
	ctx := context.Background()
	var userID string
	if err := pool.QueryRow(ctx,
		`INSERT INTO registry.users(email, password_hash, name) VALUES($1,'x','signer') RETURNING id::text`,
		"signer+"+uuid.NewString()+"@signing.invalid").Scan(&userID); err != nil {
		t.Fatalf("insert user: %v", err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id=$1`, userID) })
	etsi := "PNOMN-" + strings.ToUpper(strings.ReplaceAll(uuid.NewString(), "-", "")[:12])
	if _, err := pool.Exec(ctx,
		`INSERT INTO registry.user_eid_identities(user_id, person_etsi, given_name, surname, claims)
		 VALUES($1,$2,'Бат','Дорж','{}'::jsonb)`, userID, etsi); err != nil {
		t.Fatalf("insert e-ID identity: %v", err)
	}
	if tenantID != "" {
		if _, err := pool.Exec(ctx,
			`INSERT INTO workspace.memberships(tenant_id, user_id) VALUES($1,$2)`, tenantID, userID); err != nil {
			t.Fatalf("insert membership: %v", err)
		}
	}
	return userID, etsi
}

// signAs posts to sign/init as an administrator of tenantID, so the
// permission check is not what answers.
func signAs(r *Rails, tenantID, userID, contentType string, body []byte) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodPost, "/api/v1/esign/sign/init", bytes.NewReader(body))
	req.Header.Set("Content-Type", contentType)
	ctx := nexus.WithUser(nexus.WithWorkspaceID(req.Context(), tenantID),
		nexus.UserClaims{UserID: userID, WorkspaceID: tenantID, IsAdmin: true})
	w := httptest.NewRecorder()
	r.signInitHandler(w, req.WithContext(ctx))
	return w
}

func signJSON(r *Rails, tenantID, userID, documentID, signerID string) *httptest.ResponseRecorder {
	return signAs(r, tenantID, userID, "application/json",
		[]byte(`{"document_id":"`+documentID+`","signer_id":"`+signerID+`"}`))
}

const testPDF = "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"

// signer_id names whose phone the PIN2 prompt lands on. A citizen who is not
// a member of this organisation is not somebody it may ask.
func TestOnlyAMemberOfTheOrganisationIsAskedToSign(t *testing.T) {
	r, s, pool := signingRails(t)
	org := tenant(t, pool, "signer")
	actor, _ := citizen(t, pool, org)
	_, colleague := citizen(t, pool, org)
	_, stranger := citizen(t, pool, "")
	elsewhere := tenant(t, pool, "signer-elsewhere")
	_, outsider := citizen(t, pool, elsewhere)

	for name, signer := range map[string]string{"stranger": stranger, "another organisation's member": outsider} {
		doc := document(t, s, org, "contract-"+uuid.NewString()[:8])
		if w := signJSON(r, org, actor, doc.ID, signer); w.Code != http.StatusForbidden {
			t.Errorf("%s: a PIN2 prompt was pushed outside the organisation: %d %s", name, w.Code, w.Body.String())
		}
	}
	doc := document(t, s, org, "contract-colleague")
	if w := signJSON(r, org, actor, doc.ID, colleague); w.Code != http.StatusOK {
		t.Errorf("a colleague could not be asked to sign: %d %s", w.Code, w.Body.String())
	}
}

// A file uploaded beside document_id is signed as that document only when it
// is that document: the signature is stored as the document's signed PDF.
func TestAnUploadSignedForAStoredDocumentMustBeThatDocument(t *testing.T) {
	r, s, pool := signingRails(t)
	org := tenant(t, pool, "upload")
	actor, _ := citizen(t, pool, org)
	_, colleague := citizen(t, pool, org)
	doc, err := s.createDocument(context.Background(), org, "", "stored", "stored.pdf", "sha256:x", 1, []byte(testPDF))
	if err != nil {
		t.Fatal(err)
	}
	upload := func(pdf string) *httptest.ResponseRecorder {
		var body bytes.Buffer
		form := multipart.NewWriter(&body)
		part, _ := form.CreateFormFile("file", "other.pdf")
		_, _ = part.Write([]byte(pdf))
		_ = form.WriteField("document_id", doc.ID)
		_ = form.WriteField("signer_id", colleague)
		_ = form.Close()
		return signAs(r, org, actor, form.FormDataContentType(), body.Bytes())
	}
	if w := upload(strings.Replace(testPDF, "1 0 obj", "2 0 obj", 1)); w.Code != http.StatusBadRequest {
		t.Errorf("another PDF was accepted as the stored document: %d %s", w.Code, w.Body.String())
	}
	if w := upload(testPDF); w.Code != http.StatusOK {
		t.Errorf("the stored document's own bytes were refused: %d %s", w.Code, w.Body.String())
	}
}

// A tenant that turns self-signing off does not let the uploader sign their
// own document; somebody else still may.
func TestTheUploaderDoesNotSignTheirOwnDocumentWhenSelfSignIsOff(t *testing.T) {
	r, s, pool := signingRails(t)
	org := tenant(t, pool, "selfsign")
	uploader, own := citizen(t, pool, org)
	_, colleague := citizen(t, pool, org)
	policy := DefaultPolicy()
	policy.AllowSelfSign = false
	if err := s.saveSettings(context.Background(), org, "", "policy", policy); err != nil {
		t.Fatal(err)
	}
	mine := func() *Document {
		doc, err := s.createDocument(context.Background(), org, uploader, "mine", "mine.pdf", "sha256:"+uuid.NewString(), 1, []byte(testPDF))
		if err != nil {
			t.Fatal(err)
		}
		return doc
	}
	if w := signJSON(r, org, uploader, mine().ID, own); w.Code != http.StatusForbidden {
		t.Errorf("the uploader signed their own document: %d %s", w.Code, w.Body.String())
	}
	if w := signJSON(r, org, uploader, mine().ID, colleague); w.Code != http.StatusOK {
		t.Errorf("a colleague could not sign it: %d %s", w.Code, w.Body.String())
	}
}

// unlinked is a person whose account has no e-ID.
func unlinked(t *testing.T, pool *pgxpool.Pool) string {
	t.Helper()
	var userID string
	if err := pool.QueryRow(context.Background(),
		`INSERT INTO registry.users(email, password_hash, name) VALUES($1,'x','password person') RETURNING id::text`,
		"unlinked+"+uuid.NewString()+"@signing.invalid").Scan(&userID); err != nil {
		t.Fatalf("insert user: %v", err)
	}
	t.Cleanup(func() { _, _ = pool.Exec(context.Background(), `DELETE FROM registry.users WHERE id=$1`, userID) })
	return userID
}

// signInHome posts to sign/init as a person in tenantID, with no admin claim,
// so the own-home rules are the ones that answer.
func signInHome(r *Rails, tenantID, userID, documentID, signerID string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodPost, "/api/v1/esign/sign/init",
		strings.NewReader(`{"document_id":"`+documentID+`","signer_id":"`+signerID+`"}`))
	req.Header.Set("Content-Type", "application/json")
	ctx := nexus.WithUser(nexus.WithWorkspaceID(req.Context(), tenantID),
		nexus.UserClaims{UserID: userID, WorkspaceID: tenantID})
	w := httptest.NewRecorder()
	r.signInitHandler(w, req.WithContext(ctx))
	return w
}

// A home has no members to hold a named signer to, so a person there cannot
// push a PIN2 prompt to another citizen's phone: a linked account signs only
// as itself, and an unlinked one names a number only where the deployment
// opts in — and never a number linked to somebody else's account.
func TestAPersonInTheirHomeCannotAskAnotherCitizenToSign(t *testing.T) {
	r, s, pool := signingRails(t)
	t.Setenv("SIGNING_PERSONAL_NAMED_SIGNER", "")
	_, stranger := citizen(t, pool, "")
	unknown := "PNOMN-" + strings.ToUpper(strings.ReplaceAll(uuid.NewString(), "-", "")[:12])

	linked, self := citizen(t, pool, "")
	linkedHome := home(t, pool, linked)
	for name, signer := range map[string]string{"linked citizen": stranger, "unlinked number": unknown} {
		doc := document(t, s, linkedHome, "home-"+uuid.NewString()[:8])
		if w := signInHome(r, linkedHome, linked, doc.ID, signer); w.Code != http.StatusForbidden {
			t.Errorf("linked account, %s: a PIN2 prompt went to another phone: %d %s", name, w.Code, w.Body.String())
		}
	}
	doc := document(t, s, linkedHome, "home-self")
	if w := signInHome(r, linkedHome, linked, doc.ID, ""); w.Code != http.StatusOK {
		t.Errorf("a linked person could not sign in their own home: %d %s", w.Code, w.Body.String())
	}
	doc = document(t, s, linkedHome, "home-self-named")
	if w := signInHome(r, linkedHome, linked, doc.ID, self); w.Code != http.StatusOK {
		t.Errorf("a linked person naming their own e-ID was refused: %d %s", w.Code, w.Body.String())
	}

	password := unlinked(t, pool)
	passwordHome := home(t, pool, password)
	doc = document(t, s, passwordHome, "home-unlinked")
	if w := signInHome(r, passwordHome, password, doc.ID, unknown); w.Code != http.StatusForbidden {
		t.Errorf("unlinked account without the opt-in named a signer: %d %s", w.Code, w.Body.String())
	}

	t.Setenv("SIGNING_PERSONAL_NAMED_SIGNER", "true")
	doc = document(t, s, passwordHome, "home-unlinked-optin")
	if w := signInHome(r, passwordHome, password, doc.ID, unknown); w.Code != http.StatusOK {
		t.Errorf("opted in, an unlinked account could not name its number: %d %s", w.Code, w.Body.String())
	}
	doc = document(t, s, passwordHome, "home-unlinked-other")
	if w := signInHome(r, passwordHome, password, doc.ID, stranger); w.Code != http.StatusForbidden {
		t.Errorf("opted in, an unlinked account named another account's e-ID: %d %s", w.Code, w.Body.String())
	}
}
