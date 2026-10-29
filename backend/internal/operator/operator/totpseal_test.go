/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package operator

import (
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/kernel/security"
)

func withEncryptionKey(t *testing.T, key string) {
	t.Helper()
	t.Setenv(security.EncryptionKeyEnv, key)
	security.ResetEncryptionKeyForTest()
	t.Cleanup(security.ResetEncryptionKeyForTest)
}
