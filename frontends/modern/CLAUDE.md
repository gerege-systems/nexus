@AGENTS.md

## UI rules (docs/FRONTEND_MODERN.md)

- Primitives are **shadcn/ui** (new-york-v4, Radix), copied into `src/components/ui/` — import `@/components/ui/<file>` (`button`, `dialog`, `input`, `select`, `table`, `empty-state`, `spinner`, `pagination`…) and `cn` from `@/lib/utils`. `@gerege-systems/ui` is not used here; do not add it back. Map and API differences: docs/FRONTEND_MODERN.md → «Компонент».
- `src/components/ui` is the one place for primitives. A missing component or variant is added there (from the shadcn new-york registry, in this theme's utilities), not as a wrapper in a feature. The only local chrome outside it is `src/shell/page-header.tsx`.
- Forms: every form field = `Field` + `FieldLabel` + control + `FieldDescription`/`FieldError` from `@/components/ui/field` — label on top and left-aligned, the control full width at the default height, `FieldLabel htmlFor` = the control's `id`, an error in `FieldError` (the control `aria-invalid`), groups in `FieldSet` + `FieldLegend`. Inside a Field the controls take no `label`/`error` props of their own.
- Controls carry no custom borders, rings or colours: shadcn's `border-input` and the `focus-visible:ring-ring/50` ring, errors red via `aria-invalid`; empty fields are not highlighted.
- Choices: every choice in a form is `Combobox` (input-as-trigger: the field is the search, the list drops below). `Select` only for a tiny fixed switch (≤4 options) in a toolbar or a table row. A list that also keeps free text is `Autocomplete`.
- Dialogs: `Dialog` + `DialogContent {...keepTypedInput()}` (`src/shared/dialog.ts`) + `DialogTitle`, from `@/components/ui/dialog`, so every dialog has a name and a backdrop click never discards typed input.
- Tokens only: the sizes, colours and corners in `src/app/tokens.css`, the theme's variables in `src/components/ui/theme.css` and their Tailwind utilities (`bg-primary` = the brand indigo, `text-muted-foreground`, `border-input`, `bg-muted`…). The `bg-accent`/`text-accent` utilities are still the brand (= `--primary`), so shadcn's hover wash `hover:bg-accent` is written `hover:bg-(--accent)`; prefer `bg-primary` in new code. No raw Tailwind palette (`slate-500`, `text-white`) and no hex in components.
- Screens: three panels, no drill-down, popups only when unavoidable — the screen rules in docs/FRONTEND_MODERN.md → «Дэлгэцийн дүрэм».
