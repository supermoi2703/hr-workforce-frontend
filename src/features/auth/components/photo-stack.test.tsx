import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import vi from "../../../../messages/vi.json";
import { SLIDES } from "../photo-stack";
import { PhotoStack } from "./photo-stack";

function render(): string {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={vi}>
      <PhotoStack />
    </NextIntlClientProvider>,
  );
}

it("có đủ thẻ ảnh với nhãn tiếng Việt", () => {
  const html = render();
  for (const label of ["Chấm công", "Nghỉ phép", "Phê duyệt", "Dự án"]) expect(html).toContain(label);
  expect(html.match(/slide-\d\.webp/g)?.length ?? 0).toBeGreaterThanOrEqual(SLIDES.length);
});

it("mỗi ảnh có một nút chấm chỉ báo với nhãn đọc được, chấm đầu đang chọn", () => {
  const html = render();
  for (let n = 1; n <= SLIDES.length; n++) expect(html).toContain(`Xem ảnh ${n}`);
  expect(html.match(/aria-current="true"/g)).toHaveLength(1);
});

it("phần ảnh trang trí ẩn với trình đọc màn hình", () => {
  expect(render()).toContain('aria-hidden="true"');
});
