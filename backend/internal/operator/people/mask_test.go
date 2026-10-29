/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package people

import "testing"

func TestANationalIDIsMaskedForTheConsole(t *testing.T) {
	for in, want := range map[string]string{
		"УБ12345678":       "УБ******78",
		"123456789012":     "12********12",
		"PNOMN-УБ12345678": "УБ******78",
		" УБ12345678 ":     "УБ******78",
		"AB12":             "****",
		"":                 "",
	} {
		if got := MaskNationalID(in); got != want {
			t.Errorf("MaskNationalID(%q) = %q, want %q", in, got, want)
		}
	}
}
