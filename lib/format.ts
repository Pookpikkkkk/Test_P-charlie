/** แสดงวัน-เวลาตามเครื่องผู้ใช้ (Q32) */
export function fmtDateTime(ms?: number): string {
  if (!ms) return "-";
  return new Date(ms).toLocaleString("th-TH", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function fmtBaht(n: number): string {
  return `${n.toLocaleString("th-TH")} บาท`;
}

/** วัน-เวลาแบบเต็มภาษาไทย พ.ศ. เช่น "26 ธันวาคม 2569 เวลา 14:00 น." (ใช้ในอีเมลผลตรวจ) */
export function fmtThaiLong(ms: number): string {
  const d = new Date(ms);
  const date = d.toLocaleDateString("th-TH", { year: "numeric", month: "long", day: "numeric" });
  const time = d.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${date} เวลา ${time} น.`;
}

/** วัน-เวลาสั้นแบบฟอร์มอีเมล เช่น "26 พ.ย. 2569 | 13:00 น." */
export function fmtShortDateTime(ms: number): string {
  const d = new Date(ms);
  const date = d.toLocaleDateString("th-TH", { year: "numeric", month: "short", day: "numeric" });
  const time = d.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${date} | ${time} น.`;
}

export function fmtCountdown(ms?: number): string {
  if (!ms) return "--:--";
  const diff = Math.max(0, ms - Date.now());
  const totalSec = Math.floor(diff / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export const ALL_YEARS_BE = Array.from({ length: 130 }, (_, i) => 2569 - i); // 2569 → 2440

/** ชุดอักษรสำหรับสุ่มรหัส — ตัดตัวสับสน 0/O/1/I/L ออก อ่านง่ายเวลาอ่านออกเสียง */
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** สุ่มรหัสฐาน32 ยาว 10 ตัว (เช่น PCK7M3Q9XR, MFT9H5X6BN)
 *  ใช้เป็นเลขที่คำสั่งซื้อและเลขที่ตั๋วเข้างาน */
export function randomCode(len = 10): string {
  let out = "";
  for (let i = 0; i < len; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}
