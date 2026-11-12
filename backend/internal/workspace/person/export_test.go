/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

package person

import (
	"context"
	"net/http"
)

// UseTelegramAPI points the bot's answers at a test server; it answers the undo.
func UseTelegramAPI(address string) func() {
	before := telegramAPI
	telegramAPI = address
	return func() { telegramAPI = before }
}

// RunDueSchedules is one tick of StartSchedules.
func (s *Store) RunDueSchedules(ctx context.Context) { s.runDueSchedules(ctx) }

// UseMCPHTTP lets a test reach its own TLS server, which the guarded client
// rightly refuses; it answers the undo.
func UseMCPHTTP(c *http.Client) func() {
	before := mcpHTTP
	mcpHTTP = c
	return func() { mcpHTTP = before }
}

// UseCatalogURL points a catalogue connector at a test server; it answers the undo.
func UseCatalogURL(key, address string) func() {
	for i := range connectorCatalog {
		if connectorCatalog[i].Key == key {
			before := connectorCatalog[i].URL
			connectorCatalog[i].URL = address
			return func() { connectorCatalog[i].URL = before }
		}
	}
	return func() {}
}
