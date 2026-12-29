"use client";

import { useState } from "react";
import { Badge, Card, Empty, Field, statusTone } from "@/components/common";
import { PaymentEmailPreview, type EmailNavPage } from "@/components/email-preview";
import { IconCopy, IconFileText, IconSearch } from "@/components/icons";
import { fmtBaht, fmtCountdown, fmtDateTime } from "@/lib/format";
import { MATCH_STATUS, ORDER_STATUS } from "@/lib/schema";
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
    applyMatchPrefill && initialMatchPrefill ? initialMatchPrefill.ticketNumber : demoTicket?.ticketNumber ?? "",
  );
  const [holderPhone, setHolderPhone] = useState(
    applyMatchPrefill && initialMatchPrefill ? initialMatchPrefill.phone : demoTicket?.phone ?? "",
  );
  const [ticketSearched, setTicketSearched] = useState(applyMatchPrefill);

  const [resubmitFile, setResubmitFile] = useState<File | null>(null);
  const [resubmitError, setResubmitError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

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
        <>
          <div className="page-head">
            <div>
              <h1>ตรวจสอบข้อมูลการจับคู่ทางธุรกิจ</h1>
              <p>กรอกเลขที่ตั๋วและเบอร์โทรศัพท์ของผู้ถือตั๋ว เพื่อเช็กสถานะและโปรไฟล์คู่ธุรกิจของคุณ</p>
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
              />
            </Field>
            <Field label="เบอร์โทรศัพท์ของผู้ถือตั๋ว" required>
              <input
                value={holderPhone}
                onChange={(e) => {
                  setHolderPhone(e.target.value);
                  setTicketSearched(false);
                }}
              />
            </Field>
            <button type="button" className={`btn ${ticketSearched && ticketHit ? "btn-ghost" : "btn-primary"}`} onClick={() => setTicketSearched(true)}>
              <IconSearch size={16} />
              ตรวจสอบ
            </button>
          </div>

          {ticketSearched && !ticketHit && (
            <div className="notice err" role="alert">
              <b>ไม่พบข้อมูลตั๋ว</b> — ไม่พบข้อมูลตั๋วเข้างานที่ตรงกับเลขที่ตั๋วและเบอร์โทรนี้ กรุณาตรวจสอบอีกครั้ง หรือ{" "}
              <button type="button" className="btn btn-link" onClick={() => setTab("order")}>
                ตรวจสอบสถานะคำสั่งซื้อ →
              </button>
            </div>
          )}

          {ticketSearched && ticketHit && (
            <Card className="mt-card">
              <div className="card-head">
                <h2 style={{ marginBottom: 0 }}>
                  ประเภทตั๋ว: {ticketHit.order.items.map((i) => i.packageName).join(", ")}
                </h2>
                {ticketProfile && <Badge tone={statusTone(ticketProfile.matchStatus)}>{ticketProfile.matchStatus}</Badge>}
              </div>

              <div className="summary-inset" style={{ maxWidth: "none", margin: "0.75rem 0 1.1rem" }}>
                <div className="summary-inset-row"><span>เลขที่คำสั่งซื้อ</span><b>{ticketHit.order.orderNumber}</b></div>
                <div className="summary-inset-row"><span>เลขที่ตั๋ว</span><b>{ticketHit.holder.ticketNumber}</b></div>
                <div className="summary-inset-row"><span>ชื่อ-นามสกุล</span><b>{ticketHit.holder.firstName} {ticketHit.holder.lastName}</b></div>
                <div className="summary-inset-row"><span>Email</span><b>{ticketHit.holder.email}</b></div>
                <div className="summary-inset-row"><span>เบอร์โทร</span><b>{ticketHit.holder.phone}</b></div>
                <div className="summary-inset-row"><span>ปีที่จบ</span><b>พ.ศ. {ticketHit.holder.graduationYear}</b></div>
                <div className="summary-inset-row"><span>สถานะกรอกโปรไฟล์</span><Badge tone={ticketProfile ? "ok" : "neutral"}>{ticketProfile ? "กรอกแล้ว" : "ยังไม่ได้กรอกข้อมูล"}</Badge></div>
                {ticketProfile && (
                  <div className="summary-inset-row"><span>สถานะการจับคู่</span><b>{ticketProfile.matchStatus}</b></div>
                )}
              </div>

              {ticketProfile?.matchStatus === MATCH_STATUS.MATCHED && (
                <>
                  <h3>โปรไฟล์ธุรกิจของคู่ที่จับคู่ให้</h3>
                  {(ticketProfile.matchedWithTicketNumbers ?? []).map((num) => {
                    const mate = state.businessProfiles.find((p) => p.ticketNumber === num);
                    return mate ? (
                      <div className="notice ok" key={num}>
                        <b>{mate.businessName || mate.ticketNumber}</b> ({mate.businessCategory} / {mate.businessNeed})
                        <br />
                        {mate.holderSnapshot.firstName} {mate.holderSnapshot.lastName} • {mate.holderSnapshot.email}
                      </div>
                    ) : null;
                  })}
                  <p className="small">วันที่แอดมินยืนยันจับคู่: {fmtDateTime(ticketProfile.matchedAtMs)}</p>
                </>
              )}

              <div className="actions-row">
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
            </Card>
          )}
        </>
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
