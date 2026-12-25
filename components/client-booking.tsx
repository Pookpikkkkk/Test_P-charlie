"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge, Card, Empty, Field, Stepper } from "@/components/common";
import { ALL_YEARS_BE, fmtBaht, fmtCountdown, fmtDateTime } from "@/lib/format";
import { ORDER_STATUS, type OrderRecord, type TicketHolder } from "@/lib/schema";
import { useApp } from "@/lib/store";

interface HolderRow extends TicketHolder {
  packageId: string;
  packageName: string;
  key: string;
}

const BOOKING_STEPS = ["กรอกข้อมูลผู้ถือตั๋ว", "ยืนยันคำสั่งซื้อ", "ชำระเงิน"];

export function ClientBooking({
  onGoLookup,
  resumeOrderId,
}: {
  onGoLookup: () => void;
  resumeOrderId?: string | null;
}) {
  const { state, actions, now } = useApp();
  const [screen, setScreen] = useState<"home" | "flow">("home");
  const [selection, setSelection] = useState<Record<string, number>>({});
  const [step, setStep] = useState(0);
  const [holders, setHolders] = useState<HolderRow[]>([]);
  const [buyer, setBuyer] = useState({ firstName: "", lastName: "", email: "", phone: "" });
  const [linkedHolderKey, setLinkedHolderKey] = useState<string | undefined>();
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!resumeOrderId) return;
    const order = state.orders.find((o) => o.id === resumeOrderId);
    if (!order) return;
    setActiveOrder(order);
    setScreen("flow");
    setStep(2);
    setSubmitted(false);
    setFile(null);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeOrderId]);

  const visiblePackages = useMemo(
    () => state.packages.filter((p) => p.isActive && p.saleStatus === "เปิดขาย"),
    [state.packages],
  );
  const totalTickets = Object.values(selection).reduce((a, b) => a + b, 0);
  const totalPrice = visiblePackages.reduce(
    (sum, p) => sum + (selection[p.id] ?? 0) * p.pricePerTicket,
    0,
  );

  function setQty(packageId: string, qty: number) {
    const pkg = visiblePackages.find((p) => p.id === packageId);
    if (!pkg) return;
    const max = pkg.totalTickets - pkg.soldCount;
    setSelection((prev) => ({ ...prev, [packageId]: Math.max(0, Math.min(qty, max)) }));
  }

  function startBooking() {
    if (totalTickets === 0) return;
    const rows: HolderRow[] = [];
    for (const pkg of visiblePackages) {
      const qty = selection[pkg.id] ?? 0;
      for (let i = 1; i <= qty; i++) {
        rows.push({
          key: `${pkg.id}-${i}`,
          packageId: pkg.id,
          packageName: pkg.name,
          firstName: "",
          lastName: "",
          email: "",
          phone: "",
          graduationYear: 2569,
        });
      }
    }
    setHolders(rows);
    setBuyer({ firstName: "", lastName: "", email: "", phone: "" });
    setLinkedHolderKey(undefined);
    setStep(0);
    setScreen("flow");
    setError(null);
    setSubmitted(false);
  }

  /** แก้ผู้ถือตั๋วที่ถูกเลือกเป็นผู้สั่งซื้อ → ซิงก์ข้อมูลทั้งคู่ (Q3, Q5) */
  function updateHolder(key: string, patch: Partial<HolderRow>) {
    setHolders((prev) =>
      prev.map((h) => {
        const next = h.key === key ? { ...h, ...patch } : h;
        if (linkedHolderKey === key) {
          setBuyer({
            firstName: next.firstName,
            lastName: next.lastName,
            email: next.email,
            phone: next.phone,
          });
        }
        return next;
      }),
    );
  }

  /** แก้ผู้สั่งซื้อ → อัปเดตผู้ถือตั๋วที่ลิงก์กลับด้วย */
  function updateBuyer(patch: Partial<typeof buyer>) {
    const next = { ...buyer, ...patch };
    setBuyer(next);
    if (linkedHolderKey) {
      setHolders((prev) => prev.map((h) => (h.key === linkedHolderKey ? { ...h, ...next } : h)));
    }
  }

  function chooseBuyerHolder(key: string) {
    const nextKey = linkedHolderKey === key ? undefined : key;
    setLinkedHolderKey(nextKey);
    const h = holders.find((x) => x.key === nextKey);
    if (h) {
      setBuyer({ firstName: h.firstName, lastName: h.lastName, email: h.email, phone: h.phone });
    }
  }

  const completedHolders = holders.filter(
    (h) => h.firstName && h.lastName && h.email && h.phone && h.graduationYear,
  ).length;
  const buyerComplete = Boolean(buyer.firstName && buyer.lastName && buyer.email && buyer.phone);
  const progress = holders.length ? Math.round((completedHolders / holders.length) * 100) : 0;

  function goConfirm() {
    if (completedHolders !== holders.length) {
      setError("กรุณากรอกข้อมูลผู้ถือตั๋วให้ครบทุกช่องที่มีเครื่องหมาย *");
      return;
    }
    if (linkedHolderKey && !buyerComplete) {
      setError("กรุณากรอกข้อมูลผู้สั่งซื้อ/ผู้ติดต่อให้ครบ");
      return;
    }
    setError(null);
    setStep(1);
  }

  function confirmOrder() {
    if (!buyerComplete) {
      setError("กรุณากรอกข้อมูลผู้สั่งซื้อ/ผู้ติดต่อให้ครบทุกช่อง *");
      return;
    }
    const order = actions.createOrder({
      buyer,
      ticketHolders: holders.map(({ firstName, lastName, email, phone, graduationYear }) => ({
        firstName,
        lastName,
        email,
        phone,
        graduationYear,
      })),
      items: Object.entries(selection)
        .filter(([, q]) => q > 0)
        .map(([packageId, quantity]) => ({ packageId, quantity })),
    });
    actions.startPaymentTimer(order.id);
    setActiveOrder(order);
    setStep(2);
    setError(null);
  }

  async function confirmPayment() {
    if (!activeOrder || !file) {
      setError("กรุณาอัปโหลดหลักฐานการชำระเงินก่อนยืนยัน");
      return;
    }
    const err = await actions.submitProof(activeOrder.id, file);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setSubmitted(true);
  }

  const liveOrder = activeOrder ? state.orders.find((o) => o.id === activeOrder.id) : undefined;
  const deadlineMs = liveOrder?.paymentDeadlineAtMs;
  const expired = Boolean(deadlineMs && now >= deadlineMs && liveOrder?.status === ORDER_STATUS.AWAITING_PAYMENT);
  const cancelled = liveOrder?.status === ORDER_STATUS.CANCELLED;
  const myProofs = activeOrder ? state.proofs.filter((p) => p.orderId === activeOrder.id) : [];

  if (screen === "home") {
    return (
      <>
        <Card title={state.event.name} subtitle={state.event.tagline}>
          <div className="event-meta">
            <span>📅 {state.event.date}</span>
            <span>⏰ {state.event.time}</span>
            <span>📍 {state.event.venue}</span>
          </div>
        </Card>

        <Card title="แพ็กเกจตั๋วเข้างาน" subtitle="แสดงตามข้อมูลที่ผู้ดูแลระบบเพิ่มและเปิดใช้งาน (Q29)">
          {visiblePackages.length === 0 ? (
            <Empty>ยังไม่มีแพ็กเกจที่เปิดขาย</Empty>
          ) : (
            <div className="pkg-grid">
              {visiblePackages.map((p) => (
                <div className={`pkg-card ${p.isRecommended ? "recommended" : ""}`} key={p.id}>
                  <div className="pkg-head">
                    <h3>{p.name}</h3>
                    {p.isRecommended && <Badge tone="ok">แนะนำ</Badge>}
                  </div>
                  <div className="pkg-price">{fmtBaht(p.pricePerTicket)} <small>/ ใบ</small></div>
                  <p className="muted">คงเหลือ {p.totalTickets - p.soldCount} / {p.totalTickets} ใบ</p>
                  <div className="divider" />
                  <strong>สิทธิ์ที่จะได้รับ</strong>
                  <ul className="benefits">
                    {p.benefits.map((b, i) => (
                      <li key={i} style={{ fontWeight: b.bold ? 700 : 400 }}>
                        {b.bold ? "★ " : "• "}{b.text}
                      </li>
                    ))}
                  </ul>
                  <div className="qty-row">
                    <span>จำนวน</span>
                    <div className="qty-control">
                      <button onClick={() => setQty(p.id, (selection[p.id] ?? 0) - 1)}>−</button>
                      <b>{selection[p.id] ?? 0}</b>
                      <button onClick={() => setQty(p.id, (selection[p.id] ?? 0) + 1)}>+</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="summary-bar">
            <div>
              เลือกแล้ว <b>{totalTickets}</b> ใบ • ยอดรวม <b>{fmtBaht(totalPrice)}</b>
            </div>
            <button className="btn btn-primary" disabled={totalTickets === 0} onClick={startBooking}>
              จองตั๋วเข้างาน →
            </button>
          </div>
        </Card>
      </>
    );
  }

  return (
    <>
      {/* เส้น Step Indicator เริ่มที่ขั้น "กรอกข้อมูลผู้ถือตั๋ว" (Q6a) */}
      <Card>
        <Stepper steps={BOOKING_STEPS} current={step} startNumber={2} />
      </Card>

      {step === 0 && (
        <Card title="กรอกข้อมูลผู้ถือตั๋ว" subtitle="ช่องที่มี * จำเป็นต้องกรอกทั้งหมด (Q2)">
          <div className="progress-wrap">
            <div className="progress-label">
              ความคืบหน้าการกรอกข้อมูลผู้ถือตั๋ว {completedHolders}/{holders.length} ใบ
            </div>
            <div className="progress-bar"><div style={{ width: `${progress}%` }} /></div>
          </div>

          {holders.map((h, idx) => (
            <div className="holder-box" key={h.key}>
              <div className="holder-head">
                <b>{h.packageName} • ผู้ถือตั๋วลำดับที่ {idx + 1}</b>
                <label className="check-inline">
                  <input
                    type="checkbox"
                    checked={linkedHolderKey === h.key}
                    onChange={() => chooseBuyerHolder(h.key)}
                  />
                  ใช้ข้อมูลนี้เป็นผู้สั่งซื้อ / ผู้ติดต่อ
                </label>
              </div>
              <div className="form-grid">
                <Field label="ชื่อ" required>
                  <input value={h.firstName} onChange={(e) => updateHolder(h.key, { firstName: e.target.value })} placeholder="ชื่อ" />
                </Field>
                <Field label="นามสกุล" required>
                  <input value={h.lastName} onChange={(e) => updateHolder(h.key, { lastName: e.target.value })} placeholder="นามสกุล" />
                </Field>
                <Field label="Email" required>
                  <input type="email" value={h.email} onChange={(e) => updateHolder(h.key, { email: e.target.value })} placeholder="name@example.com" />
                </Field>
                <Field label="เบอร์โทรศัพท์" required>
                  <input value={h.phone} onChange={(e) => updateHolder(h.key, { phone: e.target.value })} placeholder="08xxxxxxxx" />
                </Field>
                <Field label="ปีที่จบการศึกษา (พ.ศ.)" required>
                  <select value={h.graduationYear} onChange={(e) => updateHolder(h.key, { graduationYear: Number(e.target.value) })}>
                    {ALL_YEARS_BE.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </Field>
              </div>
            </div>
          ))}

          <h3>ข้อมูลผู้สั่งซื้อ / ผู้ติดต่อ</h3>
          <p className="muted">
            {linkedHolderKey
              ? "ซิงก์กับผู้ถือตั๋วที่เลือก: แก้ที่ใดที่หนึ่ง ข้อมูลทั้งสองจะอัปเดตตรงกัน (Q3, Q5)"
              : "ไม่บังคับเลือกผู้ถือตั๋ว สามารถกรอกข้อมูลผู้สั่งซื้ออื่นได้เลย (Q4)"}
          </p>
          <div className="form-grid">
            <Field label="ชื่อ" required><input value={buyer.firstName} onChange={(e) => updateBuyer({ firstName: e.target.value })} /></Field>
            <Field label="นามสกุล" required><input value={buyer.lastName} onChange={(e) => updateBuyer({ lastName: e.target.value })} /></Field>
            <Field label="Email (ใช้ส่งผลตรวจชำระเงิน)" required><input type="email" value={buyer.email} onChange={(e) => updateBuyer({ email: e.target.value })} /></Field>
            <Field label="เบอร์โทรศัพท์" required><input value={buyer.phone} onChange={(e) => updateBuyer({ phone: e.target.value })} /></Field>
          </div>
          {error && <p className="alert err">{error}</p>}
          <div className="actions-row">
            <button className="btn btn-ghost" onClick={() => setScreen("home")}>← ย้อนกลับ (ข้อมูลยังคงอยู่)</button>
            <button className="btn btn-primary" onClick={goConfirm}>ถัดไป: ยืนยันคำสั่งซื้อ →</button>
          </div>
        </Card>
      )}

      {step === 1 && (
        <Card title="ยืนยันคำสั่งซื้อ" subtitle="แก้ไขข้อมูลได้ แต่เพิ่มรายการตั๋วไม่ได้ (E7.3)">
          <h3>ผู้สั่งซื้อ / ผู้ติดต่อ</h3>
          <div className="form-grid">
            <Field label="ชื่อ" required><input value={buyer.firstName} onChange={(e) => updateBuyer({ firstName: e.target.value })} /></Field>
            <Field label="นามสกุล" required><input value={buyer.lastName} onChange={(e) => updateBuyer({ lastName: e.target.value })} /></Field>
            <Field label="Email" required><input type="email" value={buyer.email} onChange={(e) => updateBuyer({ email: e.target.value })} /></Field>
            <Field label="เบอร์โทรศัพท์" required><input value={buyer.phone} onChange={(e) => updateBuyer({ phone: e.target.value })} /></Field>
          </div>
          <div className="divider" />
          <h3>ผู้ถือตั๋วแต่ละใบ</h3>
          <div className="table-wrap">
            <table>
              <thead><tr><th>แพ็กเกจ</th><th>ชื่อ-นามสกุล</th><th>Email</th><th>เบอร์โทร</th><th>ปีจบ</th></tr></thead>
              <tbody>
                {holders.map((h) => (
                  <tr key={h.key}>
                    <td>{h.packageName}</td>
                    <td><input className="cell-input" value={`${h.firstName} ${h.lastName}`}
                      onChange={(e) => { const [firstName, ...rest] = e.target.value.split(" "); updateHolder(h.key, { firstName, lastName: rest.join(" ") }); }} /></td>
                    <td><input className="cell-input" value={h.email} onChange={(e) => updateHolder(h.key, { email: e.target.value })} /></td>
                    <td><input className="cell-input" value={h.phone} onChange={(e) => updateHolder(h.key, { phone: e.target.value })} /></td>
                    <td>{h.graduationYear}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="summary-bar">
            <div>จำนวน <b>{totalTickets}</b> ใบ • ยอดรวม <b>{fmtBaht(totalPrice)}</b></div>
          </div>
          {error && <p className="alert err">{error}</p>}
          <div className="actions-row">
            <button className="btn btn-ghost" onClick={() => setStep(0)}>← ย้อนกลับ</button>
            <button className="btn btn-primary" onClick={confirmOrder}>ยืนยันคำสั่งซื้อ →</button>
          </div>
        </Card>
      )}

      {step === 2 && liveOrder && (
        <>
          {submitted ? (
            <Card title="ยืนยันการส่งหลักฐานเพื่อให้ผู้ดูแลระบบตรวจสอบ">
              <Badge tone="info">{liveOrder.status}</Badge>
              <p>เลขที่คำสั่งซื้อ: <b>{liveOrder.orderNumber}</b></p>
              <div className="notice">
                ระบบจะส่งอีเมลแจ้งผลการตรวจสอบพร้อมเลขที่ตั๋วเข้างาน ไปยังอีเมลที่คุณระบุไว้<br />
                นำเลขที่ตั๋วไปตรวจสอบข้อมูลตั๋วและใช้งาน Business Matching ได้<br />
                กรุณารอรับอีเมลแจ้งผลการตรวจสอบ
              </div>
              <div className="actions-row">
                <button className="btn btn-ghost" onClick={() => { navigator.clipboard?.writeText(liveOrder.orderNumber); setCopied(true); }}>
                  {copied ? "คัดลอกแล้ว ✓" : "คัดลอกเลขคำสั่งซื้อ"}
                </button>
                <button className="btn btn-primary" onClick={onGoLookup}>ตรวจสอบสถานะคำสั่งซื้อ →</button>
              </div>
            </Card>
          ) : cancelled ? (
            <Card title="คำสั่งซื้อถูกยกเลิก">
              <Badge tone="err">{ORDER_STATUS.CANCELLED}</Badge>
              <p>หมดกำหนดเวลาชำระเงิน ผู้ใช้งานไม่สามารถทำรายการใด ๆ ได้ทั้งสิ้น กรุณาทำรายการสั่งซื้อใหม่</p>
              <button className="btn btn-primary" onClick={() => setScreen("home")}>กลับหน้าแรกเพื่อจองใหม่</button>
            </Card>
          ) : (
            <Card
              title="ชำระเงิน"
              subtitle={`เลขที่คำสั่งซื้อ ${liveOrder.orderNumber}`}
              right={<Badge tone={expired ? "err" : "warn"}>⏱ {expired ? "00:00" : fmtCountdown(deadlineMs)}</Badge>}
            >
              <div className="pay-grid">
                <div>
                  <h3>บัญชีสำหรับการชำระเงิน (placeholder)</h3>
                  <div className="bank-box">
                    <b>ธนาคารตัวอย่าง (แทนที่ด้วยข้อมูลจริงภายหลัง)</b><br />
                    ชื่อบัญชี: Montfort Alumni Association<br />
                    เลขบัญชี: 000-0-00000-0<br />
                    ยอดที่ต้องชำระ: <b>{fmtBaht(liveOrder.totalAmount)}</b>
                  </div>
                  <h3>ข้อมูลผู้สั่งซื้อ</h3>
                  <p>{liveOrder.buyer.firstName} {liveOrder.buyer.lastName} • {liveOrder.buyer.email} • {liveOrder.buyer.phone}</p>
                  <h3>รายละเอียดคำสั่งซื้อ</h3>
                  <ul>
                    {liveOrder.items.map((i) => <li key={i.packageId}>{i.packageName} × {i.quantity} ใบ = {fmtBaht(i.unitPrice * i.quantity)}</li>)}
                  </ul>
                </div>
                <div>
                  <h3>อัปโหลดหลักฐานการชำระเงิน</h3>
                  <p className="muted">รองรับ JPG, PNG, PDF ขนาดไม่เกิน 5 MB (1 ไฟล์ต่อคำสั่งซื้อ)</p>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf"
                    onChange={(e) => { setFile(e.target.files?.[0] ?? null); setError(null); }}
                  />
                  {file && <p className="muted">เลือกไฟล์: {file.name} ({(file.size / 1024).toFixed(0)} KB)</p>}
                  <button className="btn btn-primary full" disabled={expired || !file} onClick={confirmPayment}>
                    ยืนยันการชำระเงิน
                  </button>
                  {error && <p className="alert err">{error}</p>}
                  {myProofs.length > 0 && (
                    <div className="proof-history">
                      <strong>ประวัติการอัปโหลด ({myProofs.length} ครั้ง)</strong>
                      {myProofs.map((p) => (
                        <div key={p.id} className="proof-item">
                          📎 {p.fileName} — {fmtDateTime(p.uploadedAtMs)}
                          {p.reviewResult && <Badge tone={p.reviewResult === "อนุมัติ" ? "ok" : "err"}>{p.reviewResult}</Badge>}
                        </div>
                      ))}
                    </div>
                  )}
                  <button className="btn btn-link" onClick={() => actions.expireOrderNow(liveOrder.id)}>
                    [จำลองหมดเวลา 30 นาที สำหรับทดสอบ]
                  </button>
                </div>
              </div>
              <div className="divider" />
              <h3>รายละเอียดตั๋วเข้างาน</h3>
              <ul>
                {liveOrder.ticketHolders.map((h, i) => (
                  <li key={i}>{h.firstName} {h.lastName} • {h.email} • {h.phone} • ปีจบ {h.graduationYear}</li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </>
  );
}
