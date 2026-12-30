"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { EXTRA_SEED_ORDER_IDS, createSeedState } from "@/lib/seed";
import { fmtShortDateTime, fmtThaiLong, randomCode } from "@/lib/format";
import {
  MATCH_STATUS,
  ORDER_STATUS,
  STATIC_OPTIONS,
  isOtherOption,
  type AppState,
  type BusinessProfileDoc,
  type BusinessProfileRecord,
  type EmailLogRecord,
  type OrderRecord,
  type PackageRecord,
  type PaymentEmailMeta,
  type PaymentProofRecord,
  type TicketHolder,
} from "@/lib/schema";

// v2: เลขคำสั่งซื้อ/เลขตั๋วเปลี่ยนเป็นรหัสสุ่ม 10 ตัว → force โหลด seed ชุดใหม่
// v3: รูปหลักฐานการชำระเงินตัวอย่างชี้ไปที่ /slip-demo.png → force โหลด seed ชุดใหม่
// v4: เพิ่มคำสั่งซื้อชำระเงินสำเร็จตั๋ว STANDARD (MFT7M3Q9XR) ที่ยังไม่กรอกข้อมูลธุรกิจ → force โหลด seed ชุดใหม่
const STORAGE_KEY = "pcharlie-prototype-state-v4";

/** จับคู่ผู้ถือตั๋วกับแพ็กเกจตามลำดับ items ของคำสั่งซื้อ → แถวตารางอีเมลผลตรวจ */
function buildEmailHolders(o: OrderRecord): PaymentEmailMeta["holders"] {
  const rows: PaymentEmailMeta["holders"] = [];
  let idx = 0;
  for (const it of o.items) {
    for (let n = 0; n < it.quantity && idx < o.ticketHolders.length; n++, idx++) {
      const h = o.ticketHolders[idx];
      rows.push({
        ticketNumber: h.ticketNumber,
        name: `${h.firstName} ${h.lastName}`,
        email: h.email,
        packageName: it.packageName,
        price: it.unitPrice,
      });
    }
  }
  // เผื่อผู้ถือตั๋วที่เกินจำนวน items (กันตารางขาด)
  for (; idx < o.ticketHolders.length; idx++) {
    const h = o.ticketHolders[idx];
    rows.push({
      ticketNumber: h.ticketNumber,
      name: `${h.firstName} ${h.lastName}`,
      email: h.email,
      packageName: "—",
      price: 0,
    });
  }
  return rows;
}

function loadState(): AppState {
  if (typeof window === "undefined") return createSeedState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed.packages && parsed.orders && parsed.masterCategories) {
        // เติมเฉพาะออเดอร์ตัวอย่างเสริม 9 รายการ (และ proof ของออเดอร์ที่เติม) ที่ยังไม่มีในเครื่องเข้า state เดิม
        // ใช้ id เป็นตัวเทียบ จึงไม่เขียนทับข้อมูลเดิมที่ผู้ใช้ทดสอบแก้ไว้ และรีโหลดซ้ำกี่ครั้งก็ไม่เพิ่มซ้ำ (idempotent)
        const seedState = createSeedState();
        const missingOrders = seedState.orders.filter(
          (o) =>
            EXTRA_SEED_ORDER_IDS.includes(o.id) &&
            !parsed.orders.some((existing) => existing.id === o.id),
        );
        if (missingOrders.length === 0) return parsed;

        const missingOrderIds = new Set(missingOrders.map((o) => o.id));
        const currentProofs = Array.isArray(parsed.proofs) ? parsed.proofs : [];
        const missingProofs = seedState.proofs.filter(
          (p) =>
            missingOrderIds.has(p.orderId) &&
            !currentProofs.some((existing) => existing.id === p.id),
        );
        return {
          ...parsed,
          orders: [...parsed.orders, ...missingOrders],
          proofs: [...currentProofs, ...missingProofs],
        };
      }
    }
  } catch {
    /* ignore corrupted storage */
  }
  return createSeedState();
}

