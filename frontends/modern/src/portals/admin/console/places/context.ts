"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// What the console's frame (./place-frame) reads once and its places share: «Анхаарах»'s list — the bar counts it,
// the left panel lists it, /cp opens one of it — and the menu the core served.

import { createContext, useContext } from "react";
import type { ConsoleTile } from "../api";
import type { Attention } from "./attention-data";

const none: Attention = { loaded: false, health: null, open: [], normal: [], reload: async () => {} };

export const AttentionContext = createContext<Attention>(none);
export const useAttentionList = () => useContext(AttentionContext);

export const MenuContext = createContext<ConsoleTile[]>([]);
export const useMenu = () => useContext(MenuContext);
