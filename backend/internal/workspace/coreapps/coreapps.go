/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The platform's own tenant app ids.
 *
 * There were installable core apps here once — the device fleet and the
 * connectors' tile. The fleet is gone, and the connectors are an item in
 * Settings (internal/workspace/menu). A tenant's old installation rows stay
 * and show nothing: the store hides an installation whose app this binary
 * does not carry (appinstall.presentableInstallation).
 */

package coreapps

// Prefix is what every core tenant app's id starts with.
const Prefix = "nexus."

// PlatformID is the one Platform built-in. internal/workspace/menu draws it
// for every caller with no installation behind it: the person's own screens in
// a home, the organisation's dashboard and profile in an organisation. One app,
// whose menu the workspace kind decides. The shell files chrome apps' screens
// under it (frontend/components/Layout.tsx). Access and the connectors live in
// Settings.
const PlatformID = Prefix + "platform"
