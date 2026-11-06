/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Command knowledge-pack rebuilds the assistant's knowledge of the platform from the
// checkout (internal/workspace/ai/knowledge/pack.json). Run from backend/ after the docs,
// the routes or the console's settings change:
//
//	go run ./cmd/knowledge-pack
package main

import (
	"encoding/json"
	"fmt"
	"os"

	"github.com/gerege-systems/nexus/backend/internal/workspace/ai/knowledge"
)

func main() {
	chunks, err := knowledge.Build("..")
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	raw, err := json.MarshalIndent(chunks, "", " ")
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	if err := os.WriteFile("internal/workspace/ai/knowledge/pack.json", append(raw, '\n'), 0o600); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	fmt.Printf("%d passages\n", len(chunks))
}
