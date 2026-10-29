/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package person_test

import (
	"strings"
	"testing"

	"github.com/gerege-systems/nexus-gerege-private/backend/internal/person"
)

func goodApplication() person.RPApplicationInput {
	return person.RPApplicationInput{
		OrgName: "  Жишээ ХХК ", OrgRegister: "1234567", ContactName: "Бат",
		ContactEmail: "bat@example.mn", Purpose: "AUTH,SIGN",
	}
}

func TestAnRPApplicationIsTrimmedAndChecked(t *testing.T) {
	in := goodApplication()
	if err := in.Validate(); err != nil {
		t.Fatalf("a good application was refused: %v", err)
	}
	if in.OrgName != "Жишээ ХХК" {
		t.Errorf("org_name was not trimmed: %q", in.OrgName)
	}

	for name, spoil := range map[string]func(*person.RPApplicationInput){
		"org_name":      func(in *person.RPApplicationInput) { in.OrgName = "   " },
		"org_register":  func(in *person.RPApplicationInput) { in.OrgRegister = "" },
		"contact_name":  func(in *person.RPApplicationInput) { in.ContactName = "" },
		"contact_email": func(in *person.RPApplicationInput) { in.ContactEmail = "not an address" },
		"purpose":       func(in *person.RPApplicationInput) { in.Purpose = "EVERYTHING" },
		"note":          func(in *person.RPApplicationInput) { in.Note = strings.Repeat("ж", 2001) },
	} {
		in := goodApplication()
		spoil(&in)
		err := in.Validate()
		if err == nil || !strings.Contains(err.Error(), name) {
			t.Errorf("%s: want a refusal naming it, got %v", name, err)
		}
	}
	in = goodApplication()
	in.ContactEmail = "Bat <bat@example.mn>"
	if in.Validate() == nil {
		t.Error("a display-name address was accepted as contact_email")
	}
}
