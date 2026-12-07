# Hướng dẫn dùng khung frontend

> Cách làm một màn hình mới trên khung có sẵn. Quy ước chung xem `01-quy-uoc-du-an-va-cau-truc-file.md`.
> Ví dụ chạy được cho mọi phần dưới đây: trang `/dev/ui` (chỉ có khi chạy dev), mã nguồn ở
> `src/app/(dashboard)/dev/ui/`.

## 1. Chạy dự án

```bash
cp .env.example .env.local   # sửa BACKEND_URL nếu backend không chạy ở localhost:8080
npm install
npm run dev                  # http://localhost:3000
```

`.env.local` tạo từ bản cũ của `.env.example` thì so lại với bản mới, thêm các biến còn thiếu. Ví dụ
`NEXT_PUBLIC_WS_URL=ws://localhost:8080/ws` (chuông thông báo và board dự án realtime; thiếu thì chuông chỉ tự cập nhật
30 giây một lần, board 15 giây). Kênh mới thì nghe bằng `useRealtimeSubscription(đích, handler)` của
`src/lib/realtime/realtime-provider.tsx`; ví dụ `src/features/projects/use-project-live-updates.ts`. Biến `NEXT_PUBLIC_*` chỉ được đọc lúc khởi động / build: sửa xong phải chạy lại `npm run dev`. Trên Vercel cũng
phải khai, xem `docs/05` mục 5.4 của repo backend.

Hai chế độ đăng nhập (`NEXT_PUBLIC_AUTH_MODE` trong `.env.local`, sửa xong chạy lại `npm run dev`):

- `backend` (mặc định): đăng nhập thật ở `/login`. Cần backend + Postgres + Redis đang chạy; tài khoản mẫu
  `admin@test.com` / `Admin12345` (xem `scripts/sql/` của backend).
- `mock`: không cần backend, luôn coi như đã đăng nhập; đổi vai trò bằng nút **Role** trên header để kiểm tra
  menu và phân quyền. Các lệnh gọi API báo lỗi kết nối nếu backend không chạy.

Trước khi mở PR: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## 2. Thêm một màn hình

Ví dụ màn hình "Nghỉ phép" (`/leave`):

1. **Menu**: mục đã có sẵn trong `src/components/shared/app-shell/navigation.ts`, nhóm của người phụ
   trách. Chưa có trang thật thì mục menu tự mở trang "Đang phát triển". Sửa tên, icon, quyền (`access`)
   trong nhóm của mình nếu cần. Nhóm ít dùng đặt `collapsible: true` để thu gọn được (mặc định đóng, tự mở
   khi đang ở trang thuộc nhóm, nhớ trạng thái đóng/mở). Nhóm dùng hằng ngày để luôn mở, tránh menu quá dài.
2. **Trang**: tạo `src/app/(dashboard)/leave/page.tsx`. Trang thật tự thay trang "Đang phát triển".
   Bọc nội dung bằng `<RequireAccess access={...}>` nếu trang giới hạn quyền, mở đầu bằng `<PageHeader>`.
3. **Logic theo domain** trong `src/features/leave/`:

```
features/leave/
├── types.ts        # kiểu dữ liệu khớp DTO backend
├── api.ts          # hàm gọi API, dùng `http` từ lib/api/http-client
├── hooks.ts        # useQuery / useMutation + query key
└── components/     # component chỉ dùng trong domain này
```

Feature không import từ feature khác. Cần dùng chung thì nâng lên `components/shared/` hoặc `lib/`
(báo người phụ trách phần dùng chung).

## 3. Gọi API

```ts
// features/leave/api.ts
import { http, toPageQuery } from "@/lib/api/http-client";
import type { PageParams, PageResponse } from "@/lib/api/types";

export const getLeaveRequests = (params: PageParams) =>
  http.get<PageResponse<LeaveRequest>>("/api/leave-requests", { query: toPageQuery(params) });

export const createLeaveRequest = (body: CreateLeaveRequest) =>
  http.post<LeaveRequest>("/api/leave-requests", body);
```

- `http` tự gắn token, tự refresh khi hết hạn, trả về `data` của `ApiResponse`, ném `ApiError` khi lỗi
  (`code` là ErrorCode của backend, `fieldErrors` là lỗi theo từng ô).
- Không gọi `fetch` trực tiếp trong feature.
- Upload file: truyền `FormData` làm body.
- Tải file (Excel, PDF...): `download(path, { query })` trong `lib/api/http-client`. Hàm này cũng tự gắn token, tự refresh,
  và ném `ApiError` khi backend trả lỗi. Trả về `{ blob, filename }`; lưu xuống máy bằng `saveFile(blob, filename)` trong
  `lib/download`. Ví dụ: nút "Xuất Excel" ở `/dashboard`.
