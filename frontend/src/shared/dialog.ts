/**
 * The one rule this product adds to the design system's Dialog: a click on the
 * backdrop dismisses a dialog only while nothing has been typed into it.
 *
 * Escape always closes — it is the gesture every dialog on the web answers to.
 * A stray click is different: it must not throw away a half-filled form. A
 * dialog that cannot be dismissed at all (a signing conversation with a
 * citizen's device) passes `dismissible: false`, and then neither Escape nor
 * the backdrop closes it.
 *
 *   <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
 *     <DialogContent {...keepTypedInput()}>
 *       <DialogHeader><DialogTitle>…</DialogTitle></DialogHeader>
 *
 * Not a hook: it may be spread inside a loop or a conditional branch. The ref
 * is a callback that remembers the panel for the handlers made alongside it.
 */

type OutsideEvent = { preventDefault: () => void };

export function holdsTypedInput(panel: ParentNode | null): boolean {
  if (!panel) return false;
  return Array.from(panel.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select")).some(
    (field) => field.type !== "checkbox" && field.type !== "radio" && field.type !== "hidden" && field.value.trim() !== "",
  );
}

export function keepTypedInput({ dismissible = true }: { dismissible?: boolean } = {}) {
  let panel: HTMLDivElement | null = null;
  const hold = (event: OutsideEvent) => {
    if (!dismissible || holdsTypedInput(panel)) event.preventDefault();
  };
  return {
    ref: (node: HTMLDivElement | null) => {
      panel = node;
    },
    onPointerDownOutside: hold,
    onInteractOutside: hold,
    ...(dismissible ? {} : { onEscapeKeyDown: (event: OutsideEvent) => event.preventDefault() }),
  };
}
