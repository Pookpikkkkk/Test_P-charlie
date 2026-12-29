/**
 * โครงสร้างข้อมูล Cloud Firestore สำหรับ P'Charlie
 * อ้างอิง: P_Charlie_Feature_Spec.md (Q1–Q32)
 */

export const COLLECTIONS = {
  events: "events",
  packages: "packages",
  orders: "orders",
  tickets: "tickets",
  paymentProofs: "paymentProofs",
  businessProfiles: "businessProfiles",
  matches: "matches",
  masterData: "masterData",
  admins: "admins",
  emailLogs: "emailLogs",
} as const;

export const ORDER_STATUS = {
  AWAITING_PAYMENT: "รอการชำระเงิน",
  PAYMENT_REVIEW: "ตรวจสอบการชำระเงิน",
  PAYMENT_APPROVED: "ชำระเงินสำเร็จ",
  PAYMENT_REJECTED: "ตรวจสอบการชำระเงินไม่ผ่าน",
  CANCELLED: "ยกเลิกคำสั่งซื้อ",
} as const;
export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const MATCH_STATUS = {
  PENDING: "รอจับคู่",
  MATCHED: "จับคู่สำเร็จ",
} as const;
export type MatchStatus = (typeof MATCH_STATUS)[keyof typeof MATCH_STATUS];

export const EVENT_INFO = {
  name: "Montfort Alumni Business Networking",
  tagline: "เชื่อมศิษย์เก่า ต่อยอดธุรกิจ — งานสำหรับศิษย์เก่าและผู้มีสิทธิ์เก่าโรงเรียนมงฟอร์ต",
  taglineMain: "เชื่อมศิษย์เก่า ต่อยอดธุรกิจ",
  taglineSub: "งานสำหรับศิษย์เก่าและผู้มีสิทธิ์เก่าโรงเรียนมงฟอร์ต",
  organizerPhone: "080-000-0004",
  organizerEmail: "kamonwan.b@example.com",
  date: "6 ธันวาคม 2569",
  time: "18:00 - 22:00 น.",
  venue: "หอประชุมเซนต์โยเซฟ อังเดร เกแก็ง (St. Joseph André Guéguen Hall)",
} as const;

/** ค่าตายตัวในฟอร์ม (ไม่ใช่ Master data — Q26) */
export const STATIC_OPTIONS = {
  positions: [
    "Owner, CEO, C-Level",
    "Manager, Department head",
    "Employee, officer",
    "Freelance, Seft-employee",
    "other",
  ],
  companySizes: [
    "1-10 คน",
    "11-50 คน",
    "51-200 คน",
    "201-500 คน",
    "501-1,000 คน",
    "1,000 คนขึ้นไป",
  ],
  businessNeeds: ["นักลงทุน", "พาร์ทเนอร์", "ลูกค้า", "ซัพพลายเออร์", "ที่ปรึกษา"],
  rejectionReasons: [
    "ยอดชำระเงินไม่ตรงตามที่กำหนด",
    "หลักฐานการชำระเงินไม่ชัดเจน",
    "บัญชีผู้รับเงินไม่ถูกต้อง",
    "เหตุผลอื่น ๆ",
  ],
} as const;

export interface EventDoc {
  name: string;
  tagline: string;
  date: string;
  time: string;
  venue: string;
  isActive: boolean;
}

