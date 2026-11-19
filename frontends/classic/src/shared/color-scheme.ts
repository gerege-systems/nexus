/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/** The scheme the document is drawn in now, as an app in a frame or a package's screen is told it. */
export const colorScheme = () => (document.documentElement.classList.contains("dark") ? "dark" : "light");
