/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package appinstall

import (
	"testing"

	"github.com/gerege-systems/nexus/backend/pkg/nexus"
)

// An app whose only entries are kinds of request leaves no empty heading in the
// menu once they are taken out of it; a group that still has a screen stays.
func TestAMenuKeepsNoGroupItsRequestsLeftEmpty(t *testing.T) {
	menus := []nexus.MenuDefinition{
		{ID: "hr:menu", Label: "HR"},
		{ID: "hr_screen", ParentID: "hr:menu", Path: "/hr"},
		{ID: "leave:menu", Label: "Leave"},
	}
	got := withoutEmptyGroups(menus)
	if len(got) != 2 || got[0].ID != "hr:menu" || got[1].ID != "hr_screen" {
		t.Fatalf("got %+v, want the HR group and its screen only", got)
	}
}
