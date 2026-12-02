# Repository guidance

## Frontend changes

- Không dùng màu hồng mận hoặc nền mận tối trên website. Trang đăng nhập dùng nền trắng, thẻ trắng và chữ xám đậm theo yêu cầu của chủ dự án.

- Mã nguồn frontend nằm ở thư mục gốc của repository (Next.js App Router, `src/`).
- Trước khi chỉnh sửa, dùng `docs/frontend-rules/README.md` để chọn đúng tài liệu liên quan. Chỉ đọc tài liệu phù hợp với tác vụ; không bắt buộc mở cả bộ.
- Dùng `PROJECT_STRUCTURE.md`, `COMPONENT_MAP.md` và `PAGE_MAP.md` để định vị route/component. Khi đã biết file, mở trực tiếp file đó và truy vết các phần cha/con liên quan.
- Dùng `STYLING_RULES.md` trước khi đổi style và `EDITING_RULES.md` cho quy trình sửa/kiểm tra.
- Tài liệu là bản đồ tra cứu, không phải nguồn sự thật tuyệt đối. Nếu source và tài liệu khác nhau, tin source; cập nhật bản đồ khi phát hiện route, cấu trúc, component hoặc quan hệ đã thay đổi.
- Tìm kiếm có mục tiêu bằng `rg`; không quét lại toàn dự án khi tác vụ chỉ liên quan một route/component/style.
- Chỉ sửa phạm vi được yêu cầu. Không tự ý refactor nghiệp vụ, đổi cấu trúc, thêm dependency hoặc thay giao diện/chức năng ngoài yêu cầu.
- Kiểm tra component cha/con, CSS, service, hook, store và type liên quan nếu thay đổi có thể ảnh hưởng chúng. Sau đó xem diff và chạy lệnh kiểm tra phù hợp.
- Cập nhật tài liệu khi thêm/xóa/di chuyển/đổi tên route, component hoặc thư mục hay đổi luồng quan trọng. Không ghi log cho thay đổi CSS nhỏ.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
