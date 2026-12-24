# AURA Music · Chạy trên máy và triển khai lên Cloudflare

**Bản cá nhân** dùng [nhánh `aura/personal`](https://github.com/trongcheckmateking/Aura-music/tree/aura/personal), Worker `auramusic` và D1 `auramusic-db`. GitHub lưu mã nguồn. Cloudflare chạy cả giao diện lẫn API. [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) chỉ phục vụ nội dung tĩnh nên không chạy được phần đăng nhập và đồng bộ của AURA.

| Bạn muốn làm gì? | Bắt đầu ở đâu? |
| --- | --- |
| Đã kết nối GitHub và tạo D1, đang gặp màn hình thanh toán R2 | Đóng trang R2, tới [mục 4](#cloudflare). Có thể làm hoàn toàn trên trình duyệt. |
| Chạy web trên Windows để nghe thử | [Mục 1](#code) và [mục 2](#local) |
| Sửa giao diện và xem thay đổi ngay | [Mục 3](#dev) |
| Cập nhật web sau khi sửa code | [Mục 5](#git) |
| Đăng nhập Google, tìm YouTube, ghép Android | [Mục 6](#google) và [mục 7](#verify) |
| Build lỗi hoặc trang không có bài | [Mục 8](#fix) |

Bản này có 9 bài đi kèm. Bạn có thể nghe ở chế độ khách ngay khi web chạy. D1 lưu hồ sơ, playlist, lượt thích và lịch sử nghe. Nhạc riêng trên điện thoại vẫn ở thiết bị. Bản cá nhân tắt đăng bản thu và tải ảnh đại diện lên máy chủ. **Không cần kích hoạt R2 hay chạy bộ cài ZIP.**

<a id="code"></a>

## 1. Lấy mã nguồn trên Windows

Cài [Git](https://git-scm.com/downloads/win) và [Node.js](https://nodejs.org/en/download) bản **24.x**. Mở cửa sổ PowerShell mới trong thư mục bạn muốn đặt dự án. Kiểm tra `git --version`, `node --version` và `npm --version`. Các khối lệnh dưới đây chạy từ trên xuống. Nếu có lỗi, dừng ở lệnh đó và xem [mục 8](#fix).

**Lần đầu** chạy các lệnh sau.

```powershell
git clone --branch aura/personal https://github.com/trongcheckmateking/Aura-music.git
cd Aura-music
git branch --show-current
npm ci
```

**Nếu đã có thư mục dự án**, mở PowerShell tại thư mục có `package.json`. Chạy `git status` trước. Nếu còn thay đổi chưa lưu vào Git, hãy lưu lại công việc trước khi chuyển nhánh.

```powershell
git fetch origin
git switch aura/personal
git pull --ff-only origin aura/personal
git branch --show-current
npm ci
```

Kết quả của `git branch --show-current` phải là `aura/personal`. Nếu mới tải riêng nhánh `main` và Git không tìm thấy nhánh cá nhân, chạy `git fetch origin aura/personal:refs/remotes/origin/aura/personal` rồi `git switch --track origin/aura/personal`.

<a id="local"></a>

## 2. Chạy đúng bản cá nhân trên máy

Dùng cửa sổ PowerShell riêng cho phần này. Hai giá trị mẫu chỉ dùng để kiểm tra cục bộ. Không đưa chúng lên Dashboard. Bạn chưa cần đăng nhập Cloudflare hay nhập khóa Google.

```powershell
$env:AURA_ORIGIN = "https://auramusic.example.workers.dev"
$env:AURA_D1_ID = "10000000-0000-4000-8000-000000000001"
Remove-Item Env:AURA_R2_BUCKET -ErrorAction SilentlyContinue
npm run build
npm run check:cf
npx wrangler dev --local --config dist/server/standalone.json --persist-to .wrangler/independent-test --ip 127.0.0.1 --port 8787 --inspector-port 0
```

- `npm run build` đóng gói giao diện và Worker vào `dist`.
- `npm run check:cf` tạo `dist/server/standalone.json`, kiểm tra gói bằng `--dry-run` rồi tạo các bảng D1 **trên máy**. Nếu có câu hỏi xác nhận, kiểm tra đích là local trước khi đồng ý.
- Chờ dòng `Ready` và mở [http://127.0.0.1:8787](http://127.0.0.1:8787). Để cửa sổ lệnh mở trong lúc dùng web. Bấm **Ctrl+C** để dừng.

**Kiểm tra nhanh** bằng cách mở [danh mục](http://127.0.0.1:8787/api/catalog) và [trạng thái tài khoản](http://127.0.0.1:8787/api/me). Bạn sẽ thấy danh sách bài và `"mediaStorage":false`. Đăng nhập Google chỉ hoạt động sau khi cấu hình URL HTTPS thật ở mục 6.

Khi mở lại bản đã build, chỉ cần chạy lại dòng `npx wrangler dev` ở trên. Sau mỗi lần build mới, chạy lại `npm run check:cf` với các biến mẫu rồi mới khởi động Wrangler. Nếu dùng macOS hoặc Linux, thay ba dòng PowerShell đầu bằng `export AURA_ORIGIN=https://auramusic.example.workers.dev AURA_D1_ID=10000000-0000-4000-8000-000000000001 AURA_R2_BUCKET=""`.

> **Phân biệt hai lệnh.** `npm run check:cf` chỉ kiểm tra tại máy. `npm run deploy:cf` cập nhật D1 thật và triển khai Worker. Chỉ đặt lệnh triển khai trong cấu hình Production ở mục 4.

<a id="dev"></a>

## 3. Phát triển với giao diện tự cập nhật

Bỏ qua mục này nếu bạn chỉ cần dùng web. `npm run dev` dùng Vite và kho dữ liệu thử nghiệm riêng tại `.wrangler/state`. Chế độ này giả lập R2 trên máy nên có thể hiện nút đăng nhạc. Dùng mục 2 để xác nhận đúng giao diện cá nhân.

Sau khi cài thư viện ở mục 1, chạy khối sau lần đầu hoặc khi có tệp SQL mới trong `drizzle`. Dòng `node -e` tạo cấu hình tạm trong `dist` để Wrangler tìm đúng thư mục SQL. Hãy sao chép nguyên dòng.

```powershell
npm run build
node -e "const db=require('./dist/server/wrangler.json').d1_databases[0]; db.migrations_dir='../../drizzle'; require('node:fs').writeFileSync('dist/server/dev-db.json', JSON.stringify({d1_databases:[db]}))"
npx wrangler d1 migrations apply DB --config dist/server/dev-db.json --local --persist-to .wrangler/state
npm run dev
```

Mở [http://127.0.0.1:5173](http://127.0.0.1:5173). Những lần sau chỉ cần `npm run dev`. Muốn thử bản đã đóng gói với dữ liệu phát triển, dừng Vite, chạy `npm run build` rồi `npm start -- --port 8787`. Dừng máy chủ đang dùng cổng 8787 trước.

<a id="cloudflare"></a>

## 4. Đưa web lên Cloudflare từ GitHub

### 4.1. Lấy hai giá trị cần dùng

1. Mở [Cloudflare Dashboard](https://dash.cloudflare.com/) và chọn đúng tài khoản. Trong **Storage & databases → D1 SQLite Database**, mở `auramusic-db`. Nếu chưa có thì tạo với tên này. Trong **Overview**, bấm biểu tượng sao chép cạnh **Database ID**. D1 mới có 0 bảng là bình thường.
2. Vào **Workers & Pages → auramusic → Domains**. Sao chép địa chỉ HTTPS dạng `https://auramusic.tenban.workers.dev`. Nếu chưa thấy URL, mở **Workers & Pages → Your subdomain**. Với tên miền con `tenban.workers.dev`, thêm `https://auramusic.` ở đầu. Thay `tenban` bằng tên miền con của chính tài khoản.
3. Nếu đã có Worker kết nối với `trongcheckmateking/Aura-music`, giữ kết nối đó. Nếu làm từ đầu, vào **Workers & Pages → Create application**, chọn kết nối GitHub, cấp quyền cho kho AURA và đặt tên Worker là `auramusic`. Dùng các giá trị ở hai bảng dưới khi thiết lập.

### 4.2. Điền biến cho quá trình build

Vào **Workers & Pages → auramusic → Settings → Builds**. Cuộn xuống **Variables and secrets** bên trong khối **Builds**. Chọn **Add**, kiểu văn bản, thêm từng dòng rồi lưu.

| Name | Value |
| --- | --- |
| `AURA_D1_ID` | Database ID thật của `auramusic-db`. Không dùng Account ID. |
| `AURA_ORIGIN` | URL Worker thật gồm `https://` và tên miền. Bỏ dấu `/` ở cuối, không thêm `/api`. |

**Để trống `AURA_R2_BUCKET`** trên bản cá nhân. Chỉ khai báo tên kho nếu chủ động chuyển sang bản có R2. Chưa cần thêm thông tin Google ở đây.

### 4.3. Chọn đúng nhánh và lệnh

Trong **Settings → Builds**, kiểm tra **Git repository** hiển thị `trongcheckmateking/Aura-music`. Chọn **Production** và nhập các giá trị sau. Một số giao diện đặt **Production branch** trong **Branch control**.

| Trường | Giá trị |
| --- | --- |
| Production branch | `aura/personal` |
| Disable builds | Tắt |
| Build command | `npm run build` |
| Deploy command | `npm run deploy:cf` |
| Root directory | `/` |

Bấm **Save**. Giữ lệnh triển khai thật ở Production. Không dùng lệnh này làm **Preview command**. Nếu cơ sở dữ liệu đã có dữ liệu quan trọng, sao lưu trước khi triển khai bản có thay đổi SQL.

### 4.4. Xác nhận lần triển khai đầu

- Mở **Deployments**. Kiểm tra nhánh, mã commit và kết quả **Building → Deploying**. Nếu chưa có bản mới, dùng chức năng tạo bản dựng mới cho `aura/personal` nếu giao diện có hỗ trợ, hoặc đẩy thay đổi đã kiểm tra theo mục 5. Không chạy lại lần lỗi cũ trên `main`.
- Trong log, tìm `env.DB (auramusic-db)` và dòng `Không dùng R2`. Script kiểm tra gói, áp dụng các thay đổi D1 còn thiếu rồi mới triển khai Worker. `--dry-run: exiting now` chỉ là kết quả kiểm tra ban đầu. Hãy chờ **Deploying** thành công.
- Mở URL lấy ở mục 4.1. Thử **Khám phá → chọn một bài → Phát ngay**. Bạn có thể làm bước này trước khi bật Google.

<a id="git"></a>

## 5. Kiểm tra và đẩy bản cập nhật lên GitHub

Nếu chỉ xem web đang chạy, bạn có thể bỏ qua mục này. Khi Cloudflare đã theo dõi nhánh Production, mỗi lần đẩy mã lên nhánh đó có thể triển khai web ngay.

**Trước khi sửa**, mở terminal ở thư mục dự án, kiểm tra `git status` và đồng bộ nhánh khi thư mục làm việc đã sạch.

```powershell
git switch aura/personal
git pull --ff-only origin aura/personal
```

**Sau khi sửa**, chạy các lệnh sau. Nếu `package-lock.json` đã thay đổi, chạy lại `npm ci` trước. Lệnh cuối mô phỏng tài khoản Google, D1 và thiết bị ghép đôi.

```powershell
npx tsc --noEmit
node --test tests/pwa.mjs tests/request-policy.mjs tests/optics.mjs tests/sources.mjs tests/installer.mjs tests/cache.mjs tests/moderation.mjs tests/listening.mjs tests/routes.mjs
node tests/glass-contrast.mjs
node tests/sound.mjs
npm run build
npm run test:independent
```

<details>
<summary>Kiểm thử bản phát hành đầy đủ như trên CI</summary>

Với bản clone đủ tệp, lệnh đầu chuẩn bị cấu hình thử nghiệm tại máy. Khi thiếu tài nguyên mẫu, script có thể cần FFmpeg. Bản build phục vụ bài kiểm thử này cần thư mục `dist/.openai/drizzle`. Không đưa cấu hình thử vào Git.

```powershell
node scripts/local-demo.mjs
npm run build
node --import ./scripts/sites-env.mjs tests/release.mjs --built
```

</details>

**Đẩy đúng tệp** khi các lệnh trên thành công. Ví dụ sau giả định bạn đã sửa trang Cá nhân. Đổi đường dẫn và nội dung commit theo thay đổi thực tế. Chỉ chạy `git push` khi sẵn sàng cập nhật web.

```powershell
git status --short
git diff
git add -- app/ca-nhan/page.tsx
git diff --cached
git commit -m "Cap nhat trang Ca nhan"
git push origin aura/personal
git log -1 --oneline
```

Đối chiếu mã commit ở dòng cuối với **Cloudflare → Deployments**. Nếu GitHub hỏi đăng nhập, dùng tài khoản có quyền ghi vào kho. Nếu Git từ chối do nhánh từ xa có bản mới, chạy `git fetch origin` và xem `git log --oneline HEAD..origin/aura/personal` trước khi hợp nhất. Tránh đẩy cưỡng bức.

> Trước khi commit, kiểm tra lại `git diff --cached`. Giữ khóa, tệp OAuth JSON, `.dev.vars`, `.env`, `.aura`, `.wrangler`, `dist` và `node_modules` ngoài Git. Khi sửa cấu trúc D1, tạo tệp SQL mới nối tiếp trong `drizzle/`. Giữ nguyên các tệp đã áp dụng.

<a id="google"></a>

## 6. Bật đăng nhập Google và tìm kiếm YouTube

### 6.1. Tạo OAuth client cho web

1. Vào [Google Auth Platform](https://console.cloud.google.com/auth/overview). Chọn dự án AURA. Nếu chưa cấu hình, chọn **Get started**, nhập tên **AURA Music**, email hỗ trợ và email liên hệ. Dùng **External** cho Gmail cá nhân. Nếu ứng dụng ở chế độ **Testing**, thêm Gmail của bạn tại **Audience → Test users**.
2. Mở [Clients](https://console.cloud.google.com/auth/clients) → **Create client → Web application**. Đặt tên **AURA Music Web**. Luồng này dùng máy chủ web để nhận kết quả đăng nhập.
3. Trong **Authorized redirect URIs**, thêm đúng `AURA_ORIGIN` nối với `/api/auth/callback`. Ví dụ `https://auramusic.tenban.workers.dev/api/auth/callback`. Thay tên miền mẫu bằng tên miền thật, giữ đúng đường dẫn và không thêm dấu `/` cuối.
4. Bấm **Create** và lưu riêng Client ID, Client Secret. Đừng gửi chúng trong chat hay ảnh chụp màn hình.

### 6.2. Thêm biến cho Worker đang chạy

Quay lại **Workers & Pages → auramusic → Settings → Variables and secrets** ở cấp Worker, bên ngoài **Builds**. Chọn **Add → Secret** cho từng giá trị, lưu và triển khai thay đổi.

| Tên | Giá trị và tác dụng |
| --- | --- |
| `GOOGLE_CLIENT_ID` | Client ID của **AURA Music Web**. |
| `GOOGLE_CLIENT_SECRET` | Client Secret của cùng OAuth client. |
| `AURA_OWNER_EMAIL` | Tùy chọn. Nhập Gmail của bạn nếu chỉ cho phép tài khoản này đăng nhập và ghép thiết bị. |
| `YOUTUBE_API_KEY` | Tùy chọn. Bật [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com), tạo [API key](https://console.cloud.google.com/apis/credentials) và giới hạn khóa cho API này. |

`AURA_OWNER_EMAIL` chỉ giới hạn quyền đăng nhập. Người có đường dẫn vẫn có thể nghe ở chế độ khách và xem hồ sơ công khai. Khi đổi Gmail chủ, hãy đăng nhập và ghép lại điện thoại. Nếu từng chia sẻ một khóa, hãy thay khóa trên các máy chủ đang sử dụng rồi thu hồi khóa cũ.

<a id="verify"></a>

## 7. Kiểm tra web thật và ghép Android

Nối từng đường dẫn sau vào URL Worker thật và mở trong trình duyệt.

| Đường dẫn | Dấu hiệu đúng |
| --- | --- |
| `/api/catalog` | Có mảng `songs`, gồm 9 bài khi dùng cơ sở dữ liệu mới. |
| `/api/me` | Có `"mediaStorage":false` và `"canUpload":false` trên bản cá nhân. |
| `/api/auth/status` | Có `"sync":1`. Sau khi cấu hình Google đúng, `auth` đổi từ `unconfigured` sang `google`. |
| `/api/sources` | `"youtube":true` cho biết máy chủ đã nhận khóa. Thử tìm một bài để kiểm tra khóa có hoạt động. |

1. Trên điện thoại, mở **URL HTTPS thật** của web. Đăng nhập Google và tạo hồ sơ. Thử đăng xuất rồi đăng nhập lại.
2. Trên web chọn **Cá nhân → Kết nối Android → Tạo mã kết nối → Sao chép mã**. Mã dùng một lần và có hiệu lực 5 phút. Giữ mã riêng tư.
3. Trong APK AURA Music 1.4.2 chọn **Cá nhân → Kết nối AURA**, dán toàn bộ mã, kiểm tra tên miền và kết nối. Địa chỉ `127.0.0.1` trên điện thoại trỏ về chính điện thoại.
4. Thích một bài trên điện thoại rồi kiểm tra **Thư viện → Yêu thích** trên web. Trên web, mở một bài có sẵn và chọn **Thêm vào danh sách → Tạo và thêm**. APK 1.4.2 mở được danh sách này. Hãy chỉnh danh sách bài có sẵn trên web.

<a id="fix"></a>

## 8. Xử lý lỗi thường gặp

| Hiện tượng | Cách xử lý |
| --- | --- |
| PowerShell chặn `npm.ps1` hoặc `npx.ps1` | Dùng `npm.cmd` và `npx.cmd` trong cùng cửa sổ PowerShell. |
| `ENOENT` tại `.openai/hosting.json` | Kiểm tra đúng nhánh `aura/personal` và commit mới trong Deployments. Bản cá nhân build từ Git sạch không cần tệp này. |
| `Missing script: deploy:cf` | Kiểm tra nhánh, thư mục gốc `/` và mục `scripts` trong [package.json](./package.json). |
| `no such table` khi chạy tại máy | Dừng máy chủ và chạy lại bước khởi tạo D1 của đúng mục 2 hoặc 3. Hai chế độ dùng hai thư mục dữ liệu khác nhau. |
| Cloudflare báo thiếu `AURA_D1_ID` hoặc `AURA_ORIGIN` | Kiểm tra biến trong **Settings → Builds**, dùng ID và URL thật. Nếu lỗi quyền D1, kiểm tra quyền chỉnh sửa D1 của build token trong đúng tài khoản. |
| Cloudflare vẫn yêu cầu R2 hoặc log có `BUCKET` | Kiểm tra nhánh cá nhân, lệnh `npm run deploy:cf` và để trống `AURA_R2_BUCKET` trong Builds. |
| `redirect_uri_mismatch` | So sánh từng ký tự của URL callback ở Google với URL ở mục 6.1. |
| Web chạy nhưng tìm YouTube không được | Kiểm tra Secret ở cấp Worker, trạng thái bật API, giới hạn khóa và hạn mức của dự án Google. |
| Điện thoại báo mã hết hạn | Tạo mã mới trên đúng web, dán ngay toàn bộ chuỗi và kiểm tra tài khoản đã có hồ sơ. |

**Tra cứu thêm** · [Script triển khai](./scripts/cloud.mjs) · [Cấu hình Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) · [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/) · [Worker Secrets](https://developers.cloudflare.com/workers/configuration/secrets/) · [Google OAuth](https://developers.google.com/identity/protocols/oauth2/web-server) · [YouTube Data API](https://developers.google.com/youtube/v3/getting-started)