export interface PackageDoc {
  name: string;
  pricePerTicket: number;
  totalTickets: number;
  soldCount: number; // ตัดตอน client กด "ยืนยันการชำระเงิน" / คืนตอนปฏิเสธหรือยกเลิก
  benefits: Array<{ text: string; bold: boolean }>; // >= 2 รายการ (Q24b bold = ไฮไลต์หน้า Client)
  isRecommended: boolean; // ได้ 1 แพ็กเกจเท่านั้น (Q25b)
  saleStatus: "เปิดขาย" | "ปิดการขาย"; // Q25a
  isActive: boolean; // ปิดการใช้งาน → ไม่แสดงหน้า Client (Q27)
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TicketHolder {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  graduationYear: number; // ทุกปี พ.ศ. (Q26g)
  ticketNumber?: string; // ออกเมื่อแอดมินอนุมัติ
}

export interface OrderDoc {
  orderNumber: string; // ระบบรันเมื่อยืนยันคำสั่งซื้อ
  status: OrderStatus;
  /** ผู้สั่งซื้อ/ผู้ติดต่อ = ชุดข้อมูลเดียวกัน ซิงก์ 2 ทาง (Q3, Q5) */
  buyer: { firstName: string; lastName: string; email: string; phone: string };
  /** ถ้าไม่เลือกผู้ถือตั๋วเป็นผู้สั่งซื้อ → กรอกแยกได้ (Q4) */
  ticketHolderAsBuyerRef?: string;
  items: Array<{ packageId: string; packageName: string; quantity: number; unitPrice: number }>;
  ticketHolders: TicketHolder[];
  totalAmount: number;
  paymentDeadlineAt?: unknown; // 30 นาทีนับจากกดเข้าหน้าชำระเงิน (Q10)
  resubmitDeadlineAt?: unknown; // 48 ชม. หลังปฏิเสธ
  proofResubmitWindowEndsAt?: unknown; // 30 นาทีหลังกดส่งหลักฐานใหม่
  rejectionReason?: string;
  quotaDeducted?: boolean; // ตัดแล้วตอนกด "ยืนยันการชำระเงิน" (ป้องกันตัดซ้ำ)
  quotaReturned?: boolean; // คืนแล้วตอนปฏิเสธ/ยกเลิก (ป้องกันคืนซ้ำ)
  approvedAt?: unknown; // = วันออกตั๋ว (Admin C23)
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentProofDoc {
  orderId: string;
  orderNumber: string;
  fileUrl: string;
  fileName: string;
  mimeType: "image/jpeg" | "image/png" | "application/pdf";
  sizeBytes: number; // <= 5 MB
  uploadedAt: unknown; // เก็บประวัติทุกครั้ง (Q9)
  reviewResult?: "อนุมัติ" | "ปฏิเสธ";
  reviewReason?: string;
}

export interface BusinessProfileDoc {
  ticketNumber: string;
  /** ชื่อ/นามสกุล/Email/เบอร์โทร ดึงจากผู้ถือตั๋ว แก้ไม่ได้ (E18.1) */
  holderSnapshot: { firstName: string; lastName: string; email: string; phone: string };
  lineId?: string;
  otherContact?: string;
  businessName: string; // "ชื่อธุรกิจ/แบนด์" (Q12)
  positionGroup: (typeof STATIC_OPTIONS.positions)[number];
  businessCategory: string; // จาก Master data "ประเภทธุรกิจ" 9 หมวด
  companySize: (typeof STATIC_OPTIONS.companySizes)[number];
  website?: string;
  bio?: string;
  interestedCategories: string[]; // สูงสุด 3 หมวด (Q14)
  interestedOther?: string; // ข้อความที่ผู้ใช้กรอกเพิ่มเติมเมื่อเลือกตัวเลือก "อื่น ๆ" ในธุรกิจที่สนใจ
  businessNeed: (typeof STATIC_OPTIONS.businessNeeds)[number]; // 1 อย่าง (Q13)
  matchStatus: MatchStatus;
  matchedWithTicketNumbers?: string[]; // สูงสุด 3 บัญชี (Q18a)
  matchedAt?: unknown;
  submittedAt?: unknown;
}

export interface MasterDataDoc {
  topic: string; // "ประเภทธุรกิจ" (หัวข้อเดียว — Q26)
  options: Array<{ label: string; isActive: boolean }>;
  isActive: boolean;
  updatedAt?: unknown;
}

export interface AdminDoc {
  email: string;
  displayName: string;
  role: "admin";
  isActive: boolean;
}

/* =========================================================
   ชนิดข้อมูลสำหรับ Prototype (localStorage-backed state)
   ========================================================= */

export interface PackageRecord extends PackageDoc {
  id: string;
}

export interface OrderRecord extends OrderDoc {
  id: string;
  createdAtMs: number;
  updatedAtMs: number;
  paymentDeadlineAtMs?: number;
  resubmitDeadlineAtMs?: number;
  proofResubmitWindowEndsAtMs?: number;
  approvedAtMs?: number;
  /** จำนวนครั้งที่อัปโหลดหลักฐาน (เก็บประวัติทุกครั้ง — Q9) */
  submittedPaymentConfirmed?: boolean;
}

export interface PaymentProofRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  fileName: string;
  mimeType: "image/jpeg" | "image/png" | "application/pdf";
  sizeBytes: number;
  previewUrl?: string;
  uploadedAtMs: number;
  reviewResult?: "อนุมัติ" | "ปฏิเสธ";
  reviewReason?: string;
}

export interface BusinessProfileRecord extends BusinessProfileDoc {
  id: string;
  submittedAtMs: number;
  matchedAtMs?: number;
}

/** ตัวเลือก "อื่น ๆ" ใน Master data (ข้อความแก้ไขได้ — จับแบบผ่อนคลาย) */
export const isOtherOption = (label: string) => label.replace(/\s+/g, "").startsWith("อื่น");

/** ป้ายแสดงผลของแต่ละหมวดธุรกิจที่สนใจ — แนบข้อความกรอกเองเมื่อเป็นตัวเลือก "อื่น ๆ" */
export function formatInterestLabel(category: string, interestedOther?: string): string {
  const otherText = interestedOther?.trim();
  return isOtherOption(category) && otherText ? `${category}: ${otherText}` : category;
}

/** รายการธุรกิจที่สนใจพร้อมข้อความ "อื่น ๆ" สำหรับนำไปแสดงผลต่อ */
export function formatInterestedCategories(
  categories: string[],
  interestedOther?: string,
): string[] {
  return categories.map((c) => formatInterestLabel(c, interestedOther));
}

export interface EmailLogRecord {
  id: string;
  type: "ชำระเงินสำเร็จ" | "ชำระเงินไม่ผ่าน" | "ผลการจับคู่ทางธุรกิจ";
  to: string[];
  subject: string;
  body: string;
  sentAtMs: number;
  /** ข้อมูลสำหรับแสดงตัวอย่างอีเมลผลตรวจชำระเงินตามดีไซน์ (Figma 435:5851) */
  meta?: PaymentEmailMeta;
}

/** โครงข้อมูลอีเมลแจ้งผลตรวจสอบการชำระเงิน — ผ่าน/ไม่ผ่านใช้ร่วมกัน (reason/resubmit = ฝั่งไม่ผ่าน) */
export interface PaymentEmailMeta {
  orderNumber: string;
  buyerName: string;
  /** วันที่และเวลาสั่งซื้อ เช่น "26 พ.ย. 2569 | 13:00 น." */
  orderDateTime: string;
  buyerEmail: string;
  buyerPhone: string;
  participantCount: number;
  totalAmount: number;
  /** วันเวลาที่แอดมินตรวจเสร็จ (ใช้ในย่อหน้าแจ้งผล) */
  reviewedAtText: string;
  /** เหตุผลที่ไม่ผ่าน (1 ใน 4 ข้อ) — เฉพาะอีเมลไม่ผ่าน */
  reason?: string;
  /** กำหนดส่งหลักฐานใหม่ 48 ชม. — เฉพาะอีเมลไม่ผ่าน */
  resubmitDeadlineText?: string;
  holders: Array<{
    ticketNumber?: string; // ไม่ฝังในอีเมลไม่ผ่าน
    name: string;
    email: string;
    packageName: string;
    price: number;
  }>;
}

export interface AppState {
  event: EventDoc;
  packages: PackageRecord[];
  masterCategories: MasterDataDoc;
  orders: OrderRecord[];
  proofs: PaymentProofRecord[];
  businessProfiles: BusinessProfileRecord[];
  emailLogs: EmailLogRecord[];
  adminLoggedIn: boolean;
  seq: number;
}