function returnQuotaInPlace(state: AppState, order: OrderRecord) {
  if (!order.quotaDeducted || order.quotaReturned) return;
  state.packages = state.packages.map((p) => {
    const item = order.items.find((i) => i.packageId === p.id);
    return item ? { ...p, soldCount: Math.max(0, p.soldCount - item.quantity) } : p;
  });
  order.quotaReturned = true;
}

function deductQuotaInPlace(state: AppState, order: OrderRecord) {
  state.packages = state.packages.map((p) => {
    const item = order.items.find((i) => i.packageId === p.id);
    return item ? { ...p, soldCount: p.soldCount + item.quantity } : p;
  });
  order.quotaDeducted = true;
  order.quotaReturned = false;
}

export interface CreateOrderInput {
  buyer: OrderRecord["buyer"];
  ticketHolders: TicketHolder[];
  items: Array<{ packageId: string; quantity: number }>;
}

export interface NewPackageInput {
  name: string;
  pricePerTicket: number;
  totalTickets: number;
  benefits: Array<{ text: string; bold: boolean }>;
  isRecommended: boolean;
  saleStatus: "เปิดขาย" | "ปิดการขาย";
}

export interface NewBusinessProfileInput {
  ticketNumber: string;
  lineId?: string;
  otherContact?: string;
  businessName: string;
  positionGroup: BusinessProfileDoc["positionGroup"];
  businessCategory: string;
  companySize: BusinessProfileDoc["companySize"];
  website?: string;
  bio?: string;
  interestedCategories: string[];
  interestedOther?: string;
  businessNeed: BusinessProfileDoc["businessNeed"];
}

interface Actions {
  resetDemo: () => void;
  adminLogin: (password: string) => boolean;
  adminLogout: () => void;
  createOrder: (input: CreateOrderInput) => OrderRecord;
  updateOrder: (orderId: string, patch: Partial<OrderRecord>) => void;
  startPaymentTimer: (orderId: string) => void;
  submitProof: (orderId: string, file: File) => Promise<string | null>;
  approvePayment: (orderId: string) => void;
  rejectPayment: (orderId: string, reason: string) => void;
  cancelOrder: (orderId: string) => void;
  expireOrderNow: (orderId: string) => void;
  submitBusinessProfile: (input: NewBusinessProfileInput) => BusinessProfileRecord;
  confirmMatch: (requesterId: string, candidateIds: string[]) => void;
  savePackage: (pkg: NewPackageInput, editId?: string) => string | null;
  togglePackageActive: (id: string) => void;
  togglePackageSaleStatus: (id: string) => void;
  toggleMasterTopicActive: () => void;
  toggleMasterCategoryActive: (label: string) => void;
  addMasterCategory: (label: string) => string | null;
  removeMasterCategory: (label: string) => void;
}

