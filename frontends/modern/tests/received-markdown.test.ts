import { describe, expect, it } from "vitest";
import { renderMarkdown, withoutTitle } from "../src/features/received/markdown";

describe("renderMarkdown", () => {
  it("draws markdown", () => {
    expect(renderMarkdown("# Аялал\n\n**1-р өдөр**")).toContain("<strong>1-р өдөр</strong>");
  });
  it("shows raw HTML as text", () => {
    const html = renderMarkdown('<img src=x onerror="alert(1)"><script>alert(1)</script>');
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<script");
  });
  it("keeps only http(s) and mailto links", () => {
    expect(renderMarkdown("[x](javascript:alert(1))")).not.toContain("href");
    expect(renderMarkdown("[x](https://gerege.mn)")).toContain('href="https://gerege.mn"');
    expect(renderMarkdown("![p](https://t.example/p.png)")).not.toContain("<img");
  });
});

describe("withoutTitle", () => {
  it("drops a first heading that is the title, or a part of it", () => {
    expect(withoutTitle("# Улаанбаатарын сонин сайхан\n\n**2026**", "Улаанбаатарын сонин сайхан — 2026.11.02")).toBe("\n**2026**");
    expect(withoutTitle("## Аялал\nТекст", "Аялал")).toBe("Текст");
  });
  it("keeps any other opening", () => {
    expect(withoutTitle("# Өдөр 1\nТекст", "Аяллын төлөвлөгөө")).toBe("# Өдөр 1\nТекст");
    expect(withoutTitle("Текст", "Аялал")).toBe("Текст");
  });
});
