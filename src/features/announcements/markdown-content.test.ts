import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MarkdownContent } from "./components/markdown-content";

const render = (markdown: string) => renderToStaticMarkup(createElement(MarkdownContent, null, markdown));

describe("MarkdownContent", () => {
  it("hiển thị bảng GFM thành bảng, không còn dấu |", () => {
    const html = render("| Loại nghỉ | Có lương |\n|---|---|\n| **Phép năm** | Có |");

    expect(html).toContain("<table");
    expect(html).toContain("<th");
    expect(html).toContain("<strong>Phép năm</strong>");
    expect(html).not.toContain("|");
  });

  it("vẫn chặn ảnh và liên kết javascript:", () => {
    const html = render("![x](https://example.com/a.png) [bấm](javascript:alert(1))");

    expect(html).not.toContain("<img");
    expect(html).not.toContain("javascript:");
  });
});