- Hiển thị lỗi cho người dùng: `const errorMessage = useErrorMessage()` (từ `lib/api/use-error-message`) rồi
  `errorMessage(error)`; câu thông báo theo ngôn ngữ đang chọn (xem mục 8).

## 4. Bảng dữ liệu

Dùng `DataTable` (phân trang/sắp xếp phía server, đã xử lý đủ đang tải / lỗi / rỗng):

```tsx
const col = createDataTableColumns<LeaveRequest>();
const columns = col.columns([ /* khai báo ngoài component */ ]);

const tableState = useDataTableState();
const query = useQuery({
  queryKey: ["leave-requests", tableState.pageParams],
  queryFn: () => getLeaveRequests(tableState.pageParams),
  placeholderData: keepPreviousData,
});
return <DataTable columns={columns} query={query} {...tableState.bind} />;
```

Bảng dùng TanStack Table **v9** (API khác v8). Xem `node_modules/@tanstack/react-table/skills/`.

Bấm cả dòng để mở chi tiết: truyền `onRowClick={(row) => ...}`.
- Dòng có con trỏ tay và class `group/row`, nên có thể thêm một cột cuối là dấu ›, đậm lên khi rê chuột
  (`group-hover/row:text-foreground`).
- Bấm vào link, nút trong dòng hoặc đang bôi đen chữ thì không tính là bấm dòng.
- Trong dòng vẫn phải có một nút thật làm cùng việc (vd tên người) cho người dùng bàn phím.
- Trên trang có màu nhấn riêng, tên đó dùng màu chữ thường, chỉ gạch chân khi rê chuột. Ví dụ:
  `features/organization/components/member-table.tsx`.

Ẩn cột phụ trên màn hình hẹp: khai báo `meta: { className: "hidden md:table-cell" }` ở cột, class được gắn vào ô tiêu đề
và mọi ô của cột. Nội dung cần thiết của cột ẩn thì đưa vào ô chính với `md:hidden`, để điện thoại không phải cuộn ngang.
Ví dụ: `features/skills/components/pending-queue.tsx`.

## 5. Form

react-hook-form + zod + component `Field`. Lỗi validation từ backend gắn vào đúng ô bằng
`applyServerFieldErrors(error, form.setError)` (tên field của form phải trùng tên field trong DTO
backend). Mẫu: `src/app/(dashboard)/dev/ui/_components/form-demo.tsx`.

## 6. Người dùng hiện tại và phân quyền

```tsx
const { user, can, hasRole, hasPermission } = useCurrentUser();
```

- Chỉ lấy người dùng qua `useCurrentUser()`, không tự đọc token hay gọi `/api/auth/me`.
- Ẩn/hiện nút: `<RequireAccess access={{ roles: ["ADMIN", "HR"] }} fallback={null}>...</RequireAccess>`.
- Ẩn trên giao diện không thay cho kiểm tra quyền ở backend.
- Phiên đăng nhập do `lib/auth` lo hết: tự lấy lại phiên khi F5, tự làm mới token, hết phiên thì đưa về
  `/login` kèm lý do, đồng bộ đăng xuất giữa các tab. Màn hình nghiệp vụ không cần làm gì thêm.
  Cần đăng xuất bằng code (hiếm): `const { signOut } = useAuthActions()`.

## 7. Hiển thị

- Ngày giờ, tiền: `formatDate`, `formatDateTime`, `formatTime`, `formatCurrency` trong `lib/format`
  (luôn theo giờ Việt Nam; chuỗi `yyyy-MM-dd` của backend không bị lệch ngày).
- Tìm / lọc không dấu ở phía trình duyệt: `foldText` trong `lib/text` (bỏ dấu tiếng Việt, viết thường), để gõ
  "phat trien" vẫn ra "Phát triển". Dùng ở cây tổ chức, danh mục kỹ năng.
- Thông báo: `toast.success(...)` / `toast.error(...)` từ `sonner`.
- Thao tác khó hoàn tác: `<ConfirmDialog>`.
- Trạng thái: `LoadingState`, `ErrorState`, `EmptyState` trong `components/shared/states`.
- Không đặt màu/kích thước cứng trong màn hình nghiệp vụ; dùng biến theme (`globals.css`) và component chung.
- Bảng màu sáng: nền trang xám nhạt, nội dung trong khối trắng (`Card` hoặc `rounded-xl border bg-card`),
  một màu thương hiệu xanh dương (`primary`) chỉ dùng cho hành động chính, link và mục đang chọn.
