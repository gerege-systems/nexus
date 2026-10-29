/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package profile

import "testing"

func TestOnlyWebAddressesAreStoredAsLinks(t *testing.T) {
	for raw, want := range map[string]bool{
		"https://gerege.mn/logo.png":            true,
		"http://example.mn":                     true,
		"javascript:alert(1)":                   false,
		"data:image/svg+xml;base64,PHN2Zz4=":    false,
		"//evil.example/logo.png":               false,
		"https://user:pass@example.mn/logo.png": false,
		"ftp://example.mn/logo.png":             false,
		"example.mn":                            false,
		"":                                      false,
	} {
		if got := nexusWebURL(raw); got != want {
			t.Errorf("nexusWebURL(%q) = %v, want %v", raw, got, want)
		}
	}
}
