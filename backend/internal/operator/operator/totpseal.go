/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package operator

import (
	"context"
	"log/slog"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/security"
	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/totp"
	"github.com/jackc/pgx/v5/pgxpool"
)

// The TOTP secret at rest is sealed by internal/kernel/totp; rows written
// before sealing are read as they are and sealed on their next read
// (lookupAccountWhere), so no migration has to know the key.
const sealedTOTPPrefix = totp.SealedPrefix

// SealTOTPSecret is what goes into operator_accounts.totp_secret.
func SealTOTPSecret(secret string) (string, error) { return totp.Seal(secret) }

// OpenTOTPSecret reverses SealTOTPSecret. legacy is true for a row still
// holding the plaintext, which the caller may re-seal.
func OpenTOTPSecret(stored string) (secret string, legacy bool, err error) {
	return totp.Open(stored)
}

// resealLegacyTOTP seals a row still holding its secret in the clear. Best
// effort: the sign-in that read it does not fail because the upgrade did, and
// the compare-and-set on the old value means a concurrent enrolment is never
// overwritten.
func resealLegacyTOTP(ctx context.Context, db *pgxpool.Pool, operatorID, plaintext string) {
	if !security.EncryptionConfigured() {
		return
	}
	sealed, err := SealTOTPSecret(plaintext)
	if err != nil {
		slog.Warn("control plane: could not seal a legacy TOTP secret", "operator_id", operatorID, "error", err)
		return
	}
	if _, err := db.Exec(ctx,
		`UPDATE operator.operator_accounts SET totp_secret = $2
		  WHERE id = $1::uuid AND totp_secret = $3`, operatorID, sealed, plaintext); err != nil {
		slog.Warn("control plane: could not seal a legacy TOTP secret", "operator_id", operatorID, "error", err)
	}
}
