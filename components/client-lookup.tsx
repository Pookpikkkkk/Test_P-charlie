"use client";

import { useState } from "react";
import { Badge, Card, Empty, Field, statusTone } from "@/components/common";
import { fmtBaht, fmtCountdown, fmtDateTime } from "@/lib/format";
import { MATCH_STATUS, ORDER_STATUS } from "@/lib/schema";
import { useApp } from "@/lib/store";

export function LookupCenter({
  onGoMatching,
  onContinuePayment,
  initialTab = "order",
}: {
  onGoMatching: (target?: "ticket" | "match", prefill?: { ticketNumber: string; phone: string }) => void;
  onContinuePayment: (orderId: string) => void;
  initialTab?: "order" | "ticket" | "match";
}) {
  const { state, actions, now } = useApp();
  const [tab, setTab] = useState<"order" | "ticket" | "match">(initialTab);
  const [orderNo, setOrderNo] = useState("PC-261206-0005");
  const [orderPhone, setOrderPhone] = useState("0877777777");
  const [orderResultId, setOrderResultId] = useState<string | null>(null);
  const [orderSearched, setOrderSearched] = useState(false);

  const [ticketNo, setTicketNo] = useState("PC-261206-0004-001");
  const [holderPhone, setHolderPhone] = useState("0866666666");
  const [ticketSearched, setTicketSearched] = useState(false);

  const [resubmitFile, setResubmitFile] = useState<File | null>(null);
  const [resubmitError, setResubmitError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const orderResult = orderResultId ? state.orders.find((o) => o.id === orderResultId) ?? null : null;
  const orderProofs = orderResult ? state.proofs.filter((p) => p.orderId === orderResult.id) : [];
  const latestProof = orderProofs[0];

  const ticketHit = state.orders.flatMap((o) =>
    o.ticketHolders
      .filter((h) => h.ticketNumber === ticketNo.trim() && h.phone === holderPhone.trim())
      .map((h) => ({ order: o, holder: h })),
  )[0];
  const ticketProfile = ticketHit
    ? state.businessProfiles.find((p) => p.ticketNumber === ticketHit.holder.ticketNumber)
    : undefined;

  function searchOrder() {
    const hit = state.orders.find(
      (o) => o.orderNumber === orderNo.trim() && o.buyer.phone === orderPhone.trim(),
    );
    setOrderResultId(hit?.id ?? null);
    setOrderSearched(true);
    setResubmitError(null);
  }

  async function resubmit() {
    if (!orderResult || !resubmitFile) {
      setResubmitError("กรุณาเลือกไฟล์หลักฐานใหม่");
      return;
    }
    const err = await actions.submitProof(orderResult.id, resubmitFile);
    setResubmitError(err);
    if (!err) {
      setResubmitFile(null);
    }
  }

  return (
    <>
      <div className="tabs">
        <button className={tab === "order" ? "active" : ""} onClick={() => setTab("order")}>ตรวจสอบสถานะคำสั่งซื้อ</button>
        <button className={tab === "ticket" ? "active" : ""} onClick={() => setTab("ticket")}>ตรวจสอบข้อมูลตั๋วเข้างาน</button>
        <button className={tab === "match" ? "active" : ""} onClick={() => setTab("match")}>ตรวจสอบข้อมูลการจับคู่ทางธุรกิจ</button>
      </div>

      {tab === "order" && (
        <Card title="ตรวจสอบสถานะคำสั่งซื้อ" subtitle="กรอกเลขที่คำสั่งซื้อ + เบอร์โทรของผู้สั่งซื้อให้ตรงกัน">
          <div className="form-grid">
            <Field label="เลขที่คำสั่งซื้อ" required><input value={orderNo} onChange={(e) => setOrderNo(e.target.value)} /></Field>
            <Field label="เบอร์โทรของผู้สั่งซื้อ" required><input value={orderPhone} onChange={(e) => setOrderPhone(e.target.value)} /></Field>
          </div>
          <button className="btn btn-primary" onClick={searchOrder}>ค้นหา</button>
          <p className="muted">ตัวอย่าง: <code>PC-261206-0005</code> / <code>0877777777</code> (ตรวจสอบไม่ผ่าน)</p>

          {orderSearched && !orderResult && (
            <div className="notice err">ไม่พบข้อมูลคำสั่งซื้อที่ตรงกัน (เลขที่คำสั่งซื้อและเบอร์โทรต้องตรงกันในระบบ)</div>
          )}
          {orderResult && (
            <div className="result-box">
              <div className="card-head">
                <h3>{orderResult.orderNumber}</h3>
                <Badge tone={statusTone(orderResult.status)}>{orderResult.status}</Badge>
              </div>
              <div className="detail-grid">
                <div><span>ผู้สั่งซื้อ</span><b>{orderResult.buyer.firstName} {orderResult.buyer.lastName}</b></div>
                <div><span>Email</span><b>{orderResult.buyer.email}</b></div>
                <div><span>ยอดรวม</span><b>{fmtBaht(orderResult.totalAmount)}</b></div>
                <div><span>วันที่สั่งซื้อ</span><b>{fmtDateTime(orderResult.createdAtMs)}</b></div>
              </div>
              <h4>รายการตั๋ว</h4>
              <ul>
                {orderResult.items.map((i) => <li key={i.packageId}>{i.packageName} × {i.quantity} ใบ</li>)}
              </ul>

              {(orderResult.status === ORDER_STATUS.PAYMENT_REVIEW ||
                orderResult.status === ORDER_STATUS.PAYMENT_APPROVED ||
                orderResult.status === ORDER_STATUS.PAYMENT_REJECTED) && latestProof && (
                <>
                  <h4>หลักฐานการชำระเงิน</h4>
                  <p>📎 {latestProof.fileName} • อัปโหลดเมื่อ {fmtDateTime(latestProof.uploadedAtMs)}</p>
                  {latestProof.previewUrl && /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={latestProof.previewUrl} alt="หลักฐานการชำระเงิน" className="proof-img" />}
                </>
              )}

              {(orderResult.status === ORDER_STATUS.PAYMENT_APPROVED ||
                orderResult.status === ORDER_STATUS.PAYMENT_REJECTED) && (
                <h4>ประวัติการอัปโหลด ({orderProofs.length} ครั้ง)</h4>
              )}
              {orderProofs.map((p) => (
                <div className="proof-item" key={p.id}>
                  {p.fileName} — {fmtDateTime(p.uploadedAtMs)}
                  {p.reviewResult && <Badge tone={p.reviewResult === "อนุมัติ" ? "ok" : "err"}>{p.reviewResult}</Badge>}
                  {p.reviewReason && <span className="muted"> ({p.reviewReason})</span>}
                </div>
              ))}

              {orderResult.status === ORDER_STATUS.PAYMENT_APPROVED && (
                <>
                  <h4>เลขที่ตั๋วแต่ละรายการ</h4>
                  <ul>{orderResult.ticketHolders.map((h, i) => <li key={i}>{h.ticketNumber} — {h.firstName} {h.lastName}</li>)}</ul>
                </>
              )}

              {orderResult.status === ORDER_STATUS.PAYMENT_REJECTED && (
                <div className="notice err">
                  <b>เหตุผลการปฏิเสธ:</b> {orderResult.rejectionReason}<br />
                  ต้องกดส่งหลักฐานอีกครั้งภายใน 48 ชั่วโมง
                  {orderResult.resubmitDeadlineAtMs && <> (เหลืออีก {fmtCountdown(orderResult.resubmitDeadlineAtMs)})</>}
                  {orderResult.resubmitDeadlineAtMs && now >= orderResult.resubmitDeadlineAtMs && " — พ้นกำหนดแล้ว"}
                </div>
              )}

              {orderResult.status === ORDER_STATUS.AWAITING_PAYMENT && (
                <div className="notice warn">
                  สามารถชำระเงินได้ โดยนับเวลาต่อเนื่องจากตอนสั่งซื้อ
                  {orderResult.paymentDeadlineAtMs && <> • เหลือ {fmtCountdown(orderResult.paymentDeadlineAtMs)}</>}
                  <div>
                    <button className="btn btn-sm btn-primary" style={{ marginTop: "0.5rem" }} onClick={() => onContinuePayment(orderResult.id)}>
                      ดำเนินการชำระเงินต่อ →
                    </button>
                  </div>
                </div>
              )}

              {orderResult.status === ORDER_STATUS.CANCELLED && (
                <div className="notice">ผู้ใช้งานสามารถจองตั๋วเข้างานใหม่ได้</div>
              )}

              {orderResult.status === ORDER_STATUS.PAYMENT_REJECTED &&
                orderResult.resubmitDeadlineAtMs &&
                now < orderResult.resubmitDeadlineAtMs && (
                  <div className="resubmit-box">
                    <h4>ส่งหลักฐานการชำระเงินอีกครั้ง</h4>
                    <p className="muted">เมื่อกดส่ง ต้องอัปโหลดหลักฐานให้เสร็จภายใน 30 นาที</p>
                    <input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={(e) => setResubmitFile(e.target.files?.[0] ?? null)} />
                    <button className="btn btn-primary" disabled={!resubmitFile} onClick={resubmit}>ส่งหลักฐานอีกครั้ง</button>
                    {resubmitError && <p className="alert err">{resubmitError}</p>}
                  </div>
                )}

              <div className="actions-row">
                <button className="btn btn-ghost" onClick={() => { navigator.clipboard?.writeText(orderResult.orderNumber); setCopied(true); }}>
                  {copied ? "คัดลอกแล้ว ✓" : "คัดลอกเลขคำสั่งซื้อ"}
                </button>
              </div>
            </div>
          )}
        </Card>
      )}

      {tab === "ticket" && (
        <Card title="ตรวจสอบข้อมูลตั๋วเข้างาน" subtitle="กรอกเลขที่ตั๋ว + เบอร์โทรของผู้ถือตั๋ว">
          <div className="form-grid">
            <Field label="เลขที่ตั๋ว" required><input value={ticketNo} onChange={(e) => { setTicketNo(e.target.value); setTicketSearched(false); }} /></Field>
            <Field label="เบอร์โทรของผู้ถือตั๋ว" required><input value={holderPhone} onChange={(e) => { setHolderPhone(e.target.value); setTicketSearched(false); }} /></Field>
          </div>
          <button className="btn btn-primary" onClick={() => setTicketSearched(true)}>ตรวจสอบข้อมูลตั๋ว</button>
          {ticketSearched && !ticketHit && (
            <div className="notice err"><b>ไม่พบข้อมูลตั๋วเข้างาน</b> — สามารถแก้ไขข้อมูลและค้นหาใหม่ได้</div>
          )}
          {ticketSearched && ticketHit && (
            <div className="result-box">
              <Badge tone="ok">พบข้อมูลตั๋วเข้างาน</Badge>
              <p>ประเภทตั๋วเข้างาน: <b>{ticketHit.order.items.map((i) => i.packageName).join(", ")}</b></p>
              <div className="detail-grid">
                <div><span>เลขที่คำสั่งซื้อ</span><b>{ticketHit.order.orderNumber}</b></div>
                <div><span>เลขที่ตั๋ว</span><b>{ticketHit.holder.ticketNumber}</b></div>
                <div><span>ชื่อ-นามสกุล</span><b>{ticketHit.holder.firstName} {ticketHit.holder.lastName}</b></div>
                <div><span>Email</span><b>{ticketHit.holder.email}</b></div>
                <div><span>เบอร์โทรศัพท์</span><b>{ticketHit.holder.phone}</b></div>
                <div><span>ปีที่จบการศึกษา</span><b>{ticketHit.holder.graduationYear}</b></div>
                <div><span>สถานะกรอกข้อมูลโปรไฟล์จับคู่ business</span><b>{ticketProfile ? "กรอกแล้ว" : "ยังไม่ได้กรอก"}</b></div>
              </div>
              <h4>สิทธิ์ที่จะได้รับของแพ็กเกจ</h4>
              <ul>
                {ticketHit.order.items.map((item) => {
                  const pkg = state.packages.find((p) => p.id === item.packageId);
                  return pkg?.benefits.map((b, i) => <li key={`${item.packageId}-${i}`} style={{ fontWeight: b.bold ? 700 : 400 }}>{b.text}</li>);
                })}
              </ul>
              <button
                className="btn btn-primary"
                onClick={() => onGoMatching(ticketProfile ? "match" : "ticket", { ticketNumber: ticketHit.holder.ticketNumber!, phone: ticketHit.holder.phone })}
              >
                {ticketProfile ? "ตรวจสอบข้อมูลการจับคู่ทางธุรกิจ" : "กรอกข้อมูลธุรกิจ"}
              </button>
            </div>
          )}
        </Card>
      )}

      {tab === "match" && (
        <Card title="ตรวจสอบข้อมูลการจับคู่ทางธุรกิจ" subtitle="กรอกเลขที่ตั๋ว + เบอร์โทรของผู้ถือตั๋ว">
          <div className="form-grid">
            <Field label="เลขที่ตั๋ว" required><input value={ticketNo} onChange={(e) => { setTicketNo(e.target.value); setTicketSearched(false); }} /></Field>
            <Field label="เบอร์โทรของผู้ถือตั๋ว" required><input value={holderPhone} onChange={(e) => { setHolderPhone(e.target.value); setTicketSearched(false); }} /></Field>
          </div>
          <button className="btn btn-primary" onClick={() => setTicketSearched(true)}>ตรวจสอบ</button>

          {ticketSearched && !ticketHit && (
            <div className="notice warn">
              ไม่พบข้อมูลตั๋วเข้างาน
              <button className="btn btn-link" onClick={() => setTab("order")}>ตรวจสอบสถานะคำสั่งซื้อ →</button>
            </div>
          )}
          {ticketSearched && ticketHit && (
            <div className="result-box">
              <h3>ประเภทตั๋วเข้างาน: {ticketHit.order.items.map((i) => i.packageName).join(", ")}</h3>
              <div className="detail-grid">
                <div><span>เลขที่คำสั่งซื้อ</span><b>{ticketHit.order.orderNumber}</b></div>
                <div><span>เลขที่ตั๋ว</span><b>{ticketHit.holder.ticketNumber}</b></div>
                <div><span>ชื่อ-นามสกุล</span><b>{ticketHit.holder.firstName} {ticketHit.holder.lastName}</b></div>
                <div><span>Email</span><b>{ticketHit.holder.email}</b></div>
                <div><span>เบอร์โทร</span><b>{ticketHit.holder.phone}</b></div>
                <div><span>ปีที่จบ</span><b>{ticketHit.holder.graduationYear}</b></div>
                <div><span>สถานะกรอกโปรไฟล์</span><b>{ticketProfile ? "กรอกแล้ว" : "ยังไม่ได้กรอก"}</b></div>
                {ticketProfile && <div><span>สถานะการจับคู่</span><b>{ticketProfile.matchStatus}</b></div>}
              </div>
              {ticketProfile?.matchStatus === MATCH_STATUS.MATCHED && (
                <>
                  <h4>โปรไฟล์ธุรกิจของคู่ที่จับคู่ให้</h4>
                  {(ticketProfile.matchedWithTicketNumbers ?? []).map((num) => {
                    const mate = state.businessProfiles.find((p) => p.ticketNumber === num);
                    return mate ? (
                      <div className="notice ok" key={num}>
                        <b>{mate.businessName}</b> ({mate.businessCategory} / {mate.businessNeed})<br />
                        {mate.holderSnapshot.firstName} {mate.holderSnapshot.lastName} • {mate.holderSnapshot.email}
                      </div>
                    ) : null;
                  })}
                  <p className="muted">วันที่แอดมินยืนยันจับคู่: {fmtDateTime(ticketProfile.matchedAtMs)}</p>
                </>
              )}
              <button
                className="btn btn-primary"
                onClick={() => onGoMatching("ticket", { ticketNumber: ticketHit.holder.ticketNumber!, phone: ticketHit.holder.phone })}
              >
                กรอกข้อมูลธุรกิจ
              </button>
              <p className="muted">
                {ticketProfile?.matchStatus === MATCH_STATUS.PENDING ? "สถานะ รอจับคู่: คงปุ่ม \"กรอกข้อมูลธุรกิจ\" ตามไฟล์ (Q20b)" : ""}
              </p>
            </div>
          )}
        </Card>
      )}
    </>
  );
}

export function EmailInbox() {
  const { state } = useApp();
  return (
    <Card title="กล่องอีเมลอัตโนมัติของระบบ" subtitle="แสดงผลอีเมลที่ระบบส่งออกจริงตามเหตุการณ์ (อ้างอิงตัวอย่างใน Wireframe — Q31a)">
      {state.emailLogs.length === 0 ? (
        <Empty>ยังไม่มีอีเมลที่ส่งออก — ลองอนุมัติ/ปฏิเสธหลักฐาน หรือยืนยันการจับคู่ในหน้า Admin</Empty>
      ) : (
        state.emailLogs.map((m) => (
          <div className="email-card" key={m.id}>
            <div className="card-head">
              <Badge tone={m.type === "ชำระเงินสำเร็จ" ? "ok" : m.type === "ผลการจับคู่ทางธุรกิจ" ? "info" : "err"}>
                {m.type}
              </Badge>
              <span className="muted">{fmtDateTime(m.sentAtMs)}</span>
            </div>
            <div><b>ถึง:</b> {m.to.join(", ")}</div>
            <div><b>เรื่อง:</b> {m.subject}</div>
            <pre className="email-body">{m.body}</pre>
          </div>
        ))
      )}
    </Card>
  );
}
