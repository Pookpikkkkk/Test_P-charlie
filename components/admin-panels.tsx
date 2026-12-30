"use client";

import { useMemo, useState } from "react";
import { Badge, Card, Empty, Field, Modal, Toggle, statusTone } from "@/components/common";
import { IconCheck, IconEye, IconFileText, IconPlus, IconShield, IconTrash, IconX } from "@/components/icons";
import { fmtBaht, fmtDateTime } from "@/lib/format";
import {
  MATCH_STATUS,
  ORDER_STATUS,
  formatInterestLabel,
  type BusinessProfileRecord,
  type OrderRecord,
  type PackageRecord,
} from "@/lib/schema";
import { REJECTION_REASONS, useApp, type NewPackageInput } from "@/lib/store";

/* =========================================================
   Login (Q28)
   ========================================================= */
export function AdminLogin() {
  const { actions } = useApp();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit() {
    if (!actions.adminLogin(password)) {
      setError("กรุณากรอกรหัสผ่านเพื่อเข้าสู่ระบบผู้ดูแล");
      return;
    }
    setPassword("");
    setError(null);
  }

  return (
    <div className="login-shell">
      <Card>
        <div style={{ textAlign: "center", marginBottom: "1.25rem" }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: "50%",
              background: "var(--navy-soft)",
              color: "var(--navy-deep)",
              display: "inline-grid",
              placeItems: "center",
              marginBottom: "0.75rem",
            }}
          >
            <IconShield size={26} />
          </div>
          <h1 style={{ fontSize: 24, marginBottom: "0.25rem" }}>เข้าสู่ระบบผู้ดูแล</h1>
          <p className="small" style={{ marginBottom: 0 }}>
            Prototype: กรอกรหัสผ่านใดก็ได้ที่ไม่ว่างเพื่อเข้าใช้งานระบบ Admin
          </p>
        </div>
        <div className="login-box">
          <Field label="รหัสผ่าน" required>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              placeholder="••••••••"
            />
          </Field>
          <button type="button" className="btn btn-primary" onClick={submit}>
            เข้าสู่ระบบ
          </button>
          {error && <p className="alert err" role="alert">{error}</p>}
        </div>
      </Card>
    </div>
  );
}

/* =========================================================
   6.1 ตรวจสอบหลักฐานการชำระเงิน (Figma 416:1062)
   ========================================================= */