- Trạng thái: `<Badge variant="success | warning | info | destructive">` cho đúng giờ/đã duyệt, đi muộn/chờ duyệt,
  WFH/nghỉ có phép, vắng/từ chối.
- Trên trang đã có màu nhấn riêng (băng màu, sơ đồ), vai trò / trạng thái dùng `<TintChip icon tone>`
  (`components/shared/tint-chip.tsx`: nền nhạt, icon màu nhấn) thay badge màu đặc. Vai trò: chữ màu thường
  (`RoleChip` trang Tổ chức). Trạng thái: chữ cùng màu với icon, đang chờ = cam, đã xong = xanh lá
  (`SkillStatusChip` trang Kỹ năng).
- Hai nút thao tác trong mỗi dòng (vd "Xác nhận" / "Chốt mức khác" trong hàng chờ): nút chính là nút đặc mặc định, chữ
  đậm; nút phụ `variant="outline"` có viền và chữ màu chủ đạo (`SECONDARY_ACTION` trong `features/skills`), để cả hai
  nhìn rõ là nút. Không cần icon.
- Mảng màu "đang chờ" (thanh, khối trên biểu đồ / dòng thời gian): token `pending` (vàng cam, `bg-pending`,
  `text-pending-foreground`). `warning` là sắc 700 dành cho chữ nhỏ, tô thành mảng lớn sẽ ra màu nâu. Ví dụ: dòng "Đang
  chờ duyệt vào dự án" ở trang `/allocations` (`features/projects/components/allocation-person-view.tsx`).
- Dòng thời gian (Gantt dự án, lịch tải; bộ vẽ chung `features/projects/timeline/`): **ngoại lệ có chủ ý** với quy tắc một
  màu nhấn (Quang chốt 25/11). Thanh việc tô theo giai đoạn của nhóm công việc bằng token biểu đồ (tím `--chart-5` phân
  tích & thiết kế, xanh dương `--chart-1` lập trình, xanh ngọc `--chart-2` kiểm thử & vận hành), trạng thái thể hiện bằng
  độ đậm (`BAR_CLASS` trong `timeline-colors.ts`). Xanh lá / cam / đỏ (`success` / `warning` / `destructive`) chỉ dành cho
  vùng tải, để không lẫn với màu thanh.
- Mỗi nhóm chức năng một màu cố định (`DomainTone` trong `components/shared/icon-tile.tsx`): `time` chấm công/bảng công,
  `leave` nghỉ phép/WFH, `approval` việc cần duyệt, `project` tổng quan/dự án/phân bổ/kỹ năng, `people` nhân viên/tổ chức,
  `money` lương, `neutral` quản trị. Dùng `<IconTile icon={...} tone="leave" />` và cùng tông đó cho badge/biểu đồ
  của module. Riêng icon trên sidebar để một màu xám (chỉ mục đang chọn có màu xanh), không tô theo nhóm.
- Có người trong danh sách thì dùng `<UserAvatar name={...} seed={mã nhân viên hoặc id} />`: hiện chữ cái đầu trên màu
  riêng của từng người (cùng người luôn cùng màu), có ảnh thì truyền thêm `imageUrl`.
- Font Be Vietnam Pro, 3 độ đậm 400/500/600. Bảng và thẻ `<time>` tự dùng chữ số đều chiều rộng.
- Biểu đồ: dùng `components/ui/chart` (shadcn, trên Recharts) với `ChartContainer` / `ChartTooltip` / `ChartLegend`.
  Màu lấy từ token `--chart-*`. Có nhiều chuỗi thì dùng theo thứ tự `--chart-1, 3, 2, 5, 4` (xanh, cam, teal, tím, hồng):
  thứ tự này đã kiểm phân biệt được với người mù màu ở cả hai theme. Màu đi theo nhóm, không theo thứ hạng; vượt ngưỡng
  thì dùng màu trạng thái kèm chữ. Ví dụ đầy đủ: `features/dashboard` (donut, biểu đồ vùng, heatmap).
- Hàng thẻ số nền màu đặc (`HeroRow` + `HeroStat`, `features/dashboard/components/hero-stat.tsx`) **chỉ ở trang tóm tắt**
  (tab Tổng quan của `/dashboard`). Tab chi tiết không lặp hàng này: số đã có ở biểu đồ / khung thì không làm thẻ; số chưa
  có chỗ khác dùng ô trắng `StatTile`.
  - Màu theo **vị trí** ô, lặp mỗi 4 ô: xanh dương, tím, xanh ngọc, cam (utility `hero-row` ở globals.css). Màu để phân
    biệt ô khi lướt, không mang nghĩa; chữ trắng đạt tương phản ≥ 4.5:1.
  - Cảnh báo (quá tải, chờ duyệt > 0) nói bằng nhãn trắng "Cần xử lý" trong ô (prop `alert`), không đổi màu ô.
  - Icon là ô nhỏ nền trắng trong mờ ở góc trên phải, ngang nhãn; không dùng icon lớn mờ làm nền.
  - Không dùng cho nội dung thường.
