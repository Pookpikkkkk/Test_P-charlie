# P'Charlie Web — Next.js + Firebase (Cloud Firestore)

เชื่อมต่อ Firebase โปรเจกต์ที่มีอยู่แล้ว โดยตอนนี้ใช้ **placeholder config** ก่อน (ยังไม่ได้แทนค่าจริง)

> **Prototype ใช้งานได้ทันที:** เพราะยังไม่ใส่ `firebaseConfig` จริง หน้าเว็บจึงใช้ข้อมูลจำลองใน `localStorage` ผ่าน `lib/store.tsx` (กดลองครบทุกฟีเจอร์ได้โดยไม่ต้องรอ Firebase) พร้อมมี adapter Firestore จริงใน `lib/repository.ts` เตรียมไว้แล้ว ปุ่ม **「↺ รีเซ็ตข้อมูลตัวอย่าง」** บนแถบด้านบนใช้คืนค่าเริ่มต้นได้ตลอด

## เริ่มต้นใช้งาน

```bash
cd web
npm install
npm run dev
```

เปิด http://localhost:3000 และ `/api/health` เพื่อตรวจสถานะการเชื่อมต่อ

### เมนูใน Prototype

| ฝั่ง | หน้า |
|---|---|
| **Client site** (ไม่ต้อง Login) | จองตั๋วเข้างาน · จับคู่ทางธุรกิจ · ตรวจสอบสถานะคำสั่งซื้อ · ตรวจสอบข้อมูลตั๋วเข้างาน · ตรวจสอบข้อมูลการจับคู่ · กล่องอีเมลอัตโนมัติ |
| **Admin site** (Login ใส่รหัสใดก็ได้) | ตรวจสอบหลักฐานการชำระเงิน · จับคู่ทางธุรกิจ · ประวัติการจับคู่ · จัดการแพ็กเกจ · ประวัติคำสั่งซื้อ · ประวัติตั๋วเข้างาน · Master data · กล่องอีเมลอัตโนมัติ |

**ตัวอย่างข้อมูลที่เตรียมไว้ให้กดลอง:**
- `PC-261206-0002` / `0822222222` — `ตรวจสอบการชำระเงิน` (รอแอดมิน ≈2 รายการในคิว)
- `PC-261206-0004-001` / `0866666666` — เลขตั๋วที่อนุมัติแล้ว ใช้ทดสอบหน้าตั๋ว / จับคู่ธุรกิจ
- `PC-261206-0005` / `0877777777` — `ตรวจสอบการชำระเงินไม่ผ่าน` (ส่งหลักฐานใหม่ภายใน 48 ชม.)
- หน้า «ชำระเงิน» มีปุ่ม **[จำลองหมดเวลา 30 นาที]** เพื่อทดสอบการยกเลิกอัตโนมัติ

## เชื่อมต่อ Firebase จริง

1. Firebase Console → **Project settings → Your apps → Web app** → คัดลอก `firebaseConfig`
2. แก้ไข `web/.env.local` แทนค่าที่ขึ้นต้นด้วย `REPLACE_`:
   - `NEXT_PUBLIC_FIREBASE_API_KEY`
   - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
   - `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
   - `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
   - `NEXT_PUBLIC_FIREBASE_APP_ID`
3. เปิดใช้งาน **Cloud Firestore** และ **Firebase Storage** ใน Console
4. Deploy rules / indexes:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes,storage
   ```
   (ติดตั้ง Firebase CLI ก่อน: `npm i -g firebase-tools` แล้ว `firebase login` + `firebase use <projectId>`)
5. สำหรับ operation ฝั่งแอดมินที่ต้องการสิทธิ์สูง (อนุมัติ/ปฏิเสธ/จับคู่/ส่งอีเมล) ให้เก็บ Service Account JSON ใส่ใน `FIREBASE_SERVICE_ACCOUNT_JSON` (ฝั่ง Server เท่านั้น ห้ามขึ้นต้นด้วย `NEXT_PUBLIC_`)

## โครงสร้างโค้ด

| ไฟล์ | หน้าที่ |
|---|---|
| `lib/firebase.ts` | Initialize Firebase App / Firestore / Storage + ตรวจสอบว่าเป็น placeholder อยู่หรือไม่ |
| `lib/schema.ts` | Type ของทุก Collection + สถานะคำสั่งซื้อ/จับคู่ + ค่าตายตัว Dropdown ตาม Spec |
| `lib/repository.ts` | ฟังก์ชันอ่าน/เขียน Firestore: คิวแพ็กเกจ, ค้นหาคำสั่งซื้อ, ส่งหลักฐาน (ตัดโควต้า), อนุมัติ (ออกเลขตั๋ว), ปฏิเสธ (คืนโควต้า), ยกเลิก, คิวจับคู่ + เกณฑ์ AND→OR |
| `firestore.rules` | กฎความปลอดภัย (Prototype ผ่อนปรนฝั่ง Client; ก่อน Production ย้ายสถานะไป Admin SDK/Cloud Functions) |
| `storage.rules` | จำกัดหลักฐาน JPG/PNG/PDF ≤5 MB และห้ามลบ (เก็บประวัติทุกครั้ง) |
| `firestore.indexes.json` | Composite index สำหรับคิวตรวจหลักฐานและคิวจับคู่ |
| `app/page.tsx` | Shell ของ Prototype (สลับ Client/Admin + เมนูทุกหน้า) |
| `app/globals.css` | Design System ตาม `design_system/pcharlie-design-system.md` |
| `lib/store.tsx` | State engine ของ Prototype: ทุกกฎธุรกิจ (โควต้า, Countdown, อีเมล, จับคู่ AND→OR) + `localStorage` |
| `lib/seed.ts`, `lib/format.ts` | ข้อมูลจำลอง + ตัวแปลงวันเวลาตามเครื่องผู้ใช้ (Q32) |
| `components/client-*.tsx` | หน้า Client: จอง/ชำระ, จับคู่, ตรวจสอบ 3 หน้า + กล่องอีเมล |
| `components/admin-panels.tsx`, `components/admin-history.tsx` | หน้า Admin ครบ 8 เมนู |
| `app/api/health/route.ts` | Endpoint ตรวจสถานะ Firebase |

## Collections (อ้างอิง `P_Charlie_Feature_Spec.md`)

`events`, `packages`, `orders`, `tickets`, `paymentProofs`, `businessProfiles`, `matches`, `masterData`, `admins`, `emailLogs`

> กฎโควต้าสำคัญ: ตัด `packages.soldCount` ตอน Client กด **"ยืนยันการชำระเงิน"** / คืนทันทีเมื่อแอดมิน **ปฏิเสธ** หรือคำสั่งซื้อ **ยกเลิก** (มี flag `quotaDeducted`, `quotaReturned` ป้องกันตัด/คืนซ้ำ)
