import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
  type Firestore,
} from "firebase/firestore";
import { getDb } from "@/lib/firebase";
import { randomCode } from "@/lib/format";
import {
  COLLECTIONS,
  MATCH_STATUS,
  ORDER_STATUS,
  type BusinessProfileDoc,
  type OrderDoc,
  type OrderStatus,
  type PackageDoc,
} from "@/lib/schema";

const db = (): Firestore => getDb();

/** หน้าแรก Client: แสดงแพ็กเกจที่เปิดใช้งานและเปิดขาย */
export async function getActivePackages(): Promise<Array<PackageDoc & { id: string }>> {
  const snap = await getDocs(
    query(collection(db(), COLLECTIONS.packages), where("isActive", "==", true)),
  );
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as PackageDoc) }))
    .filter((p) => p.saleStatus === "เปิดขาย");
}

/** ตรวจสอบ Master data "ประเภทธุรกิจ" (หัวข้อเดียว — Q26) */
export async function getBusinessCategories(): Promise<string[]> {
  const snap = await getDocs(collection(db(), COLLECTIONS.masterData));
  const active = snap.docs
    .map((d) => d.data())
    .find((d) => d.topic === "ประเภทธุรกิจ" && d.isActive !== false);
  return (
    (active?.options as Array<{ label: string; isActive: boolean }> | undefined)
      ?.filter((o) => o.isActive !== false)
      .map((o) => o.label) ?? []
  );
}

/** ตรวจสอบสถานะคำสั่งซื้อด้วย เลขที่คำสั่งซื้อ + เบอร์โทรผู้สั่งซื้อ */
export async function lookupOrder(
  orderNumber: string,
  buyerPhone: string,
): Promise<(OrderDoc & { id: string }) | null> {
  const snap = await getDocs(
    query(collection(db(), COLLECTIONS.orders), where("orderNumber", "==", orderNumber)),
  );
  const hit = snap.docs.find((d) => (d.data() as OrderDoc).buyer.phone === buyerPhone);
  return hit ? { id: hit.id, ...(hit.data() as OrderDoc) } : null;
}

export interface SubmitProofInput {
  orderId: string;
  fileUrl: string;
  fileName: string;
  mimeType: "image/jpeg" | "image/png" | "application/pdf";
  sizeBytes: number;
}

/**
 * Client กด "ยืนยันการชำระเงิน"
 * - ตรวจไฟล์ ≤ 5MB
 * - ตัดโควต้าทุกแพ็กเกจในคำสั่งซื้อ (ป้องกันตัดซ้ำ/quotaDeducted)
 * - เปลี่ยนสถานะเป็น "ตรวจสอบการชำระเงิน" + เก็บประวัติหลักฐานทุกครั้ง (Q9)
 */
