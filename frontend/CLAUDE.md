@AGENTS.md

## UI rules

- New screens import `@gerege-systems/ui` directly (Button, Badge, Alert, Dialog, Table, Input, Select, EmptyState, Skeleton…). No local primitive wrappers — the old `components/ui`, `src/features/console/ui` and `components/module/kit` adapters are gone; don't recreate them. The only local chrome is `src/shell/page-header.tsx` (the library has no page header).
- Dialogs: library `Dialog` + `DialogContent {...keepTypedInput()}` (`src/shared/dialog.ts`) + `DialogTitle`, so every dialog has a name and a backdrop click never discards typed input.
- Tokens only: library `theme.css` tokens and their Tailwind utilities. No raw Tailwind palette (`slate-500`, `text-white`) and no hex in components.
