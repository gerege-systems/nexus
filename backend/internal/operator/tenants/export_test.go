/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package tenants

import "testing"

// The columns the platform's own schema has today, decided one by one. The
// database test beside this one catches the columns nobody has decided yet;
// this one pins the decisions already made, so loosening a word in the rule
// cannot quietly start exporting a credential that used to be withheld.
func TestCredentialColumnsAreWithheld(t *testing.T) {
	withheld := [][2]string{
		{"sessions", "token_hash"},
		{"push_tokens", "token_hash"},
		{"push_tokens", "token_ciphertext"},
		{"oauth2_authorization_codes", "code_hash"},
		{"oauth2_authorization_codes", "nonce"},
		{"oauth2_tokens", "auth_code_hash"},
		{"oauth2_clients", "client_secret_hash"},
		{"oauth2_clients", "secret_rotated_at"}, // about the secret, not the organisation's data
		{"email_verifications", "token_hash"},
		{"esign_sign_sessions", "verification_code"},
		// The audit trail's exemption is the audit trail's alone.
		{"some_module", "hash"},
		{"some_module", "pin_hash"},
		{"some_module", "password_hash"},
		{"some_module", "totp_secret"},
		{"some_module", "secret_ciphertext"},
		{"some_module", "private_key_pem"},
		{"some_module", "api_key"},
		{"some_module", "Token_Hash"},
	}
	for _, c := range withheld {
		if !withheldColumn(c[0], c[1]) {
			t.Errorf("%s.%s is exported; it is a credential", c[0], c[1])
		}
	}

	kept := [][2]string{
		{"audit_events", "hash"},
		{"audit_events", "prev_hash"},
		{"esign_sign_sessions", "document_hash"},
		{"app_installations", "pinned_version"}, // a word containing "pin" is not a PIN
		{"report_schedules", "report_key"},
		{"ai_prompts", "prompt_key"},
		{"oauth2_authorization_codes", "code_challenge"}, // public by design (RFC 7636)
		{"tenant_profiles", "country_code"},
		{"esign_documents", "signature_image"},
		{"some_module", "public_key_pem"},
		{"some_module", "tenant_id"},
		{"some_module", "invoice_number"},
	}
	for _, c := range kept {
		if withheldColumn(c[0], c[1]) {
			t.Errorf("%s.%s is withheld; it is the organisation's data", c[0], c[1])
		}
	}
}
