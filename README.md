# Sổ Quán

**Sổ Quán** là ứng dụng desktop quản lý bán hàng chạy local trên Windows, phù hợp cho quán cà phê, cửa hàng đồ uống, tiệm bánh, cửa hàng nhỏ hoặc mô hình POS nội bộ.

Ứng dụng được xây dựng bằng **Electron + Vue 3 + Vite + SQLite**, không cần server riêng, không dùng cloud và dữ liệu được lưu trực tiếp trên máy người dùng.

## Điểm nổi bật

- Chạy local trên Windows, có thể đóng gói thành file cài đặt `.exe`.
- SQLite local, tự tạo database trong lần chạy đầu tiên.
- Đăng nhập bằng tài khoản local, mật khẩu hash bằng `bcrypt`.
- Phân quyền `admin` và `staff`.
- Thiết lập cửa hàng lần đầu: tên cửa hàng, địa chỉ, logo, ảnh nền đăng nhập.
- POS bán hàng: tìm kiếm món, lọc danh mục, giỏ hàng, ghi chú từng món, VAT, chọn khuyến mãi, nhiều phương thức thanh toán.
- QR thanh toán chuẩn VietQR cho chuyển khoản ngân hàng và MoMo, mỗi hóa đơn có nội dung chuyển khoản riêng để đối soát.
- Mở nhiều đơn cùng lúc, đặt tên từng đơn (Bàn 3, Anh Nam...). Đơn đang mở được lưu ngay nên chuyển màn hình, tắt app hay mất điện đều còn.
- Tính tiền thối khi khách trả tiền mặt.
- In hóa đơn, xem trước mẫu hóa đơn và in lại hóa đơn cũ.
- Hủy hóa đơn kèm lý do: đơn vẫn nằm trong lịch sử nhưng không tính vào doanh thu.
- Quản lý danh mục theo cơ chế đóng/mở, không xóa cứng dữ liệu đã phát sinh.
- Quản lý món, hình ảnh local, trạng thái còn bán/ngừng bán.
- Quản lý khuyến mãi: admin đặt tên và phần trăm giảm, nhân viên chỉ chọn trong danh sách khi bán hàng.
- Màu chủ đạo theo quán: chọn trong Cấu hình (có gợi ý theo màu logo), cả app và màn đăng nhập đổi theo.
- Quản lý nhân viên: thêm/sửa/khóa/mở khóa staff, reset mật khẩu.
- Thống kê theo khoảng thời gian (hôm nay, 7 ngày, tháng, năm hoặc tự chọn): doanh thu theo giờ/ngày/tháng, so với kỳ trước, theo nhân viên, phương thức thanh toán và món bán ra.
- Backup/restore dữ liệu local, gồm cả ảnh món và logo.

## Tài khoản mặc định

Khi database được tạo lần đầu, ứng dụng seed một tài khoản admin mặc định:

```txt
username: admin
password: admin123
```

Tài khoản nào còn dùng mật khẩu mặc định sẽ phải đổi mật khẩu ngay sau khi đăng nhập thì mới dùng được ứng dụng.

Phiên đăng nhập chỉ tồn tại khi ứng dụng đang mở, mỗi lần mở lại ứng dụng cần đăng nhập lại.

## Phân quyền

### Admin

- Xem dashboard.
- Quản lý món.
- Quản lý khuyến mãi.
- Quản lý nhân viên.
- Cấu hình cửa hàng, thanh toán, Wi-Fi, máy in.
- Backup/restore database.
- Xem thống kê.
- Bán hàng POS.
- Xem/in lại toàn bộ hóa đơn.
- Hủy hóa đơn.

### Staff

- Bán hàng POS.
- Xem danh mục.
- Xem/in lại toàn bộ hóa đơn khi cần.
- Không được vào các màn admin như quản lý món, nhân viên, cấu hình, dashboard và thống kê.

## Công nghệ sử dụng

- `Electron`: đóng gói ứng dụng desktop Windows.
- `Vue 3`: giao diện người dùng.
- `Vite`: dev server và build renderer.
- `Pinia`: state management.
- `Vue Router`: điều hướng màn hình.
- `SQLite`: database local.
- `better-sqlite3`: kết nối SQLite trong Electron main process.
- `bcryptjs`: hash mật khẩu.
- `qrcode`: tạo mã QR thanh toán/Wi-Fi.
- `electron-builder`: build file cài đặt `.exe`.

## Yêu cầu môi trường

- Windows 10/11.
- Node.js khuyến nghị từ `20.x` trở lên.
- npm đi kèm Node.js.

Kiểm tra phiên bản:

```bash
node -v
npm -v
```

## Setup source code

Clone hoặc tải source về máy, sau đó mở terminal tại thư mục project:

```bash
cd manage_coffee
npm install
```

## Chạy development

```bash
npm run dev
```

Lệnh này sẽ:

1. Chạy Vite renderer tại `http://127.0.0.1:5173`.
2. Build Electron main process.
3. Mở app bằng Electron.

Lưu ý: không đăng nhập trực tiếp bằng trình duyệt vào URL Vite, vì trình duyệt không có Electron preload API để kết nối SQLite. Hãy dùng cửa sổ Electron được mở bởi `npm run dev`.

## Build production

```bash
npm run build
```

Output build:

- `dist/`: giao diện Vue đã build.
- `dist-electron/`: Electron main/database/services đã compile.

## Đóng gói file `.exe`

```bash
npm run dist
```

Sau khi chạy xong, file cài đặt Windows nằm tại:

```txt
release/SoQuan.exe
```

Script `npm run dist` sẽ tự dọn thư mục `release/` và chỉ giữ lại `SoQuan.exe`.

## Gửi ứng dụng cho người dùng