export async function submitPaymentProof(input: SubmitProofInput): Promise<string> {
  if (input.sizeBytes > 5 * 1024 * 1024) throw new Error("ไฟล์ต้องมีขนาดไม่เกิน 5 MB");
  if (!["image/jpeg", "image/png", "application/pdf"].includes(input.mimeType)) {
    throw new Error("รองรับเฉพาะ JPG, PNG, PDF");
  }

  return runTransaction(db(), async (tx) => {
    const orderRef = doc(db(), COLLECTIONS.orders, input.orderId);
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists()) throw new Error("ไม่พบคำสั่งซื้อ");
    const order = orderSnap.data() as OrderDoc;

    const isResubmit = order.status === ORDER_STATUS.PAYMENT_REJECTED;
    if (!isResubmit && order.status !== ORDER_STATUS.AWAITING_PAYMENT) {
      throw new Error("สถานะคำสั่งซื้อไม่อนุญาตให้ส่งหลักฐาน");
    }
    if (isResubmit && order.resubmitDeadlineAt) {
      const deadline = (order.resubmitDeadlineAt as Timestamp).toMillis();
      if (Date.now() > deadline) throw new Error("พ้นกำหนด 48 ชม. ในการส่งหลักฐานใหม่");
    }

    // ตรวจและตัดโควต้า (เฉพาะกรณีที่ยังไม่ได้ตัด หรือคืนไปแล้วตอนปฏิเสธ)
    if (!order.quotaDeducted || order.quotaReturned) {
      for (const item of order.items) {
        const pkgRef = doc(db(), COLLECTIONS.packages, item.packageId);
        const pkgSnap = await tx.get(pkgRef);
        if (!pkgSnap.exists()) throw new Error(`ไม่พบแพ็กเกจ ${item.packageId}`);
        const pkg = pkgSnap.data() as PackageDoc;
        const remaining = pkg.totalTickets - pkg.soldCount;
        if (remaining < item.quantity) {
          throw new Error(`ตั๋ว ${pkg.name} คงเหลือไม่เพียงพอ (เหลือ ${remaining} ใบ)`);
        }
        tx.update(pkgRef, { soldCount: increment(item.quantity) });
      }
    }

    tx.update(orderRef, {
      status: ORDER_STATUS.PAYMENT_REVIEW,
      quotaDeducted: true,
      quotaReturned: false,
      paymentDeadlineAt: null,
      proofResubmitWindowEndsAt: isResubmit
        ? Timestamp.fromMillis(Date.now() + 30 * 60 * 1000)
        : null,
      updatedAt: serverTimestamp(),
    });

    const proofRef = await addDoc(collection(db(), COLLECTIONS.paymentProofs), {
      orderId: input.orderId,
      orderNumber: order.orderNumber,
      fileUrl: input.fileUrl,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      uploadedAt: serverTimestamp(),
    });
    return proofRef.id;
  });
}

/** คืนโควต้าชั่วคราว (ใช้ร่วมกับ approve/reject/cancel) */
async function returnQuota(tx: Parameters<Parameters<typeof runTransaction>[1]>[0], order: OrderDoc) {
  if (!order.quotaDeducted || order.quotaReturned) return;
  for (const item of order.items) {
    const pkgRef = doc(db(), COLLECTIONS.packages, item.packageId);
    const pkgSnap = await tx.get(pkgRef);
    if (pkgSnap.exists()) {
      tx.update(pkgRef, { soldCount: increment(-item.quantity) });
    }
  }
}

/** Admin อนุมัติการชำระเงิน → ออกเลขที่ตั๋ว + วันออกตั๋ว = วันที่อนุมัติ */
export async function approvePayment(orderId: string): Promise<string[]> {
  return runTransaction(db(), async (tx) => {
    const orderRef = doc(db(), COLLECTIONS.orders, orderId);
    const snap = await tx.get(orderRef);
    if (!snap.exists()) throw new Error("ไม่พบคำสั่งซื้อ");
    const order = snap.data() as OrderDoc;
    if (order.status !== ORDER_STATUS.PAYMENT_REVIEW) {
      throw new Error("คำสั่งซื้อไม่อยู่ในสถานะรอตรวจสอบหลักฐาน");
    }

    // เลขที่ตั๋วสุ่ม 10 ตัว (เช่น MFT9H5X6BN) — ไม่ซ้ำกันภายในคำสั่งซื้อนี้
    const used = new Set<string>();
    const holders = order.ticketHolders.map((h) => {
      let code = randomCode();
      while (used.has(code)) code = randomCode();
      used.add(code);
      return { ...h, ticketNumber: code };
    });
    tx.update(orderRef, {
      status: ORDER_STATUS.PAYMENT_APPROVED,
      ticketHolders: holders,
      approvedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return holders.map((h) => h.ticketNumber!);
  });
}

/** Admin ปฏิเสธการชำระเงิน → คืนโควต้าทันที + บันทึกเหตุผล + กำหนดส่งใหม่ 48 ชม. */
export async function rejectPayment(orderId: string, reason: string): Promise<void> {
  if (!reason) throw new Error("ต้องเลือกเหตุผลการปฏิเสธ 1 ข้อ");
  await runTransaction(db(), async (tx) => {
    const orderRef = doc(db(), COLLECTIONS.orders, orderId);
    const snap = await tx.get(orderRef);
    if (!snap.exists()) throw new Error("ไม่พบคำสั่งซื้อ");
    const order = snap.data() as OrderDoc;
    if (order.status !== ORDER_STATUS.PAYMENT_REVIEW) {
      throw new Error("คำสั่งซื้อไม่อยู่ในสถานะรอตรวจสอบหลักฐาน");
    }
    await returnQuota(tx, order);
    tx.update(orderRef, {
      status: ORDER_STATUS.PAYMENT_REJECTED,
      rejectionReason: reason,
      quotaReturned: true,
      resubmitDeadlineAt: Timestamp.fromMillis(Date.now() + 48 * 60 * 60 * 1000),
      updatedAt: serverTimestamp(),
    });
  });
}

/** ระบบยกเลิกคำสั่งซื้อ (หมด 30 นาที / 48 ชม. / 30 นาทีหลังส่งใหม่) → คืนโควต้า */
export async function cancelOrder(orderId: string): Promise<void> {
  await runTransaction(db(), async (tx) => {
    const orderRef = doc(db(), COLLECTIONS.orders, orderId);
    const snap = await tx.get(orderRef);
    if (!snap.exists()) return;
    const order = snap.data() as OrderDoc;
    if (order.status === ORDER_STATUS.CANCELLED || order.status === ORDER_STATUS.PAYMENT_APPROVED) {
      return;
    }
    await returnQuota(tx, order);
    tx.update(orderRef, {
      status: ORDER_STATUS.CANCELLED,
      quotaReturned: true,
      updatedAt: serverTimestamp(),
    });
  });
}

/** คิวรอตรวจสอบหลักฐาน: เรียงนานที่สุด → ใหม่ที่สุด, ≤5 รายการ (Admin E2) */
export async function getPendingProofQueue() {
  const snap = await getDocs(
    query(
      collection(db(), COLLECTIONS.orders),
      where("status", "==", ORDER_STATUS.PAYMENT_REVIEW),
      orderBy("updatedAt", "asc"),
      limit(5),
    ),
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as OrderDoc) }));
}

