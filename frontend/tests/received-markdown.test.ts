import { describe, expect, it } from "vitest";
import { renderMarkdown } from "../src/features/received/markdown";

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
