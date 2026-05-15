# Google Maps Review Scraper

Thu thập đánh giá từ Google Maps qua HTTP API hoặc dùng trực tiếp như một thư viện Node.js.

---

## Yêu cầu

- Node.js >= 18
- npm >= 8

---

## Cài đặt dependencies

```bash
npm install
```

---

## Chạy HTTP API Server

```bash
npx tsx server.ts
```

Server khởi động tại `http://localhost:3000`.

> **Lỗi `EADDRINUSE: address already in use :::3000`** — Port 3000 đang bị chiếm bởi process cũ. Chạy lệnh sau để giải phóng, rồi chạy lại:
>
> ```powershell
> # PowerShell
> Get-Process -Id (Get-NetTCPConnection -LocalPort 3000).OwningProcess | Stop-Process -Force
> ```
> ```cmd
> :: Command Prompt
> FOR /F "tokens=5" %P IN ('netstat -ano ^| findstr :3000 ^| findstr LISTENING') DO taskkill /PID %P /F
> ```

---

## Sử dụng API

### Tìm `place_id`

`place_id` là đoạn hex CID nằm trong URL Google Maps, sau `!1s` và trước `!` tiếp theo:

```
https://www.google.com/maps/place/...data=!4m8!3m7!1s 0x317528d50af73fcb:0x3a1550f5be1d7af8 !8m2...
                                                      ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
                                                               place_id
```

---

### GET /reviews

```
GET http://localhost:3000/reviews?place_id=<place_id>&sort_type=newest&pages=max&clean=true
```

**Query params:**

| Param | Bắt buộc | Mặc định | Mô tả |
|---|---|---|---|
| `place_id` | Có | — | Hex CID, ví dụ `0x317527b55ef75c61:0xa32a35994964b924` |
| `sort_type` | Không | `newest` | `relevant` / `newest` / `highest_rating` / `lowest_rating` |
| `pages` | Không | `max` | Số trang (mỗi trang ~10 reviews), hoặc `max` để lấy tất cả |
| `clean` | Không | `true` | `true` trả về object đã parse, `false` trả về dữ liệu thô |
| `search_query` | Không | `""` | Lọc review theo từ khóa |
| `experimental` | Không | `false` | Dùng endpoint `GetLocalBoqProxy` (không hỗ trợ search_query) |

**Ví dụ:**

```
GET http://localhost:3000/reviews?place_id=0x317527b55ef75c61:0xa32a35994964b924&sort_type=newest&pages=2&clean=true
```

---

### POST /reviews

```
POST http://localhost:3000/reviews
Content-Type: application/json
```

**Body:**

```json
{
  "place_id": "0x317527b55ef75c61:0xa32a35994964b924",
  "sort_type": "newest",
  "pages": "max",
  "clean": true,
  "search_query": ""
}
```

---

### Response

```json
{
  "success": true,
  "count": 42,
  "reviews": [
    {
      "review_id": "...",
      "time": { "published": "...", "last_edited": null },
      "author": { "name": "Nguyen Van A", "profile_url": "...", "url": "...", "id": "..." },
      "review": { "rating": 5, "text": "Quán ngon lắm!", "language": "vi" },
      "images": null,
      "response": null
    }
  ]
}
```

---

## Dùng như thư viện (TypeScript/Node.js)

```ts
import { scraper } from "./src/index.js";

// Truyền place_id trực tiếp
const reviews = await scraper("0x317527b55ef75c61:0xa32a35994964b924", {
  sort_type: "newest",   // "relevant" | "newest" | "highest_rating" | "lowest_rating"
  pages: "max",          // số trang hoặc "max"
  clean: true,           // true: object đã parse, false: dữ liệu thô
  search_query: "",      // lọc theo từ khóa (tùy chọn)
  experimental: false,   // dùng endpoint BOQ (tùy chọn)
});

// Hoặc truyền URL Google Maps đầy đủ
const reviews2 = await scraper(
  "https://www.google.com/maps/place/...data=!1s0x317527b55ef75c61:0xa32a35994964b924!...",
  { sort_type: "newest", clean: true }
);

if (reviews === 0) {
  console.log("Không tìm thấy review.");
} else {
  console.log(`Tổng: ${(reviews as any[]).length} reviews`);
}
```

---

## Build (compile TypeScript → JavaScript)

```bash
npm run build
# Output: dist/
```

---

## Ví dụ place_id thực tế

| Địa điểm | place_id |
|---|---|
| Dreamplex Ngo Quang Huy | `0x317527b55ef75c61:0xa32a35994964b924` |
| Nhà hàng Quá Ngon | `0x317528d50af73fcb:0x3a1550f5be1d7af8` |

---

## Dependencies

- [impit](https://github.com/apify/impit) — HTTP client giả lập Chrome
- [tough-cookie](https://github.com/salesforce/tough-cookie) — Quản lý cookie

---

## License

MIT — Dự án phi thương mại, mục đích giáo dục. Không liên kết với Google LLC.