/** คิวจับคู่ทางธุรกิจ: แสดงทุกบัญชีที่รอ เรียงรอนานที่สุด → ใหม่ที่สุด (Q17) */
export async function getPendingMatchQueue() {
  const snap = await getDocs(
    query(
      collection(db(), COLLECTIONS.businessProfiles),
      where("matchStatus", "==", MATCH_STATUS.PENDING),
      orderBy("submittedAt", "asc"),
      limit(5),
    ),
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as BusinessProfileDoc) }));
}

/**
 * ระบบแนะนำคู่ (Q16): AND ก่อน (ธุรกิจที่สนใจตรง + ความต้องการตรง)
 * ถ้าไม่มีค่อย OR (ตรงอย่างใดอย่างหนึ่ง), ส่งกลับไม่เกิน 3 บัญชี (Q18a)
 */
export function recommendMatchCandidates(
  target: BusinessProfileDoc,
  candidates: Array<BusinessProfileDoc & { id: string }>,
) {
  const score = (c: BusinessProfileDoc) => {
    const interestHit = c.interestedCategories.includes(target.businessCategory);
    const needHit = c.businessNeed === target.businessNeed;
    return { interestHit, needHit, tier: interestHit && needHit ? 2 : interestHit || needHit ? 1 : 0 };
  };
  return candidates
    .filter((c) => c.ticketNumber !== target.ticketNumber)
    .map((c) => ({ ...c, ...score(c) }))
    .filter((c) => c.tier > 0)
    .sort((a, b) => b.tier - a.tier)
    .slice(0, 3);
}

/** อัปเดตสถานะคำสั่งซื้อแบบทั่วไป (ใช้กับ manual cancel / ตรวจหมดเวลา ) */
export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  await runTransaction(db(), async (tx) => {
    const ref = doc(db(), COLLECTIONS.orders, orderId);
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const order = snap.data() as OrderDoc;
    if (status === ORDER_STATUS.CANCELLED) {
      await returnQuota(tx, order);
      tx.update(ref, { status, quotaReturned: true, updatedAt: serverTimestamp() });
      return;
    }
    tx.update(ref, { status, updatedAt: serverTimestamp() });
  });
}
