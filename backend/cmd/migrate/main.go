/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * Database migration runner binary for PostgreSQL migrations using Goose.
 */

// Command migrate is pkg/migrate with the core's modules only. A distribution
// builds its own, the same call with its modules in Options.Modules.
package main

import "github.com/gerege-systems/nexus-gerege-private/backend/pkg/migrate"

func main() { migrate.Main(migrate.Options{}) }