- Mỗi trang có **tối đa một khối màu đặc**: hàng thẻ số ở trang phân tích, hoặc băng tiêu đề `<HeroBanner tone=...>`
  (`components/shared/hero-banner.tsx`: đường dẫn, tiêu đề, số lớn, vài số phụ; icon chỉ ở ô nhỏ cạnh tiêu đề, không có
  icon lớn mờ ở góc) ở đầu khung chi tiết, như trang `/organization`. Phần còn lại giữ nền trắng.
  - Chỉ dùng băng khi khung có đủ nội dung để tóm tắt (đơn vị, dự án, một người). Trang chỉ có vài con số (tab "Của tôi"
    ở `/skills`, `/work-categories`) dùng một hàng tóm tắt gọn: số tổng, chip trạng thái `TintChip`, nút chính bên phải.
- Bảng gom nhóm (danh mục kỹ năng, nhóm công việc): dòng tiêu đề nhóm nền `bg-muted/60`, vạch trái `border-l-4
  border-l-primary` (một màu cho mọi nhóm, không tô mỗi nhóm một màu), tên `text-sm font-semibold`, số mục là `Badge
  variant="secondary"`. Băng tiêu đề và màu nhấn khác lấy theo nhóm chức năng (tone), không tô mỗi
  mục một màu (riêng hàng thẻ số theo quy tắc ở trên). Mục
  đang chọn luôn là `primary`. Nút đặt trên băng màu dùng `variant="outline"`.
- Sơ đồ (cây tổ chức...):
  - Vùng vẽ: `bg-muted/30 bg-dot-grid`.
  - Đường nối: `border-diagram-line` / `bg-diagram-line`, là màu tím nhạt pha sẵn thành màu đặc, nên chỗ hai nét chồng
    nhau không bị đậm lên.
  - Chỗ còn trống: viền nét đứt `border-warning/50`.
  - Ví dụ: `features/organization/components/org-diagram.tsx`.
- Trang chủ (`src/app/(dashboard)/page.tsx`) là chỗ làm việc trong ngày; phân tích theo phạm vi nằm ở `/dashboard`.
  - Hàng chỉ số lấy từ `/api/dashboard/me` (`useMyDashboard` trong `features/dashboard`): giờ vào, phép còn, đơn chờ, dự
    án.
  - Dải tuần (`_components/week-strip.tsx`): gắn trạng thái từng ngày qua prop `dayContent` (theo ngày `yyyy-MM-dd`).
  - Không đặt số liệu giả: chưa có dữ liệu thì để trống, ô tự hiện "Chưa có dữ liệu".

## 8. Đa ngôn ngữ (tiếng Việt / tiếng Anh)

Dùng [next-intl](https://next-intl.dev). Mặc định tiếng Việt; người dùng đổi bằng nút ngôn ngữ trên header (hoặc ở trang
đăng nhập). Lựa chọn lưu ở cookie `NEXT_LOCALE`, URL không đổi (không có `/en`, `/vi`).

- **Không viết chữ cứng** trong component (kể cả `aria-label`, `placeholder`, câu báo lỗi zod). Thêm key vào **cả**
  `messages/en.json` và `messages/vi.json`; `npm test` báo lỗi nếu hai file lệch key.
- Mỗi domain một namespace riêng, vd `Leave` (đặt thêm cấp con nếu nhiều màn hình: `Leave.List`, `Leave.Form`). Chữ dùng
  chung (Lưu, Hủy, Thử lại...) lấy từ `Common`.

```tsx
// Client Component hoặc Server Component không async
const t = useTranslations("Leave.List");
<PageHeader title={t("title")} />
<p>{t("remaining", { days: 5 })}</p>        // messages: "remaining": "{days} days left"

// Server Component async, generateMetadata
const t = await getTranslations("Leave.List");
```

- Key có kiểu theo `en.json`: gõ sai key thì `npm run typecheck` báo lỗi.
- Mục menu: `navigation.ts` dùng `id` (vd `id: "leave"`), tên hiển thị ở `Nav.items.<id>` trong hai file messages.
- Định dạng ngày giờ, tiền (`lib/format`) chưa đổi theo ngôn ngữ, vẫn kiểu Việt Nam.
