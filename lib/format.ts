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

export function fmtCountdown(ms?: number): string {
  if (!ms) return "--:--";
  const diff = Math.max(0, ms - Date.now());
  const totalSec = Math.floor(diff / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export const ALL_YEARS_BE = Array.from({ length: 130 }, (_, i) => 2569 - i); // 2569 → 2440
