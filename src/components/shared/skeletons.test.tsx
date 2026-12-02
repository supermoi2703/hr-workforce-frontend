import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import vi from "../../../messages/vi.json";
import { DetailSkeleton, ListSkeleton, TableSkeleton } from "./skeletons";

function render(node: React.ReactNode): string {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={vi}>
      {node}
    </NextIntlClientProvider>,
  );
}

function count(html: string, text: string): number {
  return html.split(text).length - 1;
}

it("bảng khung xương có đúng số cột và số dòng, báo cho trình đọc màn hình một lần", () => {
  const html = render(<TableSkeleton columns={4} rows={3} />);

  // 1 dòng tiêu đề + 3 dòng dữ liệu, mỗi dòng 4 ô
  expect(count(html, 'data-slot="skeleton"')).toBe(4 + 3 * 4 + 3 /* avatar tròn ở cột đầu của mỗi dòng */);
  expect(count(html, 'role="status"')).toBe(1);
  expect(html).toContain('aria-busy="true"');
  expect(html).toContain(vi.States.loading);
});

it("mặc định 8 dòng và chiều rộng không ngẫu nhiên (máy chủ và trình duyệt vẽ giống nhau)", () => {
  const first = render(<TableSkeleton columns={3} />);
  expect(first).toBe(render(<TableSkeleton columns={3} />));
  expect(count(first, 'data-slot="skeleton"')).toBe(3 + 8 * 3 + 8);
});

it("trang chi tiết và danh sách cũng chỉ có một vùng trạng thái", () => {
  expect(count(render(<DetailSkeleton />), 'role="status"')).toBe(1);
  const list = render(<ListSkeleton rows={4} />);
  expect(count(list, 'role="status"')).toBe(1);
  expect(count(list, "rounded-xl border")).toBe(4);
});