export function AdminProofReview({
  focusOrderId,
  onClearFocus,
}: {
  focusOrderId?: string | null;
  onClearFocus?: () => void;
}) {
  const { state, actions } = useApp();
  const [rejectTarget, setRejectTarget] = useState<OrderRecord | null>(null);
  const [approveTarget, setApproveTarget] = useState<OrderRecord | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const queue = useMemo(
    () =>
      state.orders
        .filter((o) => o.status === ORDER_STATUS.PAYMENT_REVIEW)
        .sort((a, b) => a.updatedAtMs - b.updatedAtMs),
    [state.orders],
  );

  const chosenId = focusOrderId ?? selectedId;
  const active = chosenId ? queue.find((o) => o.id === chosenId) ?? queue[0] : queue[0];
  const activeProof = active ? state.proofs.find((p) => p.orderId === active.id) : undefined;

  function afterReview(msg: string) {
    setDoneMsg(msg);
    setError(null);
    setSelectedId(null);
    onClearFocus?.();
  }

  function approve(order: OrderRecord) {
    actions.approvePayment(order.id);
    afterReview(
      `อนุมัติคำสั่งซื้อ ${order.orderNumber} แล้ว ออกเลขตั๋ว ${order.ticketHolders.length} ใบ และส่งอีเมลแจ้งผลเรียบร้อย`,
    );
  }

  function confirmReject() {
    if (!rejectTarget || !reason) {
      setError("กรุณาเลือกเหตุผลการปฏิเสธ 1 ข้อ");
      return;
    }
    const order = rejectTarget;
    actions.rejectPayment(order.id, reason);
    setRejectTarget(null);
    setReason("");
    afterReview(`ปฏิเสธคำสั่งซื้อ ${order.orderNumber} คืนโควต้าทันที และส่งอีเมลแจ้งผลเรียบร้อย`);
  }

  const ticketPkgForIndex = (order: OrderRecord, idx: number) => {
    let cursor = 0;
    for (const item of order.items) {
      if (idx < cursor + item.quantity) return { name: item.packageName, price: item.unitPrice };
      cursor += item.quantity;
    }
    return { name: order.items[0]?.packageName ?? "-", price: order.items[0]?.unitPrice ?? 0 };
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>ตรวจสอบหลักฐานการชำระเงิน</h1>
          <p>
            ตรวจสอบสลิปโอนเงินให้ตรงกับยอดและรายการสั่งซื้อ แล้วเลือกผลการตรวจสอบ ระบบจะแจ้งผลให้ผู้ซื้อทางอีเมลโดยอัตโนมัติ
          </p>
        </div>
        <Badge tone={queue.length > 0 ? "info" : "ok"}>คิวรอตรวจสอบ {queue.length} รายการ</Badge>
      </div>

      {doneMsg && (
        <div className="notice ok" role="status">
          <b>ดำเนินการสำเร็จ:</b> {doneMsg}
        </div>
      )}

      {queue.length === 0 ? (
        <Empty>ไม่มีรายการรอตรวจสอบหลักฐานการชำระเงินในขณะนี้</Empty>
      ) : (
        <>
          <div className="admin-pay-layout">
            {/* Column 1: Queue List */}
            <aside className="queue-col">
              <div className="queue-col-label">คิวรอตรวจสอบ ({queue.length})</div>
              <div className="queue-list-scroll">
                {queue.map((o) => {
                  const isActive = active?.id === o.id;
                  return (
                    <button
                      type="button"
                      key={o.id}
                      className={`queue-card ${isActive ? "active" : ""}`}
                      onClick={() => {
                        onClearFocus?.();
                        setSelectedId(o.id);
                      }}
                    >
                      <div className="queue-card-top">
                        <b>{o.orderNumber}</b>
                        <b>{fmtBaht(o.totalAmount)}</b>
                      </div>
                      <div className="queue-card-name">
                        {o.buyer.firstName} {o.buyer.lastName}
                      </div>
                      <div className="queue-card-meta">{fmtDateTime(o.updatedAtMs)}</div>
                    </button>
                  );
                })}
                {queue.length > 5 && (
                  <p className="small" style={{ textAlign: "center" }}>
                    แสดง 5 รายการที่รอนานที่สุด จากทั้งหมด {queue.length} รายการ
                  </p>
                )}
              </div>
            </aside>

            {/* Column 2: Order Details + Ticket List */}
            {active && (
              <div style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
                <Card className="no-mb">
                  <div className="card-head">
                    <div>
                      <h2>รายละเอียดคำสั่งซื้อ</h2>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap", marginBottom: 0 }}>
                        <span className="muted">สถานะคำสั่งซื้อ</span>
                        <Badge tone={statusTone(active.status)}>{active.status}</Badge>
                      </div>
                    </div>
                  </div>
                  <div className="detail-grid">
                    <div>
                      <span>เลขที่คำสั่งซื้อ</span>
                      <b>{active.orderNumber}</b>
                    </div>
                    <div>
                      <span>สั่งซื้อเมื่อ</span>
                      <b>{fmtDateTime(active.createdAtMs)}</b>
                    </div>
                    <div>
                      <span>ผู้สั่งซื้อ</span>
                      <b>{active.buyer.firstName} {active.buyer.lastName}</b>
                    </div>
                    <div>
                      <span>อีเมลรับแจ้งผล</span>
                      <b>{active.buyer.email}</b>
                    </div>
                    <div>
                      <span>เบอร์โทรศัพท์</span>
                      <b>{active.buyer.phone}</b>
                    </div>
                    <div>
                      <span>จำนวนตั๋วเข้างาน</span>
                      <b>{active.ticketHolders.length} รายการ</b>
                    </div>
                  </div>
                </Card>

                <div className="table-surface">
                  <div style={{ padding: "1rem 1.25rem", borderBottom: "1px solid var(--border)" }}>
                    <h3 style={{ margin: 0 }}>รายละเอียดตั๋วเข้างาน ({active.ticketHolders.length} รายการ)</h3>
                  </div>
                  <div className="scroll-tickets">
                    <table>
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>ผู้ถือบัตร</th>
                          <th>แพ็กเกจ</th>
                          <th style={{ textAlign: "right" }}>ราคา (บาท)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {active.ticketHolders.map((h, idx) => {
                          const info = ticketPkgForIndex(active, idx);
                          return (
                            <tr key={idx}>
                              <td>{idx + 1}</td>
                              <td>
                                <b>{h.firstName} {h.lastName}</b>
                                <div className="small">{h.email}</div>
                              </td>
                              <td>{info.name}</td>
                              <td style={{ textAlign: "right" }}>
                                <b>{info.price.toLocaleString("th-TH")}</b>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Column 3: Big Total + Slip Preview */}
            {active && (
              <div className="admin-pay-right">
                <div className="kpi-total-card">
                  <span>ยอดที่ต้องชำระ</span>
                  <strong>{fmtBaht(active.totalAmount)}</strong>
                </div>

                <Card title="หลักฐานการชำระเงิน">
                  {activeProof ? (
                    <>
                      <div className="slip-frame" style={{ minHeight: 280 }}>
                        {activeProof.previewUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img src={activeProof.previewUrl} alt={activeProof.fileName} />
                        ) : (
                          <div style={{ textAlign: "center", color: "var(--muted)" }}>
                            <IconFileText size={44} />
                            <div style={{ marginTop: "0.5rem", fontWeight: 700, color: "var(--text)" }}>
                              {activeProof.fileName}
                            </div>
                            <div className="small">
                              {activeProof.mimeType} · {(activeProof.sizeBytes / 1024).toFixed(0)} KB
                            </div>
                            <div className="small" style={{ marginTop: "0.35rem" }}>
                              (อัปโหลดไฟล์รูปผ่านหน้า Client เพื่อดูพรีวิวภาพจริง)
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="small" style={{ marginTop: "0.65rem" }}>
                        อัปโหลดเมื่อ: {fmtDateTime(activeProof.uploadedAtMs)}
                      </div>
                    </>
                  ) : (
                    <Empty>ไม่พบไฟล์หลักฐาน</Empty>
                  )}
                </Card>
              </div>
            )}
          </div>

          {active && (
            <div className="sticky-action-bar">
              <span className="muted">
                กำลังตรวจสอบ: <b>{active.orderNumber}</b> · ผลที่ยืนยันแล้วไม่สามารถเปลี่ยนแปลงได้
              </span>
              <button
                type="button"
                className="btn btn-danger-outline"
                onClick={() => {
                  setRejectTarget(active);
                  setReason("");
                  setError(null);
                }}
              >
                <IconX size={16} />
                ปฏิเสธการชำระเงิน
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setApproveTarget(active)}>
                <IconCheck size={16} />
                อนุมัติการชำระเงิน
              </button>
            </div>
          )}
        </>
      )}

      {rejectTarget && (
        <Modal title={`ปฏิเสธการชำระเงิน — ${rejectTarget.orderNumber}`} onClose={() => setRejectTarget(null)}>
          <p className="muted">เลือกเหตุผลการปฏิเสธ 1 ข้อ (ระบบจะส่งอีเมลแจ้งผู้สั่งซื้อทันที และคืนโควต้าทันที)</p>
          <div className="radio-list">
            {REJECTION_REASONS.map((r) => (
              <label key={r} className={`radio-row ${reason === r ? "selected" : ""}`}>
                <input
                  type="radio"
                  name="rejectReason"
                  checked={reason === r}
                  onChange={() => setReason(r)}
                />
                {r}
              </label>
            ))}
          </div>
          {error && <p className="alert err" role="alert">{error}</p>}
          <div className="actions-row">
            <button type="button" className="btn btn-ghost" onClick={() => setRejectTarget(null)}>
              ยกเลิก
            </button>
            <button type="button" className="btn btn-danger" onClick={confirmReject}>
              <IconX size={16} />
              ยืนยันปฏิเสธ
            </button>
          </div>
        </Modal>
      )}

      {approveTarget && (
        <Modal
          title={`อนุมัติการชำระเงิน — ${approveTarget.orderNumber}`}
          onClose={() => setApproveTarget(null)}
        >
          <p className="muted" style={{ marginTop: 0 }}>
            ตรวจสอบยอดเงินและหลักฐานก่อนอนุมัติ (ผลที่ยืนยันแล้วไม่สามารถเปลี่ยนแปลงได้)
          </p>
          <div className="detail-grid">
            <div><span>เลขที่คำสั่งซื้อ</span><b>{approveTarget.orderNumber}</b></div>
            <div><span>ผู้สั่งซื้อ</span><b>{approveTarget.buyer.firstName} {approveTarget.buyer.lastName}</b></div>
            <div><span>ยอดชำระเงิน</span><b>{fmtBaht(approveTarget.totalAmount)}</b></div>
            <div><span>จำนวนตั๋วที่จะออก</span><b>{approveTarget.ticketHolders.length} ใบ</b></div>
          </div>
          <div className="notice info">
            เมื่อยืนยันอนุมัติ ระบบจะออกเลขที่ตั๋วเข้างานและส่งอีเมลแจ้งผลไปยัง {approveTarget.buyer.email} ทันที
          </div>
          <div className="actions-row">
            <button type="button" className="btn btn-ghost" onClick={() => setApproveTarget(null)}>
              ยกเลิก
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                approve(approveTarget);
                setApproveTarget(null);
              }}
            >
              <IconCheck size={16} />
              ยืนยันอนุมัติ
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

/* =========================================================
   6.2 จับคู่ทางธุรกิจ (Figma 449:2960)
   ========================================================= */
interface Suggestion {
  profile: BusinessProfileRecord;
  andMatch: boolean;
  reasons: string[];
  highlight: Set<string>;
}

function suggestCandidates(requester: BusinessProfileRecord, all: BusinessProfileRecord[]): Suggestion[] {
  const candidates = all.filter(
    (p) => p.id !== requester.id && p.matchStatus === MATCH_STATUS.PENDING,
  );
  const scored = candidates.map((c): Suggestion => {
    const reasons: string[] = [];
    const highlight = new Set<string>();
    const interestMatch =
      c.interestedCategories.includes(requester.businessCategory) ||
      requester.interestedCategories.includes(c.businessCategory) ||
      c.interestedCategories.some((x) => requester.interestedCategories.includes(x));
    const needMatch =
      c.businessNeed === requester.businessNeed ||
      c.businessNeed === requester.businessCategory ||
      requester.businessNeed === c.businessCategory;

    if (interestMatch) {
      reasons.push("ธุรกิจที่สนใจตรงกัน");
      highlight.add("businessCategory");
      highlight.add("interestedCategories");
    }
    if (needMatch) {
      reasons.push("ความต้องการทางธุรกิจตรงกัน");
      highlight.add("businessNeed");
    }
    return { profile: c, andMatch: interestMatch && needMatch, reasons, highlight };
  });
  const andList = scored.filter((s) => s.andMatch);
  return andList.length > 0 ? andList : scored.filter((s) => s.reasons.length > 0);
}

export function AdminMatching({ onGoHistory }: { onGoHistory: () => void }) {
  const { state, actions } = useApp();
  const [selectedRequesterId, setSelectedRequesterId] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmMatchOpen, setConfirmMatchOpen] = useState(false);

  const queue = useMemo(
    () =>
      state.businessProfiles
        .filter((p) => p.matchStatus === MATCH_STATUS.PENDING)
        .sort((a, b) => a.submittedAtMs - b.submittedAtMs),
    [state.businessProfiles],
  );

  const active =
    (selectedRequesterId ? queue.find((p) => p.id === selectedRequesterId) : undefined) ?? queue[0];
  const suggestions = useMemo(
    () => (active ? suggestCandidates(active, state.businessProfiles) : []),
    [active, state.businessProfiles],
  );

  function togglePick(id: string) {
    setPicked((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
    setError(null);
  }

  function confirm() {
    if (!active) return;
    if (picked.length === 0 || picked.length > 3) {
      setError("กรุณาเลือกบัญชีที่ต้องการจับคู่ 1–3 บัญชี");
      return;
    }
    actions.confirmMatch(active.id, picked);
    setMsg(
      `ยืนยันการจับคู่ตั๋ว ${active.ticketNumber} กับ ${picked.length} บัญชีเรียบร้อยแล้ว ส่งอีเมลแจ้งทั้ง 2 ฝ่ายแล้ว`,
    );
    setPicked([]);
    setSelectedRequesterId(null);
    setError(null);
  }

  const dash = (v?: string) => (v && v.trim() ? v : "ไม่ได้ระบุ");

  return (
    <>
      <div className="page-head">
        <div>
          <h1>จับคู่ทางธุรกิจ</h1>
          <p>แสดงข้อมูลประเภทธุรกิจ รายละเอียดการจับคู่ และบันทึกประวัติการจับคู่ทางธุรกิจของผู้ใช้งานในระบบ</p>
        </div>
      </div>

      <div className="seg-tabs" role="tablist">
        <button type="button" className="active" role="tab" aria-selected="true">
          รอยืนยันการจับคู่ ({queue.length})
        </button>
        <button type="button" role="tab" aria-selected="false" onClick={onGoHistory}>
          ประวัติการจับคู่
        </button>
      </div>

      {msg && (
        <div className="notice ok" role="status">
          <b>ดำเนินการสำเร็จ:</b> {msg}
        </div>
      )}

      {queue.length === 0 ? (
        <Empty>ไม่มีบัญชีรอจับคู่ทางธุรกิจในขณะนี้</Empty>
      ) : (
        <>
          <div className="admin-match-layout">
            {/* Left Queue */}
            <aside className="queue-col">
              <div className="queue-col-label">คิวรอตรวจสอบ ({queue.length})</div>
              <div className="queue-list-scroll">
                {queue.map((p) => {
                  const isActive = active?.id === p.id;
                  const sCount = suggestCandidates(p, state.businessProfiles).length;
                  return (
                    <button
                      type="button"
                      key={p.id}
                      className={`queue-card ${isActive ? "active" : ""}`}
                      onClick={() => {
                        setSelectedRequesterId(p.id);
                        setPicked([]);
                        setError(null);
                      }}
                    >
                      <div className="queue-card-top">
                        <b>{p.ticketNumber}</b>
                        <Badge tone={sCount > 0 ? "info" : "neutral"}>แนะนำ {sCount} บัญชี</Badge>
                      </div>
                      <div className="queue-card-name">
                        {p.holderSnapshot.firstName} {p.holderSnapshot.lastName}
                      </div>
                      <div className="queue-card-meta">
                        {dash(p.businessCategory)} · {fmtDateTime(p.submittedAtMs)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right Detail + Recommendations */}
            {active && (
              <div>
                <div className="kpi-strip">
                  <div className="kpi-cell">
                    <div className="kpi-label">เลขที่ตั๋วเข้างาน</div>
                    <div className="kpi-value">{active.ticketNumber}</div>
                  </div>
                  <div className="kpi-cell">
                    <div className="kpi-label">ผู้ถือตั๋ว</div>
                    <div className="kpi-value">
                      {active.holderSnapshot.firstName} {active.holderSnapshot.lastName}
                    </div>
                  </div>
                  <div className="kpi-cell">
                    <div className="kpi-label">ยืนยันข้อมูลเมื่อ</div>
                    <div className="kpi-value" style={{ fontSize: "0.95rem" }}>
                      {fmtDateTime(active.submittedAtMs)}
                    </div>
                  </div>
                  <div className="kpi-cell">
                    <div className="kpi-label">คู่ที่ระบบแนะนำ</div>
                    <div className="kpi-value lg">{suggestions.length} บัญชี</div>
                  </div>
                </div>

                <div className="two-col-cards">
                  <Card title="ข้อมูลผู้ติดต่อ">
                    <div className="kv-list">
                      <div className="kv-row">
                        <span>ชื่อ - นามสกุล</span>
                        <b>{active.holderSnapshot.firstName} {active.holderSnapshot.lastName}</b>
                      </div>
                      <div className="kv-row">
                        <span>Email</span>
                        <b>{active.holderSnapshot.email}</b>
                      </div>
                      <div className="kv-row">
                        <span>เบอร์โทรศัพท์</span>
                        <b>{active.holderSnapshot.phone}</b>
                      </div>
                      <div className="kv-row">
                        <span>ตำแหน่ง / บทบาท</span>
                        <b>{dash(active.positionGroup)}</b>
                      </div>
                      {active.lineId && (
                        <div className="kv-row">
                          <span>Line ID</span>
                          <b>{active.lineId}</b>
                        </div>
                      )}
                      {active.otherContact && (
                        <div className="kv-row">
                          <span>ช่องทางติดต่ออื่น</span>
                          <b>{active.otherContact}</b>
                        </div>
                      )}
                    </div>
                  </Card>

                  <Card title="ข้อมูลธุรกิจ">
                    <div className="kv-list">
                      <div className="kv-row">
                        <span>ชื่อธุรกิจ / แบรนด์</span>
                        <b>{dash(active.businessName)}</b>
                      </div>
                      <div className="kv-row">
                        <span>ประเภทธุรกิจ</span>
                        <b>{dash(active.businessCategory)}</b>
                      </div>
                      <div className="kv-row">
                        <span>ขนาดบริษัท</span>
                        <b>{dash(active.companySize)}</b>
                      </div>
                      {active.website && (
                        <div className="kv-row">
                          <span>เว็บไซต์ / เพจธุรกิจ</span>
                          <b>{active.website}</b>
                        </div>
                      )}
                      {active.bio && (
                        <div className="kv-row" style={{ flexDirection: "column", alignItems: "flex-start", gap: "0.2rem" }}>
                          <span>แนะนำธุรกิจโดยย่อ</span>
                          <b style={{ textAlign: "left", fontWeight: 500 }}>{active.bio}</b>
                        </div>
                      )}
                    </div>
                  </Card>
                </div>

                <Card>
                  <div className="interest-strip">
                    <div>
                      <h3 style={{ marginBottom: "0.4rem" }}>ธุรกิจที่สนใจ</h3>
                      {active.interestedCategories.length > 0 ? (
                        active.interestedCategories.map((c) => (
                          <span key={c} className="match-chip primary">{formatInterestLabel(c, active.interestedOther)}</span>
                        ))
                      ) : (
                        <span className="small">ไม่ได้ระบุ</span>
                      )}
                    </div>
                    <div>
                      <h3 style={{ marginBottom: "0.4rem" }}>ความต้องการทางธุรกิจ</h3>
                      <span className="match-chip primary">{dash(active.businessNeed)}</span>
                    </div>
                  </div>
                </Card>

                <div className="table-surface">
                  <div
                    style={{
                      padding: "1rem 1.25rem",
                      borderBottom: "1px solid var(--border)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "0.5rem",
                    }}
                  >
                    <div>
                      <h3 style={{ margin: 0 }}>คู่ที่ระบบแนะนำ</h3>
                      <span className="small">แนะนำด้วย AND ก่อน ถ้าไม่มีค่อย OR · เลือกได้ 1–3 บัญชี</span>
                    </div>
                    <Badge tone="navy">เลือกแล้ว {picked.length}/3</Badge>
                  </div>
                  {suggestions.length === 0 ? (
                    <div style={{ padding: "1.25rem" }}>
                      <Empty>ไม่มีบัญชีที่ตรงตามเกณฑ์ในขณะนี้</Empty>
                    </div>
                  ) : (
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th style={{ width: 52 }}>เลือก</th>
                            <th>ผู้ถือตั๋ว</th>
                            <th>ประเภทธุรกิจ</th>
                            <th>ขนาดบริษัท</th>
                            <th>ธุรกิจที่สนใจ</th>
                            <th>ความต้องการทางธุรกิจ</th>
                          </tr>
                        </thead>
                        <tbody>
                          {suggestions.map(({ profile: c, andMatch, highlight }) => {
                            const checked = picked.includes(c.id);
                            return (
                              <tr
                                key={c.id}
                                style={{ background: checked ? "var(--navy-soft)" : undefined, cursor: "pointer" }}
                                onClick={() => togglePick(c.id)}
                              >
                                <td onClick={(e) => e.stopPropagation()}>
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => togglePick(c.id)}
                                    aria-label={`เลือก ${c.ticketNumber}`}
                                  />
                                </td>
                                <td>
                                  <b>{c.holderSnapshot.firstName} {c.holderSnapshot.lastName}</b>
                                  <div className="small">{c.ticketNumber} · {dash(c.businessName)}</div>
                                  <div style={{ marginTop: "0.15rem" }}>
                                    <Badge tone={andMatch ? "navy" : "info"}>
                                      {andMatch ? "ตรงทั้ง 2 เงื่อนไข (AND)" : "ตรงอย่างใดอย่างหนึ่ง (OR)"}
                                    </Badge>
                                  </div>
                                </td>
                                <td>
                                  <span
                                    className={`match-chip ${highlight.has("businessCategory") ? "hit" : ""}`}
                                  >
                                    {dash(c.businessCategory)}
                                  </span>
                                </td>
                                <td>{dash(c.companySize)}</td>
                                <td>
                                  {c.interestedCategories.length > 0 ? (
                                    c.interestedCategories.map((cat) => {
                                      const hit =
                                        cat === active.businessCategory ||
                                        active.interestedCategories.includes(cat);
                                      return (
                                        <span key={cat} className={`match-chip ${hit ? "hit" : ""}`}>
                                          {formatInterestLabel(cat, c.interestedOther)}
                                        </span>
                                      );
                                    })
                                  ) : (
                                    <span className="small">ไม่ได้ระบุ</span>
                                  )}
                                </td>
                                <td>
                                  <span
                                    className={`match-chip ${highlight.has("businessNeed") ? "hit" : ""}`}
                                  >
                                    {dash(c.businessNeed)}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {error && <p className="alert err" role="alert">{error}</p>}
              </div>
            )}
          </div>

          {active && (
            <div className="sticky-action-bar">
              <span className="muted">
                ผู้ขอจับคู่: <b>{active.ticketNumber}</b> · เลือกแล้ว <b>{picked.length}/3</b> บัญชี
              </span>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setError(null);
                  setConfirmMatchOpen(true);
                }}
                disabled={picked.length === 0}
              >
                ยืนยันการจับคู่และไปบัญชีถัดไป
              </button>
            </div>
          )}
        </>
      )}

      {confirmMatchOpen && active && (
        <Modal
          title="ยืนยันการจับคู่ทางธุรกิจ"
          onClose={() => setConfirmMatchOpen(false)}
        >
          <p className="muted" style={{ marginTop: 0 }}>
            ตรวจสอบรายชื่อก่อนยืนยัน (เมื่อยืนยันแล้วจะไม่สามารถเปลี่ยนผลการจับคู่ได้ และระบบจะส่งอีเมลแจ้งทั้ง 2 ฝ่ายทันที)
          </p>
          <dl className="fact-list">
            <div className="fact-row">
              <dt>ผู้ขอจับคู่</dt>
              <dd>{active.ticketNumber} — {active.holderSnapshot.firstName} {active.holderSnapshot.lastName}</dd>
            </div>
            <div className="fact-row">
              <dt>จำนวนบัญชีที่เลือก</dt>
              <dd>{picked.length} บัญชี</dd>
            </div>
            <div className="fact-row">
              <dt>คู่ที่จับคู่ (เลขที่ตั๋ว)</dt>
              <dd>
                {picked
                  .map((id) => state.businessProfiles.find((p) => p.id === id)?.ticketNumber)
                  .filter(Boolean)
                  .join(", ")}
              </dd>
            </div>
          </dl>
          {picked.length === 0 && (
            <p className="alert err" role="alert">กรุณาเลือกบัญชีที่ต้องการจับคู่ 1–3 บัญชีก่อนยืนยัน</p>
          )}
          <div className="actions-row">
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmMatchOpen(false)}>
              ยกเลิก
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={picked.length === 0}
              onClick={() => {
                confirm();
                setConfirmMatchOpen(false);
              }}
            >
              <IconCheck size={16} />
              ยืนยันการจับคู่
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

/* =========================================================
   6.3 ประวัติการจับคู่ทางธุรกิจ
   ========================================================= */
export function AdminMatchHistory({ onGoQueue }: { onGoQueue?: () => void }) {
  const { state } = useApp();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const categories = state.masterCategories.options.map((o) => o.label);

  const matched = useMemo(
    () =>
      state.businessProfiles
        .filter((p) => p.matchStatus === MATCH_STATUS.MATCHED)
        .sort((a, b) => (b.matchedAtMs ?? 0) - (a.matchedAtMs ?? 0)),
    [state.businessProfiles],
  );

  const filtered = matched.filter((p) => {
    const q = query.trim().toLowerCase();
    const name = `${p.holderSnapshot.firstName} ${p.holderSnapshot.lastName}`.toLowerCase();
    const matchQuery = !q || p.ticketNumber.toLowerCase().includes(q) || name.includes(q);
    const matchCategory = !category || p.businessCategory === category;
    return matchQuery && matchCategory;
  });

  return (
    <>
      <div className="page-head">
        <div>
          <h1>จับคู่ทางธุรกิจ</h1>
          <p>แสดงเฉพาะบัญชีที่ยืนยันการจับคู่แล้ว ทั้งหมด {matched.length} บัญชี (คลิกแต่ละแถวเพื่อดูรายละเอียด)</p>
        </div>
      </div>

      {onGoQueue && (
        <div className="seg-tabs" role="tablist">
          <button type="button" role="tab" aria-selected="false" onClick={onGoQueue}>
            รอยืนยันการจับคู่
          </button>
          <button type="button" className="active" role="tab" aria-selected="true">
            ประวัติการจับคู่ ({matched.length})
          </button>
        </div>
      )}

      <div className="filter-bar">
        <input
          placeholder="ค้นหาด้วยเลขที่ตั๋ว หรือชื่อผู้ถือตั๋ว"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">ทุกประเภทธุรกิจ</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        {(query || category) && (
          <button type="button" className="btn btn-link" onClick={() => { setQuery(""); setCategory(""); }}>
            ล้างตัวกรอง
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <Empty>ไม่พบข้อมูลที่ค้นหา</Empty>
      ) : (
        <div className="collapse-list">
          {filtered.map((p) => {
            const open = Boolean(expanded[p.id]);
            const isRequester = (p.matchedWithTicketNumbers ?? []).length > 1;
            const requester = isRequester
              ? p
              : state.businessProfiles.find((x) => (x.matchedWithTicketNumbers ?? []).includes(p.ticketNumber));
            return (
              <div className="collapse-item" key={p.id}>
                <button
                  type="button"
                  className="collapse-head"
                  onClick={() => setExpanded((e) => ({ ...e, [p.id]: !open }))}
                >
                  <span>
                    {open ? "▾" : "▸"} <b>{p.ticketNumber}</b> — {p.holderSnapshot.firstName} {p.holderSnapshot.lastName}
                  </span>
                  <span className="small">
                    {p.businessCategory || "ไม่ได้ระบุ"} · ยืนยันเมื่อ {fmtDateTime(p.matchedAtMs)} · จับคู่{" "}
                    {(p.matchedWithTicketNumbers ?? []).length} บัญชี
                  </span>
                </button>
                {open && (
                  <div className="collapse-body">
                    <div className="detail-grid">
                      <div><span>เลขที่ตั๋วเข้างาน</span><b>{p.ticketNumber}</b></div>
                      <div><span>ผู้ถือตั๋ว</span><b>{p.holderSnapshot.firstName} {p.holderSnapshot.lastName}</b></div>
                      <div><span>ประเภทธุรกิจ</span><b>{p.businessCategory || "ไม่ได้ระบุ"}</b></div>
                      <div><span>เวลาที่ยืนยันการจับคู่</span><b>{fmtDateTime(p.matchedAtMs)}</b></div>
                      <div><span>จำนวนบัญชีที่จับคู่</span><b>{(p.matchedWithTicketNumbers ?? []).length} บัญชี</b></div>
                      <div>
                        <span>บัญชีผู้ขอจับคู่</span>
                        <b>
                          {requester
                            ? `${requester.ticketNumber} (${requester.holderSnapshot.firstName} ${requester.holderSnapshot.lastName})`
                            : p.ticketNumber}
                        </b>
                      </div>
                    </div>
                    <h4>บัญชีที่ถูกเลือกจับคู่</h4>
                    <ul>
                      {(p.matchedWithTicketNumbers ?? []).map((num) => {
                        const mate = state.businessProfiles.find((x) => x.ticketNumber === num);
                        return (
                          <li key={num}>
                            <b>{num}</b> —{" "}
                            {mate
                              ? `${mate.holderSnapshot.firstName} ${mate.holderSnapshot.lastName} / ${mate.businessName || "ไม่ได้ระบุ"} / ${mate.businessCategory || "ไม่ได้ระบุ"} / ${mate.businessNeed || "ไม่ได้ระบุ"}`
                              : "ไม่พบข้อมูล"}
                          </li>
                        );
                      })}
                    </ul>
                    <div><Badge tone="ok">{MATCH_STATUS.MATCHED}</Badge> <span className="small">(เปลี่ยนผลไม่ได้)</span></div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

/* =========================================================
   6.4 จัดการแพ็กเกจตั๋วเข้างาน (Figma 576:2643)
   ========================================================= */
const EMPTY_PKG: NewPackageInput = {
  name: "",
  pricePerTicket: 0,
  totalTickets: 0,
  benefits: [{ text: "", bold: false }, { text: "", bold: false }],
  isRecommended: false,
  saleStatus: "เปิดขาย",
};

/** สถานะการขายที่แสดงในตาราง (ไม่ใช่ Toggle) — ตามเงื่อนไข:
 *  1) ปิดใช้งาน saleStatus → "ปิดการขาย"
 *  2) เปิดขายและยังมีตั๋วคงเหลือ → "เปิดขาย"
 *  3) ตั๋วจำหน่ายหมดแล้ว → "ปิดการขาย" */
function saleStatusLabel(p: PackageRecord): "เปิดขาย" | "ปิดการขาย" {
  if (p.saleStatus !== "เปิดขาย") return "ปิดการขาย";
  if (p.totalTickets - p.soldCount <= 0) return "ปิดการขาย";
  return "เปิดขาย";
}

export function AdminPackages() {
  const { state, actions } = useApp();
  const [modal, setModal] = useState<{ mode: "add" } | { mode: "view" | "edit"; pkg: PackageRecord } | null>(null);
  const [form, setForm] = useState<NewPackageInput>(EMPTY_PKG);
  const [clipboardBenefits, setClipboardBenefits] = useState<Array<{ text: string; bold: boolean }>>([]);
  const [error, setError] = useState<string | null>(null);

  function openAdd() {
    setForm({
      ...EMPTY_PKG,
      benefits: clipboardBenefits.length
        ? clipboardBenefits.map((b) => ({ ...b }))
        : [{ text: "", bold: false }, { text: "", bold: false }],
    });
    setError(null);
    setModal({ mode: "add" });
  }

  function openEdit(pkg: PackageRecord) {
    setForm({
      name: pkg.name,
      pricePerTicket: pkg.pricePerTicket,
      totalTickets: pkg.totalTickets,
      benefits: pkg.benefits.map((b) => ({ ...b })),
      isRecommended: pkg.isRecommended,
      saleStatus: pkg.saleStatus,
    });
    setError(null);
    setModal({ mode: "edit", pkg });
  }

  function save() {
    const editId = modal && modal.mode === "edit" ? modal.pkg.id : undefined;
    const err = actions.savePackage(form, editId);
    if (err) {
      setError(err);
      return;
    }
    setModal(null);
  }

  function updateBenefit(idx: number, patch: Partial<{ text: string; bold: boolean }>) {
    setForm((f) => ({
      ...f,
      benefits: f.benefits.map((b, i) => (i === idx ? { ...b, ...patch } : b)),
    }));
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>จัดการแพ็กเกจตั๋วเข้างาน</h1>
          <p>จัดการประเภทตั๋วและแพ็กเกจตั๋วเข้างานทั้งหมดได้ในที่เดียว เพื่อให้ข้อมูลที่แสดงแก่ผู้เข้าร่วมงานถูกต้อง</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openAdd}>
          <IconPlus size={16} />
          เพิ่มแพ็กเกจ
        </button>
      </div>

      <div className="table-surface">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ชื่อแพ็กเกจ</th>
                <th style={{ textAlign: "right" }}>ราคาขาย / ใบ</th>
                <th style={{ textAlign: "right" }}>จำนวนตั๋วทั้งหมด</th>
                <th style={{ textAlign: "right" }}>จำนวนที่ขายได้</th>
                <th style={{ textAlign: "right" }}>คงเหลือ</th>
                <th>สถานะการขาย</th>
                <th>การใช้งาน</th>
                <th>จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {state.packages.map((p) => (
                <tr key={p.id}>
                  <td>
                    <b>{p.name}</b>{" "}
                    {p.isRecommended && <Badge tone="brand">แนะนำ</Badge>}
                  </td>
                  <td style={{ textAlign: "right" }}>{p.pricePerTicket.toLocaleString("th-TH")}</td>
                  <td style={{ textAlign: "right" }}>{p.totalTickets}</td>
                  <td style={{ textAlign: "right" }}>{p.soldCount}</td>
                  <td style={{ textAlign: "right" }}><b>{p.totalTickets - p.soldCount}</b></td>
                  <td>
                    <Badge tone={saleStatusLabel(p) === "เปิดขาย" ? "ok" : "neutral"}>
                      {saleStatusLabel(p)}
                    </Badge>
                  </td>
                  <td>
                    <Toggle
                      checked={p.isActive}
                      onChange={() => actions.togglePackageActive(p.id)}
                      label={`สลับการใช้งานของ ${p.name}`}
                      text={p.isActive ? "เปิดใช้งาน" : "ปิดใช้งาน"}
                    />
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        title="ดูรายละเอียด"
                        aria-label={`ดูรายละเอียด ${p.name}`}
                        onClick={() => setModal({ mode: "view", pkg: p })}
                      >
                        <IconEye size={18} />
                      </button>
                      {!p.isActive && (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => openEdit(p)}
                        >
                          แก้ไข
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="small" style={{ marginTop: "0.75rem" }}>
        คอลัมน์ "สถานะการขาย" แสดงสถานะตามเงื่อนไข (ไม่ใช่ Toggle): ปิดใช้งาน → ปิดการขาย · เปิดขายและยังมีตั๋วคงเหลือ → เปิดขาย · จำหน่ายหมดแล้ว → ปิดการขาย · สลับการใช้งานด้วยสวิตช์ในคอลัมน์ "การใช้งาน" · แพ็กเกจที่เปิดใช้งานอยู่ดูได้อย่างเดียว ต้องปิดใช้งานก่อนจึงแก้ไขได้ · ตั้งแพ็กเกจแนะนำได้ 1 แพ็กเกจ
      </p>

      {modal && (
        <Modal
          title={
            modal.mode === "add"
              ? "เพิ่มแพ็กเกจตั๋วเข้างาน"
              : modal.mode === "view"
                ? `รายละเอียดแพ็กเกจ ${modal.pkg.name}`
                : `แก้ไขแพ็กเกจ ${modal.pkg.name}`
          }
          onClose={() => setModal(null)}
        >
          {modal.mode === "view" ? (
            <>
              <div className="detail-grid">
                <div><span>ชื่อแพ็กเกจ</span><b>{modal.pkg.name}</b></div>
                <div><span>ราคาขายต่อใบ</span><b>{fmtBaht(modal.pkg.pricePerTicket)}</b></div>
                <div><span>จำนวนตั๋วทั้งหมด</span><b>{modal.pkg.totalTickets}</b></div>
                <div><span>จำนวนที่ขายได้</span><b>{modal.pkg.soldCount}</b></div>
                <div><span>คงเหลือ</span><b>{modal.pkg.totalTickets - modal.pkg.soldCount}</b></div>
                <div><span>สถานะการขาย</span><b>{saleStatusLabel(modal.pkg)}</b></div>
                <div><span>แพ็กเกจแนะนำ</span><b>{modal.pkg.isRecommended ? "ใช่" : "ไม่ใช่"}</b></div>
                <div><span>การใช้งาน</span><b>{modal.pkg.isActive ? "เปิดใช้งาน (แสดงหน้า Client)" : "ปิดใช้งาน"}</b></div>
              </div>
              <div className="divider" />
              <h3>สิทธิ์ที่จะได้รับ ({modal.pkg.benefits.length} รายการ)</h3>
              <ul>
                {modal.pkg.benefits.map((b, i) => (
                  <li key={i} style={{ fontWeight: b.bold ? 700 : 400 }}>{b.bold ? "★ " : "• "}{b.text}</li>
                ))}
              </ul>
              <div className="actions-row">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setClipboardBenefits(modal.pkg.benefits.map((b) => ({ ...b })))}
                >
                  คัดลอกสิทธิ์ทั้งหมดไปใช้ในแพ็กเกจใหม่
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>
                  ปิด
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="form-grid">
                <Field label="ชื่อแพ็กเกจ" required>
                  <input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="เช่น STANDARD"
                  />
                </Field>
                <Field label="ราคาขายต่อใบ (บาท)" required>
                  <input
                    type="number"
                    min={0}
                    value={form.pricePerTicket}
                    onChange={(e) => setForm({ ...form, pricePerTicket: Number(e.target.value) })}
                  />
                </Field>
                <Field label="จำนวนตั๋วทั้งหมด" required>
                  <input
                    type="number"
                    min={0}
                    value={form.totalTickets}
                    onChange={(e) => setForm({ ...form, totalTickets: Number(e.target.value) })}
                  />
                </Field>
                <Field label="สถานะการขาย">
                  <select
                    value={form.saleStatus}
                    onChange={(e) => setForm({ ...form, saleStatus: e.target.value as "เปิดขาย" | "ปิดการขาย" })}
                  >
                    <option value="เปิดขาย">เปิดขาย</option>
                    <option value="ปิดการขาย">ปิดการขาย</option>
                  </select>
                </Field>
              </div>
              <div className="divider" />
              <div className="card-head">
                <strong>สิทธิ์ที่จะได้รับ (อย่างน้อย 2 รายการ)</strong>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => setForm((f) => ({ ...f, benefits: [...f.benefits, { text: "", bold: false }] }))}
                >
                  + เพิ่มรายการ
                </button>
              </div>
              {form.benefits.map((b, idx) => (
                <div className="benefit-edit" key={idx}>
                  <input
                    value={b.text}
                    onChange={(e) => updateBenefit(idx, { text: e.target.value })}
                    placeholder={`สิทธิ์รายการที่ ${idx + 1}`}
                  />
                  <label className="check-inline">
                    <input
                      type="checkbox"
                      checked={b.bold}
                      onChange={(e) => updateBenefit(idx, { bold: e.target.checked })}
                    />
                    ตัวหนา
                  </label>
                  {form.benefits.length > 2 && (
                    <button
                      type="button"
                      className="btn btn-sm btn-danger-outline"
                      onClick={() => setForm((f) => ({ ...f, benefits: f.benefits.filter((_, i) => i !== idx) }))}
                      aria-label="ลบสิทธิ์"
                    >
                      <IconTrash size={14} />
                      ลบ
                    </button>
                  )}
                </div>
              ))}
              {clipboardBenefits.length > 0 && (
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => setForm((f) => ({ ...f, benefits: clipboardBenefits.map((b) => ({ ...b })) }))}
                >
                  วางสิทธิ์ที่คัดลอกไว้ ({clipboardBenefits.length} รายการ)
                </button>
              )}
              <div className="divider" />
              <label className="check-inline">
                <input
                  type="checkbox"
                  checked={form.isRecommended}
                  onChange={(e) => setForm({ ...form, isRecommended: e.target.checked })}
                />
                ตั้งเป็น «แพ็กเกจแนะนำ» (มีได้เพียง 1 แพ็กเกจ)
              </label>
              {error && <p className="alert err" role="alert">{error}</p>}
              <div className="actions-row">
                <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>
                  ยกเลิก
                </button>
                <button type="button" className="btn btn-primary" onClick={save}>
                  {modal.mode === "add" ? "ยืนยันเพิ่มและเปิดใช้งานทันที" : "บันทึกและเปิดใช้งาน"}
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
