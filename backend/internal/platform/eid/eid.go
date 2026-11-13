/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Package eid is what the platform knows about a citizen e-ID has vouched for,
// independent of which rail asked: the identity a completed session returns
// and the ETSI identifiers e-ID keys citizens and organisations by. Sign-in
// (workspace/identity/eid), accounts (workspace/accounts) and signing
// (workspace/identity/eidmongolia, workspace/signing) all name these, so they
// live below all of them.
package eid

import (
	"strings"
	"time"

	"github.com/gerege-systems/nexus/backend/internal/platform/secrethash"
)

// AuthMethod represents official E-ID Mongolia authentication channels
type AuthMethod string

const (
	AuthMethodPKISignature AuthMethod = "PKI_DIGITAL_SIGNATURE" // Тоон гарын үсэг
	AuthMethodMobileOTP    AuthMethod = "MOBILE_OTP"            // Нэг удаагийн нууц код
	AuthMethodBankSSO      AuthMethod = "BANK_SSO"              // Банкны системээр
	AuthMethodBiometric    AuthMethod = "BIOMETRIC_FACE"        // Царай танилт
)

// EIDIdentity matches official DAN / E-ID Mongolia user profile schema
type EIDIdentity struct {
	CivilID    string `json:"civil_id"`    // Иргэний бүртгэлийн дугаар
	RegNumber  string `json:"reg_number"`  // Регистрийн дугаар (e.g. AA90010111)
	FirstName  string `json:"first_name"`  // Өөрийн нэр
	LastName   string `json:"last_name"`   // Эцэг/Эхийн нэр
	FamilyName string `json:"family_name"` // Ургийн овог
	// The Latin transliterations, as the passport spells them. e-ID began
	// returning these with the person block; there is no Latin clan name,
	// because the certificate does not carry one.
	FirstNameEn string `json:"first_name_en,omitempty"`
	LastNameEn  string `json:"last_name_en,omitempty"`
	// BirthDate is a date and nothing more: YYYY-MM-DD. Neither this nor
	// Gender is in the certificate, which is why the person block carries them.
	BirthDate string `json:"birth_date,omitempty"`
	Gender    string `json:"gender"` // Хүйс: M | F | X
	// Nationality is the citizenship, ISO 3166-1 alpha-3 ("MNG") — the profile's «Иргэншил»
	// (registry.countries gives its name, migration 00206).
	Nationality     string     `json:"nationality,omitempty"`
	Email           string     `json:"email"`           // И-мэйл хаяг
	Phone           string     `json:"phone"`           // Утасны дугаар
	AuthMethod      AuthMethod `json:"auth_method"`     // Танилт хийсэн арга
	SignatureHash   string     `json:"signature_hash"`  // Тоон гарын үсгийн хеш
	VerifiedStatus  bool       `json:"verified_status"` // Төрийн сангийн баталгаажуулалт
	AuthenticatedAt time.Time  `json:"authenticated_at"`
	// CertificateSerial and CertificateIssuer identify the certificate the citizen
	// approved with. e-ID returns them only on a completed session, and they are
	// the durable reference an e-signature record should keep: a session id says
	// an approval happened, a certificate says whose key gave it.
	CertificateSerial string `json:"certificate_serial,omitempty"`
	CertificateIssuer string `json:"certificate_issuer,omitempty"`
	// GeID is the citizen's number in the Gerege register (core.gerege.mn's
	// `users.id`), which e-ID returns as `person.geID` on a completed session.
	//
	// It is what lets this platform line a person up with the rest of the
	// ecosystem — wallet, POS, kiosk — by something stable rather than by a
	// Cyrillic registration number. e-ID's own documentation is explicit that an
	// RP must not require it: a citizen whose record predates the Core backfill
	// has none, and the field is then absent rather than zero.
	GeID int64 `json:"ge_id,omitempty"`
	// UserChallenge is the approving device's challenge (eidrp.Identity), which
	// a same-device return's verifier is checked against. Only for that
	// check, so it is not part of the answer a client reads.
	UserChallenge string `json:"-"`
}

// latinLookalikes are the Latin capitals a register number is often typed
// with, or reported by a phone with, in place of the Cyrillic letter they look
// like.
var latinLookalikes = strings.NewReplacer(
	"A", "А", "B", "В", "C", "С", "E", "Е", "H", "Н", "K", "К", "M", "М",
	"O", "О", "P", "Р", "T", "Т", "X", "Х", "Y", "У",
)

// FoldRegNumber is a register number as compared: trimmed, upper case, Latin
// lookalikes read as the Cyrillic letters they stand for.
func FoldRegNumber(s string) string {
	return latinLookalikes.Replace(strings.ToUpper(strings.TrimSpace(s)))
}

// PersonEtsi builds the ETSI EN 319 412-1 identifier e-ID keys citizens by.
func PersonEtsi(id string) string {
	s := strings.TrimSpace(id)
	if s == "" {
		return ""
	}
	if strings.HasPrefix(strings.ToUpper(s), "PNO") {
		return strings.ToUpper(s)
	}
	return "PNOMN-" + s
}

// OrgEtsi builds the organisation identifier, NTRMN-<registrationNumber>.
func OrgEtsi(register string) string {
	s := strings.TrimSpace(register)
	if s == "" {
		return ""
	}
	if strings.HasPrefix(strings.ToUpper(s), "NTR") {
		return strings.ToUpper(s)
	}
	return "NTRMN-" + s
}

// AuditRef names a national identifier (civil ID or register number) in the
// audit trail without holding it: a domain-separated SHA-256 of its
// PersonEtsi form, sixteen hex characters.
//
// The audit table is append-only and hash-chained, so what goes into it cannot
// be scrubbed later, and audit.Record logs the same details to stdout. The row
// already carries the user_id; this is only for "was it the same identifier
// both times", which a digest answers as well as the number does.
//
// Unkeyed on purpose, and that has a cost worth saying: the identifier space
// is small (a register number is two letters, a birth date and two digits), so
// anybody holding the audit table can recover a number by trying them all. It
// keeps the value off screens, log shippers and exports — a keyed HMAC would
// also resist that search, and would need a per-deployment secret that the
// sign-in and signing paths do not share today.
func AuditRef(id string) string {
	etsi := PersonEtsi(id)
	if etsi == "" {
		return ""
	}
	return secrethash.Hex("audit-national-id:" + etsi)[:16]
}
