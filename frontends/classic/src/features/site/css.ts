/** A CSS declaration string ("a: b; c: d") as a React style object — for the designs' whole-style bindings. */
export function css(text: string): Record<string, string> {
  const style: Record<string, string> = {};
  for (const decl of text.split(";")) {
    const i = decl.indexOf(":");
    if (i < 0) continue;
    const key = decl
      .slice(0, i)
      .trim()
      .replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    style[key] = decl.slice(i + 1).trim();
  }
  return style;
}