Nếu chỉ muốn gửi bản cài đặt, chỉ cần lấy:

```txt
release/SoQuan.exe
```

Có thể nén file này thành `.zip` rồi upload lên website/portfolio hoặc gửi trực tiếp cho khách hàng.

Không cần gửi:

- `node_modules/`
- `dist/`
- `dist-electron/`
- source code
- database local của máy developer

Lưu ý: app hiện chưa ký chứng chỉ code signing, nên Windows SmartScreen có thể hiện cảnh báo `Unknown publisher`. Người dùng có thể chọn `More info` → `Run anyway` nếu tin tưởng nguồn tải.

## Dữ liệu local

Database SQLite và ảnh local được lưu trong thư mục user data của Electron trên máy người dùng, ví dụ:

```txt
%APPDATA%/Sổ Quán/data/so-quan.sqlite
%APPDATA%/Sổ Quán/images
```

Thời gian hóa đơn được lưu theo giờ UTC và đổi sang giờ của máy khi hiển thị, in và thống kê.

File backup là một file `.sqlite` duy nhất, đã nhúng sẵn ảnh món, logo và ảnh nền nên khôi phục được trên máy khác. Khi restore, file được kiểm tra trước và dữ liệu đang dùng được giữ lại thành `data/so-quan.truoc-restore-<thời gian>.sqlite`.

Nếu máy từng dùng bản cũ có database `beanlogix.sqlite`, ứng dụng có cơ chế copy sang `so-quan.sqlite` trong lần chạy mới để giữ dữ liệu.

## Database schema

Ứng dụng tự tạo schema khi chạy lần đầu:

- `users`: tài khoản, role, trạng thái và password hash.
- `categories`: danh mục, mô tả, trạng thái `active/inactive`.
- `products`: món/sản phẩm, danh mục, giá, ảnh, mô tả, trạng thái.
- `promotions`: khuyến mãi, phần trăm giảm, trạng thái.
- `orders`: hóa đơn, tổng tiền, tên khuyến mãi và số tiền giảm, VAT, phương thức thanh toán, nội dung chuyển khoản, tiền khách đưa, trạng thái và lý do hủy.
- `order_items`: chi tiết từng món trong hóa đơn, số lượng, ghi chú.
- `open_orders`: các đơn đang mở, chưa thanh toán.
- `settings`: cấu hình cửa hàng, logo, ảnh đăng nhập, Wi-Fi, ngân hàng, MoMo, máy in.

## Cấu trúc thư mục

```txt
.
├─ build/                  # Icon/tài nguyên build app
├─ scripts/                # Script dev/build helper
├─ src/
│  ├─ database/            # SQLite schema, migration, seed admin
│  ├─ main/                # Electron main process và preload bridge
│  ├─ services/            # Business logic chạy trong main process
│  ├─ shared/              # Hàm dùng chung cho main process và renderer
│  ├─ types/               # TypeScript declarations và window.api types
│  └─ renderer/            # Vue 3 UI
│     ├─ components/       # Component dùng chung
│     ├─ router/           # Vue Router và route guards
│     ├─ stores/           # Pinia stores
│     ├─ styles/           # CSS giao diện
│     └─ views/            # Các màn hình chính
├─ index.html              # Entry HTML cho Vite renderer
├─ package.json            # Scripts, dependencies, electron-builder config
├─ tsconfig.json           # TypeScript config renderer
├─ tsconfig.electron.json  # TypeScript config Electron main
└─ vite.config.ts          # Vite config
```

## Vai trò các thư mục chính

### `src/main`

Chứa Electron main process:

- Tạo cửa sổ desktop.
- Đăng ký IPC handlers.
- Mở dialog chọn ảnh, backup/restore database, chọn máy in.
- Render/in hóa đơn.
- Kết nối renderer với service/database qua preload an toàn.

### `src/database`

Chứa logic SQLite:

- Tạo database local.
- Tạo bảng nếu chưa có.
- Migration cột mới cho database cũ.
- Seed tài khoản admin mặc định.
- Lưu database tại thư mục user data của Electron.

### `src/services`

Chứa business logic:

- Auth/login.
- Settings.
- Users.
- Categories.
- Products.
- Orders.
- Dashboard/reports.

### `src/renderer`

Chứa giao diện Vue:

- Login/setup.
- Sidebar/layout.
- POS bán hàng.
- Danh mục, món, hóa đơn, thống kê, nhân viên, cấu hình.
- State bằng Pinia và điều hướng bằng Vue Router.

### `scripts`

- `scripts/dev.mjs`: chạy dev server và mở Electron.
- `scripts/copy-preload.mjs`: copy preload sau khi build Electron main.
- `scripts/clean-release.mjs`: dọn release sau khi đóng gói, chỉ giữ `SoQuan.exe`.

## Scripts npm

```bash
npm run dev      # Chạy app ở development
npm run build    # Build renderer + Electron main
npm run dist     # Build và đóng gói installer release/SoQuan.exe
```

## Bảo mật local

- Mật khẩu được hash bằng bcrypt, không lưu plain text.
- Dữ liệu nằm local trên máy người dùng.
- Renderer không bật `nodeIntegration`.
- Renderer chỉ gọi API qua preload bridge `window.api`.
- Main process giữ phiên đăng nhập và kiểm tra quyền ở từng API, không chỉ ẩn/hiện trên giao diện.
- Không dùng server, cloud hoặc token bên ngoài.

## Ghi chú khi upload GitHub

Repo nên upload source code, không upload build output hoặc dữ liệu local.

Các thư mục/file đã được `.gitignore` bỏ qua:

- `node_modules/`
- `dist/`
- `dist-electron/`
- `release/`
- database local như `*.sqlite`, `*.db`
- logs, cache, file tạm, file môi trường `.env`
