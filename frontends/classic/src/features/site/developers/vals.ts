"use client";

import { useState } from "react";
import { useT } from "../t";

type Tok = { t: string; c: string; i: string };
const [kw, fn, id, p, cm, sp] = ["#b23a26", "#1869eb", "#5b3fc4", "#5f6989", "#0b7a6b", "#0f1a4a"];

/** Lines of [colour, text] pairs as the panel's numbered, highlighted lines. */
function code(lines: [string, string?][][], highlight: number) {
  return lines.map((toks, j) => ({
    n: j + 1,
    toks: (toks.length ? toks : [[sp]]).map(([c, t = " "]): Tok => ({ t, c, i: c === cm ? "italic" : "normal" })),
    hl: j + 1 === highlight ? "#f0f7f3" : "transparent",
  }));
}

// The Developers artboard's state and derived values (its design logic class).
export function useVals() {
  const t = useT();
  const [s, setS] = useState<{ tab: "main" | "module" }>({ tab: "main" });
  const set = (p: Partial<typeof s>) => setS((o) => ({ ...o, ...p }));
  const LINES = {
    // A distribution's whole main.go (backend/internal/server/run.go).
    main: code(
      [
        [[kw, "package"], [sp], [id, "main"]],
        [],
        [[kw, "func"], [sp], [id, "main"], [p, "() {"]],
        [
          [sp, "    "],
          [kw, "if err"],
          [p, " := "],
          [fn, "host.Run"],
          [p, "("],
          [fn, "host.Options"],
          [p, "{"],
        ],
        [
          [sp, "        "],
          [id, "Modules"],
          [p, ": "],
          [kw, "func"],
          [p, "(p "],
          [fn, "nexus.Platform"],
          [p, ") {"],
        ],
        [[sp, "            "], [fn, "mymodule.New"], [p, "(p)"], [sp], [cm, t("// өөрөө nexus.Register дуудна")]],
        [
          [sp, "        "],
          [p, "},"],
        ],
        [
          [sp, "    "],
          [p, "}); "],
          [kw, "err"],
          [p, " != "],
          [kw, "nil"],
          [p, " {"],
        ],
        [
          [sp, "        "],
          [fn, "os.Exit"],
          [p, "(1)"],
        ],
        [
          [sp, "    "],
          [p, "}"],
        ],
        [[p, "}"]],
      ],
      6,
    ),
    module: [
      {
        n: 1,
        toks: [
          { t: "type", c: "#b23a26", i: "normal" },
          { t: " ", c: "#0f1a4a", i: "normal" },
          { t: "Module", c: "#1869eb", i: "normal" },
          { t: " ", c: "#0f1a4a", i: "normal" },
          { t: "interface", c: "#b23a26", i: "normal" },
          { t: " ", c: "#0f1a4a", i: "normal" },
          { t: "{", c: "#5f6989", i: "normal" },
        ],
        hl: "transparent",
      },
      {
        n: 2,
        toks: [
          { t: "    ", c: "#0f1a4a", i: "normal" },
          { t: "ID", c: "#1869eb", i: "normal" },
          { t: "(", c: "#5f6989", i: "normal" },
          { t: ")", c: "#5f6989", i: "normal" },
          { t: " ", c: "#0f1a4a", i: "normal" },
          { t: "string", c: "#b23a26", i: "normal" },
        ],
        hl: "transparent",
      },
      {
        n: 3,
        toks: [
          { t: "    ", c: "#0f1a4a", i: "normal" },
          { t: "Name", c: "#1869eb", i: "normal" },
          { t: "(", c: "#5f6989", i: "normal" },
          { t: ")", c: "#5f6989", i: "normal" },
          { t: " ", c: "#0f1a4a", i: "normal" },
          { t: "string", c: "#b23a26", i: "normal" },
        ],
        hl: "transparent",
      },
      {
        n: 4,
        toks: [
          { t: "    ", c: "#0f1a4a", i: "normal" },
          { t: "Version", c: "#1869eb", i: "normal" },
          { t: "(", c: "#5f6989", i: "normal" },
          { t: ")", c: "#5f6989", i: "normal" },
          { t: " ", c: "#0f1a4a", i: "normal" },
          { t: "string", c: "#b23a26", i: "normal" },
        ],
        hl: "transparent",
      },
      {
        n: 5,
        toks: [
          { t: "    ", c: "#0f1a4a", i: "normal" },
          { t: "Dependencies", c: "#1869eb", i: "normal" },
          { t: "(", c: "#5f6989", i: "normal" },
          { t: ")", c: "#5f6989", i: "normal" },
          { t: " ", c: "#0f1a4a", i: "normal" },
          { t: "[", c: "#5f6989", i: "normal" },
          { t: "]", c: "#5f6989", i: "normal" },
          { t: "Dependency", c: "#1869eb", i: "normal" },
        ],
        hl: "transparent",
      },
      {
        n: 6,
        toks: [
          { t: "    ", c: "#0f1a4a", i: "normal" },
          { t: "Permissions", c: "#1869eb", i: "normal" },
          { t: "(", c: "#5f6989", i: "normal" },
          { t: ")", c: "#5f6989", i: "normal" },
          { t: " ", c: "#0f1a4a", i: "normal" },
          { t: "[", c: "#5f6989", i: "normal" },
          { t: "]", c: "#5f6989", i: "normal" },
          { t: "PermissionDefinition", c: "#1869eb", i: "normal" },
        ],
        hl: "transparent",
      },
      {
        n: 7,
        toks: [
          { t: "    ", c: "#0f1a4a", i: "normal" },
          { t: "Menus", c: "#1869eb", i: "normal" },
          { t: "(", c: "#5f6989", i: "normal" },
          { t: ")", c: "#5f6989", i: "normal" },
          { t: " ", c: "#0f1a4a", i: "normal" },
          { t: "[", c: "#5f6989", i: "normal" },
          { t: "]", c: "#5f6989", i: "normal" },
          { t: "MenuDefinition", c: "#1869eb", i: "normal" },
        ],
        hl: "transparent",
      },
      {
        n: 8,
        toks: [
          { t: "    ", c: "#0f1a4a", i: "normal" },
          { t: "RegisterRoutes", c: "#1869eb", i: "normal" },
          { t: "(", c: "#5f6989", i: "normal" },
          { t: "r", c: "#5b3fc4", i: "normal" },
          { t: " ", c: "#0f1a4a", i: "normal" },
          { t: "chi.Router", c: "#1869eb", i: "normal" },
          { t: ",", c: "#0f1a4a", i: "normal" },
          { t: " ", c: "#0f1a4a", i: "normal" },
          { t: "workspaceAuth", c: "#5b3fc4", i: "normal" },
          { t: " ", c: "#0f1a4a", i: "normal" },
          { t: "…", c: "#0f1a4a", i: "normal" },
          { t: ")", c: "#5f6989", i: "normal" },
        ],
        hl: "transparent",
      },
      { n: 9, toks: [{ t: "}", c: "#5f6989", i: "normal" }], hl: "transparent" },
    ],
  };
  return {
    tabs: (
      [
        ["main", "main.go"],
        ["module", "pkg/nexus · Module"],
      ] as const
    ).map(([k, label]) => ({
      label,
      onStr: s.tab === k ? ("true" as const) : ("false" as const),
      bg: s.tab === k ? "#ffffff" : "transparent",
      border: s.tab === k ? "#dfe6f5" : "transparent",
      color: s.tab === k ? "#1869eb" : "#4a5272",
      pick: () => set({ tab: k }),
    })),
    lines: LINES[s.tab],
  };
}

export type Vals = ReturnType<typeof useVals>;
