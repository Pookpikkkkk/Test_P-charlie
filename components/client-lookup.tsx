"use client";

import { useState } from "react";
import { Badge, Card, Empty, Field, statusTone } from "@/components/common";
import { PaymentEmailPreview, type EmailNavPage } from "@/components/email-preview";
import { IconCopy, IconFileText, IconSearch } from "@/components/icons";
import { fmtBaht, fmtCountdown, fmtDateTime } from "@/lib/format";
import { MATCH_STATUS, ORDER_STATUS, formatInterestedCategories, type BusinessProfileRecord } from "@/lib/schema";
import { useApp } from "@/lib/store";

export function LookupCenter({
  onGoMatching,
  onContinuePayment,
  initialTab = "order",
  initialMatchPrefill,
}: {
  onGoMatching: (target?: "ticket" | "match", prefill?: { ticketNumber: string; phone: string }) => void;
  onContinuePayment: (orderId: string) => void;
  initialTab?: "order" | "ticket" | "match";
  initialMatchPrefill?: { ticketNumber: string; phone: string } | null;
}) {
  const { state, actions, now } = useApp();
  const [tab, setTab] = useState<"order" | "ticket" | "match">(initialTab);
  const applyMatchPrefill = initialTab === "match" && Boolean(initialMatchPrefill);

  // ตัวอย่าง/ค่าตั้งต้นดึงจากข้อมูลจริงในระบบ (เลขสุ่ม 10 ตัว — เปลี่ยนทุกครั้งที่สุ่มข้อมูลใหม่)
  const demoRejected = state.orders.find((o) => o.status === ORDER_STATUS.PAYMENT_REJECTED);
  const demoApproved = state.orders.find((o) => o.status === ORDER_STATUS.PAYMENT_APPROVED);
  const demoTicket = demoApproved?.ticketHolders[0];

  const [orderNo, setOrderNo] = useState(demoRejected?.orderNumber ?? "");
  const [orderPhone, setOrderPhone] = useState(demoRejected?.buyer.phone ?? "");
  const [orderResultId, setOrderResultId] = useState<string | null>(null);
  const [orderSearched, setOrderSearched] = useState(false);

  const [ticketNo, setTicketNo] = useState(
    initialTab === "match"
      ? (applyMatchPrefill && initialMatchPrefill ? initialMatchPrefill.ticketNumber : "")
      : (demoTicket?.ticketNumber ?? ""),
  );
  const [holderPhone, setHolderPhone] = useState(
    initialTab === "match"
      ? (applyMatchPrefill && initialMatchPrefill ? initialMatchPrefill.phone : "")
      : (demoTicket?.phone ?? ""),
  );
  const [ticketSearched, setTicketSearched] = useState(applyMatchPrefill);

  const [resubmitFile, setResubmitFile] = useState<File | null>(null);
  const [resubmitError, setResubmitError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedLineId, setCopiedLineId] = useState<string | null>(null);

  const orderResult = orderResultId ? state.orders.find((o) => o.id === orderResultId) ?? null : null;
  const orderProofs = orderResult ? state.proofs.filter((p) => p.orderId === orderResult.id) : [];
  const latestProof = orderProofs[0];

  const ticketHit = state.orders.flatMap((o) =>
    o.ticketHolders
      .filter(
        (h) =>
          h.ticketNumber?.trim().toUpperCase() === ticketNo.trim().toUpperCase() &&
          h.phone.replace(/\D/g, "") === holderPhone.replace(/\D/g, ""),
      )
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

  const ticketPriceForIndex = (order: NonNullable<typeof orderResult>, idx: number) => {
    let cursor = 0;
    for (const item of order.items) {
      if (idx < cursor + item.quantity) return { name: item.packageName, price: item.unitPrice };
      cursor += item.quantity;
    }
    return { name: order.items[0]?.packageName ?? "-", price: order.items[0]?.unitPrice ?? 0 };
  };

  return (
    <>
      {tab === "order" && (
        <>
          <div className="page-head">
            <div>
              <h1>ตรวจสอบสถานะคำสั่งซื้อ</h1>
              <p>สั่งซื้อตั๋วไปแล้วใช่ไหม? กรอกเลขที่คำสั่งซื้อเพื่อเช็กสถานะการชำระเงินและดูรายละเอียดการสั่งซื้อของคุณได้ทันที</p>
            </div>
          </div>

          <div className="search-inline">
            <Field label="เลขที่คำสั่งซื้อ" required>
              <input
                value={orderNo}
                onChange={(e) => setOrderNo(e.target.value)}
                placeholder="กรอกเลขที่คำสั่งซื้อ"
              />
            </Field>
            <Field label="เบอร์โทรศัพท์ของผู้สั่งซื้อ" required>
              <input
                value={orderPhone}
                onChange={(e) => setOrderPhone(e.target.value)}
                placeholder="กรอกหมายเลขโทรศัพท์"
              />
            </Field>
            <button type="button" className={`btn ${orderResult ? "btn-ghost" : "btn-primary"}`} onClick={searchOrder}>
              <IconSearch size={16} />
              ตรวจสอบสถานะ
            </button>
          </div>
          <p className="small">
            กรุณากรอกเบอร์โทรศัพท์ที่ใช้สั่งซื้อเท่านั้น มิฉะนั้นระบบจะไม่แสดงข้อมูล · ตัวอย่าง:{" "}
            <code>{demoRejected?.orderNumber ?? "-"}</code> / <code>{demoRejected?.buyer.phone ?? "-"}</code> (ไม่ผ่าน) หรือ{" "}
            <code>{demoApproved?.orderNumber ?? "-"}</code> / <code>{demoApproved?.buyer.phone ?? "-"}</code> (สำเร็จ)
          </p>

          {orderSearched && !orderResult && (
            <div className="notice err" role="alert">
              ไม่พบข้อมูลคำสั่งซื้อที่ตรงกัน (เลขที่คำสั่งซื้อและเบอร์โทรต้องตรงกันในระบบ)
            </div>
          )}

          {orderResult && (
            <Card className="mt-card">
              <div className="card-head">
                <h2 style={{ marginBottom: 0 }}>รายละเอียดคำสั่งซื้อ #{orderResult.orderNumber}</h2>
                <button
                  type="button"
                  className="btn btn-link"
                  onClick={() => {
                    navigator.clipboard?.writeText(orderResult.orderNumber);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 2000);
                  }}
                >
                  <IconCopy size={14} />
                  {copied ? "คัดลอกแล้ว ✓" : "คัดลอกเลขคำสั่งซื้อ"}
                </button>
              </div>

              <div className="summary-inset">
                <div className="summary-inset-row">
                  <span>วันที่และเวลาสั่งซื้อ</span>
                  <b>{fmtDateTime(orderResult.createdAtMs)}</b>
                </div>
                <div className="summary-inset-row">
                  <span>ผู้สั่งซื้อ</span>
                  <b>{orderResult.buyer.firstName} {orderResult.buyer.lastName}</b>
                </div>
                <div className="summary-inset-row">
                  <span>อีเมลรับแจ้งผล</span>
                  <b>{orderResult.buyer.email}</b>
                </div>
                <div className="summary-inset-row">
                  <span>เบอร์โทรศัพท์</span>
                  <b>{orderResult.buyer.phone}</b>
                </div>
                <div className="summary-inset-row">
                  <span>จำนวนตั๋วเข้างาน</span>
                  <b>{orderResult.ticketHolders.length} รายการ ({fmtBaht(orderResult.totalAmount)})</b>
                </div>
                <div className="summary-inset-row">
                  <span>สถานะ</span>
                  <Badge tone={statusTone(orderResult.status)}>{orderResult.status}</Badge>
                </div>
              </div>

              {orderResult.status === ORDER_STATUS.PAYMENT_REJECTED && (
                <div className="notice err">
                  <b>เหตุผลการปฏิเสธ:</b> {orderResult.rejectionReason}
                  <br />
                  ต้องกดส่งหลักฐานอีกครั้งภายใน 48 ชั่วโมง
                  {orderResult.resubmitDeadlineAtMs && <> (เหลืออีก {fmtCountdown(orderResult.resubmitDeadlineAtMs)})</>}
                  {orderResult.resubmitDeadlineAtMs && now >= orderResult.resubmitDeadlineAtMs && " — พ้นกำหนดแล้ว"}
                </div>
              )}

              {orderResult.status === ORDER_STATUS.AWAITING_PAYMENT && (
                <div className="notice warn" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
                  <div>
                    สามารถชำระเงินได้ โดยนับเวลาต่อเนื่องจากตอนสั่งซื้อ
                    {orderResult.paymentDeadlineAtMs && <> • เหลืออีก <b>{fmtCountdown(orderResult.paymentDeadlineAtMs)}</b></>}
                  </div>
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => onContinuePayment(orderResult.id)}>
                    ดำเนินการชำระเงินต่อ →
                  </button>
                </div>
              )}

              {orderResult.status === ORDER_STATUS.CANCELLED && (
                <div className="notice">คำสั่งซื้อนี้ถูกยกเลิกแล้ว ผู้ใช้งานสามารถจองตั๋วเข้างานใหม่ได้</div>
              )}

              <div className="table-wrap" style={{ marginTop: "1rem" }}>
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      {orderResult.status === ORDER_STATUS.PAYMENT_APPROVED && <th>เลขที่ตั๋ว</th>}
                      <th>ผู้ถือบัตร</th>
                      <th>อีเมลผู้ถือบัตร</th>
                      <th>แพ็กเกจ</th>
                      <th style={{ textAlign: "right" }}>ราคา (บาท)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orderResult.ticketHolders.map((h, i) => {
                      const info = ticketPriceForIndex(orderResult, i);
                      return (
                        <tr key={i}>
                          <td>{i + 1}</td>
                          {orderResult.status === ORDER_STATUS.PAYMENT_APPROVED && (
                            <td><b>{h.ticketNumber ?? "-"}</b></td>
                          )}
                          <td><b>{h.firstName} {h.lastName}</b></td>
                          <td>{h.email}</td>
                          <td>{info.name}</td>
                          <td style={{ textAlign: "right" }}><b>{info.price.toLocaleString("th-TH")}</b></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {(orderResult.status === ORDER_STATUS.PAYMENT_REVIEW ||
                orderResult.status === ORDER_STATUS.PAYMENT_APPROVED ||
                orderResult.status === ORDER_STATUS.PAYMENT_REJECTED) && latestProof && (
                <div style={{ marginTop: "1.35rem" }}>
                  <h3>หลักฐานการชำระเงิน</h3>
                  <div className="slip-frame">
                    {latestProof.previewUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={latestProof.previewUrl} alt={latestProof.fileName} />
                    ) : (
                      <div style={{ textAlign: "center", color: "var(--muted)" }}>
                        <IconFileText size={40} />
                        <div style={{ marginTop: "0.4rem", fontWeight: 600, color: "var(--text)" }}>
                          {latestProof.fileName}
                        </div>
                        <div className="small">({latestProof.mimeType} · {(latestProof.sizeBytes / 1024).toFixed(0)} KB)</div>
                      </div>
                    )}
                    <div className="slip-frame-ts">อัปโหลดเมื่อ : {fmtDateTime(latestProof.uploadedAtMs)}</div>
                  </div>
                </div>
              )}

              {orderProofs.length > 0 && (
                <div className="proof-history">
                  <strong>ประวัติการอัปโหลด ({orderProofs.length} ครั้ง)</strong>
                  {orderProofs.map((p) => (
                    <div className="proof-item" key={p.id}>
                      <IconFileText size={15} />
                      <span>{p.fileName} — {fmtDateTime(p.uploadedAtMs)}</span>
                      {p.reviewResult && (
                        <Badge tone={p.reviewResult === "อนุมัติ" ? "ok" : "err"}>{p.reviewResult}</Badge>
                      )}
                      {p.reviewReason && <span className="small">({p.reviewReason})</span>}
                    </div>
                  ))}
                </div>
              )}

              {orderResult.status === ORDER_STATUS.PAYMENT_REJECTED &&
                orderResult.resubmitDeadlineAtMs &&
                now < orderResult.resubmitDeadlineAtMs && (
                  <div className="resubmit-box">
                    <h4 style={{ marginTop: 0 }}>ส่งหลักฐานการชำระเงินอีกครั้ง</h4>
                    <p className="small">เมื่อกดส่ง ต้องอัปโหลดหลักฐานให้เสร็จภายใน 30 นาที</p>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.pdf"
                      onChange={(e) => setResubmitFile(e.target.files?.[0] ?? null)}
                    />
                    <div style={{ marginTop: "0.75rem" }}>
                      <button type="button" className="btn btn-primary" disabled={!resubmitFile} onClick={resubmit}>
                        ส่งหลักฐานอีกครั้ง
                      </button>
                    </div>
                    {resubmitError && <p className="alert err" role="alert">{resubmitError}</p>}
                  </div>
                )}
            </Card>
          )}
        </>
      )}

      {tab === "ticket" && (
        <>
          <div className="page-head">
            <div>
              <h1>ตรวจสอบข้อมูลตั๋วเข้างาน</h1>
              <p>กรอกเลขที่ตั๋วและเบอร์โทรศัพท์ของผู้ถือตั๋ว เพื่อดูข้อมูลตั๋วและสิทธิ์ของแพ็กเกจ</p>
            </div>
          </div>

          <div className="search-inline">
            <Field label="เลขที่ตั๋ว" required>
              <input
                value={ticketNo}
                onChange={(e) => {
                  setTicketNo(e.target.value);
                  setTicketSearched(false);
                }}
                placeholder={`เช่น ${demoTicket?.ticketNumber ?? "กรอกเลขที่ตั๋ว"}`}
              />
            </Field>
            <Field label="เบอร์โทรศัพท์ของผู้ถือตั๋ว" required>
              <input
                value={holderPhone}
                onChange={(e) => {
                  setHolderPhone(e.target.value);
                  setTicketSearched(false);
                }}
                placeholder="เช่น 0866666666"
              />
            </Field>
            <button type="button" className={`btn ${ticketSearched && ticketHit ? "btn-ghost" : "btn-primary"}`} onClick={() => setTicketSearched(true)}>
              <IconSearch size={16} />
              ตรวจสอบข้อมูลตั๋ว
            </button>
          </div>

          {ticketSearched && !ticketHit && (
            <div className="notice err" role="alert">
              <b>ไม่พบข้อมูลตั๋วเข้างาน</b> — กรุณาตรวจสอบเลขที่ตั๋วและเบอร์โทรศัพท์แล้วค้นหาใหม่อีกครั้ง
            </div>
          )}

          {ticketSearched && ticketHit && (
            <Card className="mt-card">
              <div className="card-head">
                <div>
                  <Badge tone="ok">พบข้อมูลตั๋วเข้างาน</Badge>
                  <h2 style={{ marginTop: "0.45rem", marginBottom: 0 }}>{ticketHit.holder.ticketNumber}</h2>
                </div>
                <Badge tone="navy">{ticketHit.order.items.map((i) => i.packageName).join(", ")}</Badge>
              </div>

              <div className="summary-inset" style={{ maxWidth: "none", margin: "0.75rem 0 1.15rem" }}>
                <div className="summary-inset-row"><span>เลขที่คำสั่งซื้อ</span><b>{ticketHit.order.orderNumber}</b></div>
                <div className="summary-inset-row"><span>ชื่อ-นามสกุล</span><b>{ticketHit.holder.firstName} {ticketHit.holder.lastName}</b></div>
                <div className="summary-inset-row"><span>Email</span><b>{ticketHit.holder.email}</b></div>
                <div className="summary-inset-row"><span>เบอร์โทรศัพท์</span><b>{ticketHit.holder.phone}</b></div>
                <div className="summary-inset-row"><span>ปีที่จบการศึกษา</span><b>พ.ศ. {ticketHit.holder.graduationYear}</b></div>
                <div className="summary-inset-row">
                  <span>สถานะโปรไฟล์จับคู่ธุรกิจ</span>
                  <Badge tone={ticketProfile ? "ok" : "neutral"}>{ticketProfile ? "กรอกแล้ว" : "ยังไม่ได้กรอกข้อมูล"}</Badge>
                </div>
              </div>

              <h3>สิทธิ์ที่จะได้รับของแพ็กเกจ</h3>
              <ul>
                {ticketHit.order.items.map((item) => {
                  const pkg = state.packages.find((p) => p.id === item.packageId);
                  return pkg?.benefits.map((b, i) => (
                    <li key={`${item.packageId}-${i}`} style={{ fontWeight: b.bold ? 700 : 400 }}>{b.text}</li>
                  ));
                })}
              </ul>
              <div className="actions-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    onGoMatching(ticketProfile ? "match" : "ticket", {
                      ticketNumber: ticketHit.holder.ticketNumber!,
                      phone: ticketHit.holder.phone,
                    })
                  }
                >
                  {ticketProfile ? "ตรวจสอบข้อมูลการจับคู่ทางธุรกิจ →" : "กรอกข้อมูลธุรกิจ →"}
                </button>
              </div>
            </Card>
          )}
        </>
      )}

      {tab === "match" && (
        <div className="match-check" lang="th">
          <div className="match-check-head">
            <h1>ตรวจสอบข้อมูลการจับคู่ทางธุรกิจ</h1>
            <p className="match-check-desc">
              ผู้ถือตั๋วกรอกเลขที่ตั๋วเพื่อยืนยันสิทธิ์ กรอกข้อมูลธุรกิจและอุตสาหกรรมที่สนใจ แล้วดูรายชื่อผู้เข้าร่วมงานที่มีความสนใจใกล้เคียงกัน
            </p>
          </div>

          <div className="match-check-body-wrap">
            <form
              className="match-check-form"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                if (!ticketNo.trim() || !holderPhone.trim()) return;
                setTicketSearched(true);
              }}
            >
              <label htmlFor="lm-ticket-number" className="match-check-label mc-pos-l1">
                เลขที่ตั๋ว <b className="req">*</b>
              </label>
              <input
                id="lm-ticket-number"
                type="text"
                className="match-check-input mc-pos-i1"
                value={ticketNo}
                placeholder="กรอกเลขที่ตั๋ว"
                autoComplete="off"
                aria-required="true"
                onChange={(e) => {
                  setTicketNo(e.target.value);
                  setTicketSearched(false);
                }}
              />

              <label htmlFor="lm-holder-phone" className="match-check-label mc-pos-l2">
                เบอร์โทรศัพท์ของผู้ถือตั๋ว <b className="req">*</b>
              </label>
              <input
                id="lm-holder-phone"
                type="tel"
                inputMode="tel"
                className="match-check-input mc-pos-i2"
                value={holderPhone}
                placeholder="กรอกหมายเลขโทรศัพท์"
                autoComplete="tel"
                aria-required="true"
                aria-describedby="lm-holder-phone-helper"
                onChange={(e) => {
                  setHolderPhone(e.target.value);
                  setTicketSearched(false);
                }}
              />
              <p id="lm-holder-phone-helper" className="match-check-helper mc-pos-help">
                กรุณากรอกเบอร์โทรศัพท์ผู้ถือตั๋วเท่านั้น มิฉะนั้นระบบจะไม่แสดงข้อมูล
              </p>

              <button
                type="submit"
                disabled={!ticketNo.trim() || !holderPhone.trim()}
                className={`btn mc-pos-btn match-check-submit ${ticketSearched && ticketHit ? "btn-ghost" : "btn-primary"}`}
              >
                ตรวจสอบข้อมูล
              </button>
            </form>

            <div className="match-check-result" aria-live="polite">
              {ticketSearched && !ticketHit && (
                <section className="match-check-card match-check-card-not-found" aria-label="ผลการตรวจสอบ ไม่พบข้อมูลตั๋ว">
                  <div className="match-check-status-head">
                    <span className="match-check-status-icon is-err" aria-hidden="true">✕</span>
                    <h2 className="match-check-status-title">ไม่พบข้อมูลตั๋วของคุณ</h2>
                  </div>
                  <p className="match-check-body is-center">
                    ไม่พบเลขที่ตั๋วนี้ในระบบ เนื่องจากตั๋วจะถูกออกให้หลังจากการชำระเงินได้รับการตรวจสอบเรียบร้อยแล้ว
                    <br />
                    หากคุณสั่งซื้อไว้แล้ว กรุณาตรวจสอบสถานะการชำระเงินที่หน้า &quot;ตรวจสอบข้อมูลคำสั่งซื้อ&quot; ด้วยเลขที่คำสั่งซื้อ
                  </p>
                  <div className="match-check-actions is-center">
                    <button type="button" className="btn btn-ghost" onClick={() => setTab("order")}>
                      ตรวจสอบสถานะคำสั่งซื้อ
                    </button>
                  </div>
                </section>
              )}

              {ticketSearched && ticketHit && (() => {
                const pkgLabel = ticketHit.order.items.map((i) => i.packageName).join(", ");
                const matchedProfiles = (ticketProfile?.matchedWithTicketNumbers ?? [])
                  .map((num) => state.businessProfiles.find((p) => p.ticketNumber === num))
                  .filter((p): p is BusinessProfileRecord => Boolean(p));
                const isSingleMatch = matchedProfiles.length === 1;

                return (
                  <>
                    <section className="match-check-card match-lookup-ticket-card" aria-label="ข้อมูลตั๋วเข้างาน">
                      <div className="match-lookup-card-head">
                        <div className="match-check-status-head">
                          <span className="match-check-status-icon is-ok" aria-hidden="true">✓</span>
                          <h2 className="match-check-status-title">พบข้อมูลตั๋วของคุณ</h2>
                        </div>
                        <Badge tone="navy">{pkgLabel}</Badge>
                      </div>

                      <div className="match-lookup-id-row">
                        <div className="match-lookup-id-cell">
                          <span className="match-lookup-label">เลขที่คำสั่งซื้อ</span>
                          <b className="match-lookup-id-value">{ticketHit.order.orderNumber}</b>
                        </div>
                        <div className="match-lookup-id-cell">
                          <span className="match-lookup-label">เลขที่ตั๋ว</span>
                          <b className="match-lookup-id-value">{ticketHit.holder.ticketNumber}</b>
                        </div>
                      </div>

                      <div className="match-lookup-grid-4">
                        <div className="match-lookup-field">
                          <span className="match-lookup-label">ชื่อ-นามสกุล</span>
                          <b>{ticketHit.holder.firstName} {ticketHit.holder.lastName}</b>
                        </div>
                        <div className="match-lookup-field">
                          <span className="match-lookup-label">Email</span>
                          <b>{ticketHit.holder.email}</b>
                        </div>
                        <div className="match-lookup-field">
                          <span className="match-lookup-label">เบอร์โทรศัพท์</span>
                          <b>{ticketHit.holder.phone}</b>
                        </div>
                        <div className="match-lookup-field">
                          <span className="match-lookup-label">ปีที่จบการศึกษา</span>
                          <b>พ.ศ. {ticketHit.holder.graduationYear}</b>
                        </div>
                      </div>

                      <div className="match-lookup-status-row">
                        <div className="match-lookup-field">
                          <span className="match-lookup-label">โปรไฟล์จับคู่ธุรกิจ</span>
                          <div>
                            <Badge>
                              {ticketProfile ? "กรอกข้อมูลเสร็จสิ้น" : "ยังไม่เคยกรอกข้อมูล"}
                            </Badge>
                          </div>
                        </div>

                        {ticketProfile && (
                          <div className="match-lookup-field">
                            <span className="match-lookup-label">สถานะการจับคู่</span>
                            <div>
                              <Badge tone={statusTone(ticketProfile.matchStatus)}>
                                {ticketProfile.matchStatus}
                              </Badge>
                            </div>
                          </div>
                        )}

                        {ticketProfile?.matchStatus !== MATCH_STATUS.MATCHED && (
                          <div className="match-lookup-cta">
                            <button
                              type="button"
                              className="btn btn-primary"
                              onClick={() =>
                                onGoMatching("ticket", {
                                  ticketNumber: ticketHit.holder.ticketNumber!,
                                  phone: ticketHit.holder.phone,
                                })
                              }
                            >
                              กรอกข้อมูลธุรกิจ →
                            </button>
                          </div>
                        )}
                      </div>
                    </section>

                    {ticketProfile?.matchStatus === MATCH_STATUS.MATCHED && (
                      <section className="match-partners-section" aria-label="ผู้ใช้งานที่จับคู่ได้">
                        <div className="match-partners-head">
                          <h2>ผู้ใช้งานที่จับคู่ได้</h2>
                          <p>
                            จับคู่โดยแอดมินเมื่อ {fmtDateTime(ticketProfile.matchedAtMs)} แสดงเฉพาะช่องทางติดต่อที่อีกฝ่ายยินยอมแชร์
                          </p>
                        </div>

                        <div className={`match-partners-grid ${isSingleMatch ? "is-single" : "is-multi"}`}>
                          {matchedProfiles.map((mate) => {
                            const interests = formatInterestedCategories(
                              mate.interestedCategories,
                              mate.interestedOther,
                            );
                            const websiteHref = mate.website
                              ? /^https?:\/\//i.test(mate.website)
                                ? mate.website
                                : `https://${mate.website}`
                              : null;

                            const contactBlock = (
                              <div className="match-partner-block">
                                <h3>ช่องทางการติดต่อ</h3>
                                <dl className="match-partner-dl">
                                  <div>
                                    <dt>Email</dt>
                                    <dd>{mate.holderSnapshot.email || "ไม่ได้ระบุ"}</dd>
                                  </div>
                                  <div>
                                    <dt>Line ID</dt>
                                    <dd className="match-partner-line-dd">
                                      <span>{mate.lineId || "ไม่ได้ระบุ"}</span>
                                      {mate.lineId && (
                                        <button
                                          type="button"
                                          className="btn btn-link btn-copy-inline"
                                          onClick={() => {
                                            navigator.clipboard?.writeText(mate.lineId!);
                                            setCopiedLineId(mate.id);
                                            window.setTimeout(() => {
                                              setCopiedLineId((cur) => (cur === mate.id ? null : cur));
                                            }, 2000);
                                          }}
                                        >
                                          <IconCopy size={14} />
                                          {copiedLineId === mate.id ? "คัดลอกแล้ว ✓" : "คัดลอก"}
                                        </button>
                                      )}
                                    </dd>
                                  </div>
                                  <div>
                                    <dt>ช่องทางการติดต่ออื่น</dt>
                                    <dd>{mate.otherContact || "ไม่ได้ระบุ"}</dd>
                                  </div>
                                </dl>
                              </div>
                            );

                            const businessBlock = (
                              <div className="match-partner-block">
                                <h3>ธุรกิจ</h3>
                                <dl className="match-partner-dl">
                                  <div>
                                    <dt>ชื่อธุรกิจ</dt>
                                    <dd>{mate.businessName || "ไม่ได้ระบุ"}</dd>
                                  </div>
                                  <div>
                                    <dt>ประเภทธุรกิจ</dt>
                                    <dd>{mate.businessCategory || "ไม่ได้ระบุ"}</dd>
                                  </div>
                                  <div>
                                    <dt>ขนาดบริษัท</dt>
                                    <dd>{mate.companySize || "ไม่ได้ระบุ"}</dd>
                                  </div>
                                  <div>
                                    <dt>ลิงก์เว็บไซต์</dt>
                                    <dd>
                                      {websiteHref ? (
                                        <a href={websiteHref} target="_blank" rel="noopener noreferrer" className="match-partner-link">
                                          {mate.website}
                                        </a>
                                      ) : (
                                        "ไม่ได้ระบุ"
                                      )}
                                    </dd>
                                  </div>
                                  <div>
                                    <dt>แนะนำธุรกิจ</dt>
                                    <dd>{mate.bio || "ไม่ได้ระบุ"}</dd>
                                  </div>
                                </dl>
                              </div>
                            );

                            const interestsBlock = isSingleMatch ? (
                              <div className="match-partner-pair">
                                <div className="match-partner-block">
                                  <h3>ธุรกิจที่สนใจ</h3>
                                  <div className="match-partner-chips">
                                    {interests.length > 0 ? (
                                      interests.map((c) => (
                                        <span key={c} className="match-done-chip">{c}</span>
                                      ))
                                    ) : (
                                      <span className="muted">ไม่ได้ระบุ</span>
                                    )}
                                  </div>
                                </div>
                                <div className="match-partner-block">
                                  <h3>ความต้องการ</h3>
                                  <div className="match-partner-chips">
                                    <span className="match-done-chip">{mate.businessNeed || "ไม่ได้ระบุ"}</span>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="match-partner-block">
                                <h3>ความสนใจ</h3>
                                <dl className="match-partner-dl">
                                  <div>
                                    <dt>ธุรกิจที่สนใจ</dt>
                                    <dd className="match-partner-chips">
                                      {interests.length > 0 ? (
                                        interests.map((c) => (
                                          <span key={c} className="match-done-chip">{c}</span>
                                        ))
                                      ) : (
                                        "ไม่ได้ระบุ"
                                      )}
                                    </dd>
                                  </div>
                                  <div>
                                    <dt>ความต้องการ</dt>
                                    <dd className="match-partner-chips">
                                      <span className="match-done-chip">{mate.businessNeed || "ไม่ได้ระบุ"}</span>
                                    </dd>
                                  </div>
                                </dl>
                              </div>
                            );

                            return (
                              <article className="match-partner-card" key={mate.id}>
                                <div className="match-partner-name-row">
                                  <div className="match-partner-name">
                                    {mate.holderSnapshot.firstName} {mate.holderSnapshot.lastName}
                                  </div>
                                  <div className="match-partner-role">{mate.positionGroup || "ไม่ได้ระบุ"}</div>
                                </div>

                                {isSingleMatch ? (
                                  <>
                                    <div className="match-partner-pair">
                                      {businessBlock}
                                      {contactBlock}
                                    </div>
                                    {interestsBlock}
                                  </>
                                ) : (
                                  <>
                                    {contactBlock}
                                    {businessBlock}
                                    {interestsBlock}
                                  </>
                                )}
                              </article>
                            );
                          })}
                        </div>
                      </section>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function EmailInbox({ onNav }: { onNav?: (page: EmailNavPage) => void }) {
  const { state } = useApp();
  return (
    <>
      <div className="page-head">
        <div>
          <h1>กล่องอีเมลอัตโนมัติของระบบ</h1>
          <p>แสดงผลอีเมลที่ระบบส่งออกจริงตามเหตุการณ์ (ชำระเงินผ่าน / ไม่ผ่าน / ผลการจับคู่ธุรกิจ)</p>
        </div>
      </div>

      {state.emailLogs.length === 0 ? (
        <Empty>ยังไม่มีอีเมลที่ส่งออก — ลองอนุมัติ/ปฏิเสธหลักฐาน หรือยืนยันการจับคู่ในหน้า Admin</Empty>
      ) : (
        state.emailLogs.map((m) => (
          <div className="email-card" key={m.id}>
            <div className="card-head" style={{ marginBottom: "0.45rem" }}>
              <Badge tone={m.type === "ชำระเงินสำเร็จ" ? "ok" : m.type === "ผลการจับคู่ทางธุรกิจ" ? "info" : "err"}>
                {m.type}
              </Badge>
              <span className="small">{fmtDateTime(m.sentAtMs)}</span>
            </div>
            <div><b>ถึง:</b> {m.to.join(", ")}</div>
            <div><b>เรื่อง:</b> {m.subject}</div>
            {m.meta ? (
              <PaymentEmailPreview
                meta={m.meta}
                passed={m.type === "ชำระเงินสำเร็จ"}
                onNav={onNav}
              />
            ) : (
              <pre className="email-body">{m.body}</pre>
            )}
          </div>
        ))
      )}
    </>
  );
}