const StoreContext = createContext<{ state: AppState; actions: Actions; now: number } | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(loadState);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* quota exceeded — เก็บเฉพาะใน memory */
    }
  }, [state]);

  // นาฬิกา 1 วินาทีสำหรับ Countdown + ตรวจหมดเวลาอัตโนมัติ (Q10)
  useEffect(() => {
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      setState((prev) => {
        let changed = false;
        const next: AppState = { ...prev, orders: prev.orders.map((o) => ({ ...o })) };
        for (const o of next.orders) {
          if (o.status === ORDER_STATUS.AWAITING_PAYMENT && o.paymentDeadlineAtMs && t >= o.paymentDeadlineAtMs) {
            returnQuotaInPlace(next, o);
            o.status = ORDER_STATUS.CANCELLED;
            o.updatedAtMs = t;
            changed = true;
          } else if (
            o.status === ORDER_STATUS.PAYMENT_REJECTED &&
            o.resubmitDeadlineAtMs &&
            t >= o.resubmitDeadlineAtMs
          ) {
            returnQuotaInPlace(next, o);
            o.status = ORDER_STATUS.CANCELLED;
            o.updatedAtMs = t;
            changed = true;
          } else if (
            o.status === ORDER_STATUS.PAYMENT_REVIEW &&
            o.proofResubmitWindowEndsAtMs &&
            t >= o.proofResubmitWindowEndsAtMs
          ) {
            returnQuotaInPlace(next, o);
            o.status = ORDER_STATUS.CANCELLED;
            o.updatedAtMs = t;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const pushEmail = useCallback((s: AppState, mail: Omit<EmailLogRecord, "id" | "sentAtMs">) => {
    s.emailLogs = [
      { ...mail, id: `mail-${++s.seq}`, sentAtMs: Date.now() },
      ...s.emailLogs,
    ];
  }, []);

  const actions = useMemo<Actions>(() => {
    const mutate = (fn: (draft: AppState) => void) =>
      setState((prev) => {
        const draft: AppState = {
          ...prev,
          packages: prev.packages.map((p) => ({ ...p, benefits: p.benefits.map((b) => ({ ...b })) })),
          orders: prev.orders.map((o) => ({ ...o })),
          proofs: prev.proofs.map((p) => ({ ...p })),
          businessProfiles: prev.businessProfiles.map((p) => ({ ...p })),
          emailLogs: [...prev.emailLogs],
          masterCategories: {
            ...prev.masterCategories,
            options: prev.masterCategories.options.map((o) => ({ ...o })),
          },
        };
        fn(draft);
        return draft;
      });

    return {
      resetDemo: () => setState(createSeedState()),

      adminLogin: (password) => {
        const ok = password.trim().length > 0; // Prototype: รหัสอะไรก็ได้ที่ไม่ว่าง
        if (ok) setState((s) => ({ ...s, adminLoggedIn: true }));
        return ok;
      },
      adminLogout: () => setState((s) => ({ ...s, adminLoggedIn: false })),

      createOrder: (input) => {
        const created: OrderRecord = {
          id: "",
          orderNumber: "",
          status: ORDER_STATUS.AWAITING_PAYMENT,
          buyer: input.buyer,
          ticketHolders: input.ticketHolders,
          items: [],
          totalAmount: 0,
          quotaDeducted: false,
          quotaReturned: false,
          createdAtMs: Date.now(),
          updatedAtMs: Date.now(),
        };
        mutate((s) => {
          s.seq += 1;
          created.id = `ord-${s.seq}`;
          // เลขที่คำสั่งซื้อสุ่ม 10 ตัว (ไม่ซ้ำกับคำสั่งซื้อเดิม)
          let code = randomCode();
          while (s.orders.some((o) => o.orderNumber === code)) code = randomCode();
          created.orderNumber = code;
          created.items = input.items.map((i) => {
            const pkg = s.packages.find((p) => p.id === i.packageId)!;
            return { packageId: pkg.id, packageName: pkg.name, quantity: i.quantity, unitPrice: pkg.pricePerTicket };
          });
          created.totalAmount = created.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
          s.orders = [created, ...s.orders];
        });
        return created;
      },

      updateOrder: (orderId, patch) =>
        mutate((s) => {
          const o = s.orders.find((x) => x.id === orderId);
          if (!o || o.status !== ORDER_STATUS.AWAITING_PAYMENT) return;
          Object.assign(o, patch, { updatedAtMs: Date.now() });
        }),

      startPaymentTimer: (orderId) =>
        mutate((s) => {
          const o = s.orders.find((x) => x.id === orderId);
          if (!o || o.status !== ORDER_STATUS.AWAITING_PAYMENT || o.paymentDeadlineAtMs) return;
          o.paymentDeadlineAtMs = Date.now() + 30 * 60 * 1000;
        }),

      submitProof: async (orderId, file) => {
        if (file.size > 5 * 1024 * 1024) return "ไฟล์ต้องมีขนาดไม่เกิน 5 MB";
        if (!["image/jpeg", "image/png", "application/pdf"].includes(file.type)) {
          return "รองรับเฉพาะ JPG, PNG, PDF";
        }
        let previewUrl: string | undefined;
        if (file.size <= 900 * 1024 && file.type.startsWith("image/")) {
          previewUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => resolve("");
            reader.readAsDataURL(file);
          });
        }
        let err: string | null = null;
        mutate((s) => {
          const o = s.orders.find((x) => x.id === orderId);
          if (!o) {
            err = "ไม่พบคำสั่งซื้อ";
            return;
          }
          const isResubmit = o.status === ORDER_STATUS.PAYMENT_REJECTED;
          if (!isResubmit && o.status !== ORDER_STATUS.AWAITING_PAYMENT) {
            err = "สถานะคำสั่งซื้อไม่อนุญาตให้ส่งหลักฐาน";
            return;
          }
          if (isResubmit && o.resubmitDeadlineAtMs && Date.now() > o.resubmitDeadlineAtMs) {
            err = "พ้นกำหนด 48 ชม. ในการส่งหลักฐานใหม่";
            return;
          }
          // ตรวจโควต้าก่อนตัด
          for (const item of o.items) {
            const pkg = s.packages.find((p) => p.id === item.packageId);
            if (!pkg || pkg.totalTickets - pkg.soldCount < item.quantity) {
              err = `ตั๋ว ${item.packageName} คงเหลือไม่เพียงพอ`;
              return;
            }
          }
          if (!o.quotaDeducted || o.quotaReturned) deductQuotaInPlace(s, o);
          o.status = ORDER_STATUS.PAYMENT_REVIEW;
          o.paymentDeadlineAtMs = undefined;
          o.proofResubmitWindowEndsAtMs = isResubmit ? Date.now() + 30 * 60 * 1000 : undefined;
          o.updatedAtMs = Date.now();
          s.proofs = [
            {
              id: `pf-${++s.seq}`,
              orderId,
              orderNumber: o.orderNumber,
              fileName: file.name,
              mimeType: file.type as PaymentProofRecord["mimeType"],
              sizeBytes: file.size,
              previewUrl,
              uploadedAtMs: Date.now(),
            },
            ...s.proofs,
          ];
        });
        return err;
      },

      approvePayment: (orderId) =>
        mutate((s) => {
          const o = s.orders.find((x) => x.id === orderId);
          if (!o || o.status !== ORDER_STATUS.PAYMENT_REVIEW) return;
          // เลขที่ตั๋วสุ่ม 10 ตัว — ไม่ซ้ำกับตั๋วใบอื่นในระบบ
          const used = new Set(
            s.orders.flatMap((x) => x.ticketHolders.map((t) => t.ticketNumber).filter((t): t is string => Boolean(t))),
          );
          o.ticketHolders = o.ticketHolders.map((h) => {
            let code = randomCode();
            while (used.has(code)) code = randomCode();
            used.add(code);
            return { ...h, ticketNumber: code };
          });
          o.status = ORDER_STATUS.PAYMENT_APPROVED;
          o.approvedAtMs = Date.now();
          o.updatedAtMs = Date.now();
          const proof = s.proofs.find((p) => p.orderId === orderId);
          if (proof) proof.reviewResult = "อนุมัติ";
          const ticketList = o.ticketHolders
            .map((h) => `- ${h.ticketNumber}: ${h.firstName} ${h.lastName} (${h.email})`)
            .join("\n");
          pushEmail(s, {
            type: "ชำระเงินสำเร็จ",
            to: [o.buyer.email],
            subject: `แจ้งผลตรวจสอบหลักฐานการชำระเงินผ่าน — คำสั่งซื้อ ${o.orderNumber}`,
            body: `เรียน ${o.buyer.firstName} ${o.buyer.lastName}\n\nผลการตรวจสอบหลักฐานการชำระเงินคำสั่งซื้อ ${o.orderNumber} ผ่านแล้ว\nยอดชำระทั้งหมด: ${o.totalAmount.toLocaleString("th-TH")} บาท\n\nเลขที่ตั๋วเข้างานและรายละเอียดตั๋วแต่ละใบ:\n${ticketList}\n\nนำเลขที่ตั๋วไปตรวจสอบข้อมูลตั๋วและใช้งาน Business Matching ได้`,
            meta: {
              orderNumber: o.orderNumber,
              buyerName: `${o.buyer.firstName} ${o.buyer.lastName}`,
              orderDateTime: fmtShortDateTime(o.createdAtMs),
              buyerEmail: o.buyer.email,
              buyerPhone: o.buyer.phone,
              participantCount: o.ticketHolders.length,
              totalAmount: o.totalAmount,
              reviewedAtText: fmtThaiLong(Date.now()),
              holders: buildEmailHolders(o),
            },
          });
        }),

      rejectPayment: (orderId, reason) =>
        mutate((s) => {
          const o = s.orders.find((x) => x.id === orderId);
          if (!o || o.status !== ORDER_STATUS.PAYMENT_REVIEW || !reason) return;
          returnQuotaInPlace(s, o); // คืนโควต้าทันที
          o.status = ORDER_STATUS.PAYMENT_REJECTED;
          o.rejectionReason = reason;
          o.resubmitDeadlineAtMs = Date.now() + 48 * 60 * 60 * 1000;
          o.updatedAtMs = Date.now();
          const proof = s.proofs.find((p) => p.orderId === orderId);
          if (proof) {
            proof.reviewResult = "ปฏิเสธ";
            proof.reviewReason = reason;
          }
          pushEmail(s, {
            type: "ชำระเงินไม่ผ่าน",
            to: [o.buyer.email],
            subject: `แจ้งผลตรวจสอบหลักฐานการชำระเงินไม่ผ่าน — คำสั่งซื้อ ${o.orderNumber}`,
            body: `เรียน ${o.buyer.firstName} ${o.buyer.lastName}\n\nผลการตรวจสอบหลักฐานการชำระเงินคำสั่งซื้อ ${o.orderNumber} ไม่ผ่าน\nเหตุผล: ${reason}\nยอดชำระทั้งหมด: ${o.totalAmount.toLocaleString("th-TH")} บาท\n\n(ไม่แสดงเลขที่ตั๋วและรายละเอียดตั๋วแต่ละใบ)\nคุณสามารถอัปโหลดหลักฐานการชำระเงินอีกครั้งได้ภายใน 48 ชั่วโมง มิฉะนั้นคำสั่งซื้อจะถูกเปลี่ยนเป็น "ยกเลิกคำสั่งซื้อ" ทันที`,
            meta: {
              orderNumber: o.orderNumber,
              buyerName: `${o.buyer.firstName} ${o.buyer.lastName}`,
              orderDateTime: fmtShortDateTime(o.createdAtMs),
              buyerEmail: o.buyer.email,
              buyerPhone: o.buyer.phone,
              participantCount: o.ticketHolders.length,
              totalAmount: o.totalAmount,
              reviewedAtText: fmtThaiLong(Date.now()),
              reason,
              resubmitDeadlineText: o.resubmitDeadlineAtMs ? fmtThaiLong(o.resubmitDeadlineAtMs) : undefined,
              // ฝั่งไม่ผ่าน: ไม่แนบเลขที่ตั่วตามกฏ Q31a
              holders: buildEmailHolders(o).map(({ ticketNumber: _t, ...rest }) => rest),
            },
          });
        }),

      cancelOrder: (orderId) =>
        mutate((s) => {
          const o = s.orders.find((x) => x.id === orderId);
          if (!o || o.status === ORDER_STATUS.CANCELLED || o.status === ORDER_STATUS.PAYMENT_APPROVED) return;
          returnQuotaInPlace(s, o);
          o.status = ORDER_STATUS.CANCELLED;
          o.updatedAtMs = Date.now();
        }),

      expireOrderNow: (orderId) =>
        mutate((s) => {
          const o = s.orders.find((x) => x.id === orderId);
          if (!o || o.status === ORDER_STATUS.PAYMENT_APPROVED || o.status === ORDER_STATUS.CANCELLED) return;
          returnQuotaInPlace(s, o);
          o.status = ORDER_STATUS.CANCELLED;
          o.updatedAtMs = Date.now();
        }),

      submitBusinessProfile: (input) => {
        // ป้องกันการส่งข้อมูลที่ไม่ครบจากทุกช่องทาง (ไม่เฉพาะหน้าฟอร์ม)
        const missing: string[] = [];
        if (!input.positionGroup?.trim()) missing.push("ตำแหน่ง / บทบาท");
        if (!input.businessName?.trim()) missing.push("ชื่อธุรกิจ / แบรนด์");
        if (!input.businessCategory?.trim()) missing.push("ประเภทธุรกิจ");
        if (!input.companySize?.trim()) missing.push("ขนาดบริษัท");
        if (!input.interestedCategories?.length) missing.push("ธุรกิจที่สนใจ");
        if (!input.businessNeed?.trim()) missing.push("ความต้องการทางธุรกิจ");
        const hasOtherInterest = (input.interestedCategories ?? []).some(isOtherOption);
        if (hasOtherInterest && !input.interestedOther?.trim()) missing.push("ธุรกิจที่สนใจอื่น ๆ");
        if (missing.length > 0) {
          throw new Error(`กรุณากรอกช่องบังคับ (*) ให้ครบ ยังขาด: ${missing.join(", ")}`);
        }

        const created: BusinessProfileRecord = {
          ...input,
          businessName: input.businessName.trim(),
          interestedOther: hasOtherInterest ? input.interestedOther?.trim() : undefined,
          id: "",
          holderSnapshot: { firstName: "", lastName: "", email: "", phone: "" },
          matchStatus: MATCH_STATUS.PENDING,
          submittedAtMs: Date.now(),
        };
        mutate((s) => {
          s.seq += 1;
          created.id = `bp-${s.seq}`;
          const order = s.orders.find((o) =>
            o.ticketHolders.some((h) => h.ticketNumber === input.ticketNumber),
          );
          const holder = order?.ticketHolders.find((h) => h.ticketNumber === input.ticketNumber);
          if (holder) {
            created.holderSnapshot = {
              firstName: holder.firstName,
              lastName: holder.lastName,
              email: holder.email,
              phone: holder.phone,
            };
          }
          s.businessProfiles = [created, ...s.businessProfiles];
        });
        return created;
      },

      confirmMatch: (requesterId, candidateIds) =>
        mutate((s) => {
          const requester = s.businessProfiles.find((p) => p.id === requesterId);
          if (!requester || requester.matchStatus !== MATCH_STATUS.PENDING || candidateIds.length === 0) return;
          const picked = candidateIds
            .slice(0, 3)
            .map((id) => s.businessProfiles.find((p) => p.id === id))
            .filter((p): p is BusinessProfileRecord => Boolean(p));
          if (picked.length === 0) return;
          const t = Date.now();
          const nums = picked.map((p) => p.ticketNumber);
          requester.matchStatus = MATCH_STATUS.MATCHED;
          requester.matchedWithTicketNumbers = nums;
          requester.matchedAtMs = t;
          for (const p of picked) {
            p.matchStatus = MATCH_STATUS.MATCHED;
            p.matchedWithTicketNumbers = [requester.ticketNumber];
            p.matchedAtMs = t;
          }
          pushEmail(s, {
            type: "ผลการจับคู่ทางธุรกิจ",
            to: [requester.holderSnapshot.email, ...picked.map((p) => p.holderSnapshot.email)],
            subject: `แจ้งผลการจับคู่โปรไฟล์ทางธุรกิจ — ตั๋ว ${requester.ticketNumber}`,
            body: `ระบบยืนยันการจับคู่ทางธุรกิจเรียบร้อยแล้ว (วันที่ยืนยัน ${new Date(t).toLocaleString("th-TH")})\n\nรายละเอียดตั๋วของผู้ขอจับคู่: ${requester.ticketNumber} — ${requester.businessName}\nโปรไฟล์ธุรกิจที่จับคู่ได้:\n${picked
              .map((p) => `- ${p.ticketNumber} | ${p.businessName} | ${p.businessCategory} | ${p.businessNeed} | ${p.holderSnapshot.firstName} ${p.holderSnapshot.lastName} (${p.holderSnapshot.email})`)
              .join("\n")}`,
          });
        }),

      savePackage: (input, editId) => {
        let err: string | null = null;
        mutate((s) => {
          const validBenefits = input.benefits.filter((b) => b.text.trim());
          if (validBenefits.length < 2) {
            err = "ต้องกรอกสิทธิ์ที่จะได้รับอย่างน้อย 2 รายการ";
            return;
          }
          let targetId = editId;
          if (editId) {
            const pkg = s.packages.find((p) => p.id === editId);
            if (!pkg || pkg.isActive) {
              err = "แก้ไขได้เฉพาะแพ็กเกจที่ปิดการใช้งานเท่านั้น";
              return;
            }
            Object.assign(pkg, { ...input, benefits: validBenefits, isActive: true });
          } else {
            targetId = `pkg-${++s.seq}`;
            const newPkg: PackageRecord = {
              id: targetId,
              ...input,
              soldCount: 0,
              benefits: validBenefits,
              isActive: true,
            };
            s.packages = [...s.packages, newPkg];
          }
          if (input.isRecommended && targetId) {
            s.packages = s.packages.map((p) => ({ ...p, isRecommended: p.id === targetId }));
          }
        });
        return err;
      },

      togglePackageActive: (id) =>
        mutate((s) => {
          s.packages = s.packages.map((p) => (p.id === id ? { ...p, isActive: !p.isActive } : p));
        }),
      togglePackageSaleStatus: (id) =>
        mutate((s) => {
          s.packages = s.packages.map((p) =>
            p.id === id
              ? { ...p, saleStatus: p.saleStatus === "เปิดขาย" ? "ปิดการขาย" : "เปิดขาย" }
              : p,
          );
        }),

      toggleMasterTopicActive: () =>
        mutate((s) => {
          s.masterCategories.isActive = !s.masterCategories.isActive;
        }),
      toggleMasterCategoryActive: (label) =>
        mutate((s) => {
          s.masterCategories.options = s.masterCategories.options.map((o) =>
            o.label === label ? { ...o, isActive: !o.isActive } : o,
          );
        }),
      addMasterCategory: (label) => {
        let err: string | null = null;
        mutate((s) => {
          if (!label.trim()) {
            err = "กรุณาระบุชื่อตัวเลือก";
            return;
          }
          if (s.masterCategories.options.some((o) => o.label === label.trim())) {
            err = "มีตัวเลือกนี้อยู่แล้ว";
            return;
          }
          s.masterCategories.options = [...s.masterCategories.options, { label: label.trim(), isActive: true }];
        });
        return err;
      },
      removeMasterCategory: (label) =>
        mutate((s) => {
          s.masterCategories.options = s.masterCategories.options.filter((o) => o.label !== label);
        }),
    };
  }, [pushEmail]);

  return (
    <StoreContext.Provider value={{ state, actions, now }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useApp ต้องอยู่ภายใน StoreProvider");
  return ctx;
}

export const REJECTION_REASONS = STATIC_OPTIONS.rejectionReasons;
