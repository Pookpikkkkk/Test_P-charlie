"use client";

import { useMemo, useState } from "react";
import { Badge, Card, Empty, Field, Modal, Toggle, statusTone } from "@/components/common";
import { fmtBaht, fmtDateTime } from "@/lib/format";
import {
  MATCH_STATUS,
  ORDER_STATUS,
  STATIC_OPTIONS,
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
    <Card title="เข้าสู่ระบบผู้ดูแล (Admin Login)" subtitle="Prototype: กรอกรหัสผ่านใดก็ได้ที่ไม่ว่าง">
      <div className="login-box">
        <Field label="รหัสผ่าน" required>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="••••••"
          />
        </Field>
        <button className="btn btn-primary" onClick={submit}>เข้าสู่ระบบ</button>
        {error && <p className="alert err">{error}</p>}
      </div>
    </Card>
  );
}

/* =========================================================
   6.1 ตรวจสอบหลักฐานการชำระเงิน (Q22a)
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
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  /** คิวเรียงจากเวลาที่กดยืนยันการชำระเงินนานที่สุด → ใหม่ที่สุด */
  const queue = useMemo(
    () =>
      state.orders
        .filter((o) => o.status === ORDER_STATUS.PAYMENT_REVIEW)
        .sort((a, b) => a.updatedAtMs - b.updatedAtMs),
    [state.orders],
  );

  const chosenId = focusOrderId ?? selectedId;
  const active = chosenId ? queue.find((o) => o.id === chosenId) ?? queue[0] : queue[0];

  function afterReview(msg: string) {
    setDoneMsg(msg);
    setError(null);
    setSelectedId(null);
    onClearFocus?.(); // เมื่อตรวจเสร็จ ระบบแสดงรายการถัดไปโดยอัตโนมัติ
  }

  function approve(order: OrderRecord) {
    actions.approvePayment(order.id);
    afterReview(`อนุมัติคำสั่งซื้อ ${order.orderNumber} แล้ว ออกเลขตั๋ว ${order.ticketHolders.length} ใบ และส่งอีเมลแจ้งผลเรียบร้อย`);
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

  return (
    <>
      {doneMsg && <div className="notice ok"><b>ดำเนินการสำเร็จ:</b> {doneMsg}</div>}
      <Card
        title="ตรวจสอบหลักฐานการชำระเงิน"
        subtitle={`คิวรอตรวจสอบ ${queue.length} รายการ (เรียงนานที่สุด → ใหม่ที่สุด / แสดงครั้งละไม่เกิน 5 รายการ) · ผลที่ยืนยันแล้วเปลี่ยนไม่ได้`}
      >
        {queue.length === 0 ? (
          <Empty>ไม่มีรายการรอตรวจสอบหลักฐานการชำระเงิน</Empty>
        ) : (
          <div className="scroll-list">
            {queue.slice(0, 5).map((o) => {
              const proof = state.proofs.find((p) => p.orderId === o.id);
              const isActive = active?.id === o.id;
              return (
                <div className={`queue-item ${isActive ? "active" : ""}`} key={o.id}>
                  <div className="card-head">
                    <div>
                      <b>{o.orderNumber}</b> — {o.buyer.firstName} {o.buyer.lastName}
                      <div className="muted">ยืนยันชำระเมื่อ {fmtDateTime(o.updatedAtMs)}</div>
                    </div>
                    <div>
                      <Badge tone={statusTone(o.status)}>{ORDER_STATUS.PAYMENT_REVIEW}</Badge>
                      <b className="amount">{fmtBaht(o.totalAmount)}</b>
                    </div>
                  </div>
                  <div className="summary-bar">
                    <span>รายการตั๋ว {o.ticketHolders.length} ใบ • หลักฐาน: {proof?.fileName ?? "-"}</span>
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={() => { onClearFocus?.(); setSelectedId(o.id); }}
                      disabled={isActive}
                    >
                      {isActive ? "กำลังตรวจสอบ" : "เลือกตรวจรายการนี้"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {active && (
        <Card
          title={`ตรวจสอบรายการ ${active.orderNumber}`}
          subtitle={`สถานะ: ${ORDER_STATUS.PAYMENT_REVIEW} · ปุ่มอนุมัติ/ปฏิเสธมีเฉพาะในหน้านี้ (Q22a)`}
        >
          <div className="pay-grid">
            <div>
              <h3>รายละเอียดคำสั่งซื้อ</h3>
              <div className="detail-grid">
                <div><span>เลขที่คำสั่งซื้อ</span><b>{active.orderNumber}</b></div>
                <div><span>ยอดที่ต้องชำระ</span><b>{fmtBaht(active.totalAmount)}</b></div>
                <div><span>ผู้สั่งซื้อ / ผู้ติดต่อ</span><b>{active.buyer.firstName} {active.buyer.lastName}</b></div>
                <div><span>Email</span><b>{active.buyer.email}</b></div>
                <div><span>เบอร์โทร</span><b>{active.buyer.phone}</b></div>
                <div><span>วันที่สั่งซื้อ</span><b>{fmtDateTime(active.createdAtMs)}</b></div>
              </div>
              <ul>
                {active.items.map((i) => <li key={i.packageId}>{i.packageName} × {i.quantity} ใบ = {fmtBaht(i.unitPrice * i.quantity)}</li>)}
              </ul>
              <h3>ตั๋วทั้งหมดในคำสั่งซื้อ ({active.ticketHolders.length} รายการ)</h3>
              <div className="scroll-tickets">
                <table>
                  <thead><tr><th>#</th><th>ชื่อ-นามสกุล</th><th>Email</th><th>เบอร์โทร</th><th>ปีจบ</th></tr></thead>
                  <tbody>
                    {active.ticketHolders.map((h, idx) => (
                      <tr key={idx}>
                        <td>{idx + 1}</td>
                        <td>{h.firstName} {h.lastName}</td>
                        <td>{h.email}</td>
                        <td>{h.phone}</td>
                        <td>{h.graduationYear}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div>
              <h3>หลักฐานการชำระเงิน</h3>
              {(() => {
                const proof = state.proofs.find((p) => p.orderId === active.id);
                if (!proof) return <Empty>ไม่พบไฟล์หลักฐาน</Empty>;
                return (
                  <div className="proof-box">
                    <div><b>ไฟล์:</b> {proof.fileName} ({(proof.sizeBytes / 1024).toFixed(0)} KB)</div>
                    <div><b>อัปโหลดเมื่อ:</b> {fmtDateTime(proof.uploadedAtMs)}</div>
                    {proof.previewUrl && /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={proof.previewUrl} alt={proof.fileName} className="proof-img" />}
                    {!proof.previewUrl && (
                      <div className="notice">ตัวอย่างหลักฐาน (ไฟล์ {proof.mimeType}) — พรีวิวแสดงได้เมื่ออัปโหลดไฟล์จริงผ่านหน้า Client</div>
                    )}
                  </div>
                );
              })()}
              <div className="divider" />
              <h3>บันทึกผลการตรวจสอบ</h3>
              <p className="muted">อนุมัติ → ออกเลขตั๋ว + ส่งอีเมลพร้อมเลขตั๋วทุกใบ / ปฏิเสธ → คืนโควต้าทันที + ส่งอีเมลแจ้งเหตุผล</p>
              <div className="actions-row">
                <button className="btn btn-primary" onClick={() => approve(active)}>✓ อนุมัติการชำระเงิน</button>
                <button
                  className="btn btn-danger"
                  onClick={() => { setRejectTarget(active); setReason(""); setError(null); }}
                >
                  ✕ ปฏิเสธการชำระเงิน
                </button>
              </div>
            </div>
          </div>
        </Card>
      )}

      {rejectTarget && (
        <Modal title={`ปฏิเสธการชำระเงิน — ${rejectTarget.orderNumber}`} onClose={() => setRejectTarget(null)}>
          <p>เลือกเหตุผลการปฏิเสธ 1 ข้อ (ระบบจะส่งอีเมลแจ้งผู้สั่งซื้อทันที และคืนโควต้าทันที)</p>
          <div className="radio-list">
            {REJECTION_REASONS.map((r) => (
              <label key={r} className={`radio-row ${reason === r ? "selected" : ""}`}>
                <input type="radio" name="rejectReason" checked={reason === r} onChange={() => setReason(r)} />
                {r}
              </label>
            ))}
          </div>
          {error && <p className="alert err">{error}</p>}
          <div className="actions-row">
            <button className="btn btn-ghost" onClick={() => setRejectTarget(null)}>ยกเลิก</button>
            <button className="btn btn-danger" onClick={confirmReject}>ยืนยันปฏิเสธ</button>
          </div>
        </Modal>
      )}
    </>
  );
}

/* =========================================================
   6.2 จับคู่ทางธุรกิจ (Q16, Q17, Q18a,b)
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
  // AND ก่อน ถ้าไม่มีค่อย OR (Q16)
  const andList = scored.filter((s) => s.andMatch);
  return andList.length > 0 ? andList : scored.filter((s) => s.reasons.length > 0);
}

export function AdminMatching({ onGoHistory }: { onGoHistory: () => void }) {
  const { state, actions } = useApp();
  const [picked, setPicked] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** แสดงทุกบัญชีที่รอ (Q17) เรียงรอนานที่สุด → ใหม่ที่สุด */
  const queue = useMemo(
    () =>
      state.businessProfiles
        .filter((p) => p.matchStatus === MATCH_STATUS.PENDING)
        .sort((a, b) => a.submittedAtMs - b.submittedAtMs),
    [state.businessProfiles],
  );
  const active = queue[0];
  const suggestions = useMemo(
    () => (active ? suggestCandidates(active, state.businessProfiles) : []),
    [active, state.businessProfiles],
  );
  const matchedCount = state.businessProfiles.filter((p) => p.matchStatus === MATCH_STATUS.MATCHED).length;

  function togglePick(id: string) {
    setPicked((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev; // สูงสุด 3 บัญชี (Q18a)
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
    setMsg(`ยืนยันการจับคู่ตั๋ว ${active.ticketNumber} กับ ${picked.length} บัญชีเรียบร้อยแล้ว ส่งอีเมลแจ้งทั้ง 2 ฝ่ายแล้ว และผลเปลี่ยนแปลงไม่ได้`);
    setPicked([]);
    setError(null);
  }

  const dash = (v?: string) => (v && v.trim() ? v : "ไม่ได้ระบุ");

  return (
    <>
      {msg && <div className="notice ok"><b>ดำเนินการสำเร็จ:</b> {msg}</div>}
      <Card
        title="คิวจับคู่ทางธุรกิจ"
        subtitle={`รอจับคู่ ${queue.length} บัญชี (แสดงทุกบัญชี / เรียงรอนานที่สุดก่อน) · จับคู่สำเร็จแล้ว ${matchedCount} บัญชี · แนะนำด้วย AND ก่อน ไม่มีค่อย OR`}
        right={<button className="btn btn-ghost" onClick={onGoHistory}>ดูประวัติการจับคู่ →</button>}
      >
        {queue.length === 0 ? (
          <Empty>ไม่มีบัญชีรอจับคู่ทางธุรกิจ</Empty>
        ) : (
          <div className="scroll-list">
            {queue.slice(0, 5).map((p) => (
              <div className="queue-item" key={p.id}>
                <div className="card-head">
                  <div>
                    <b>{p.ticketNumber}</b> — {p.holderSnapshot.firstName} {p.holderSnapshot.lastName}
                    <div className="muted">{dash(p.businessName)} • {dash(p.businessCategory)} • {dash(p.businessNeed)}</div>
                  </div>
                  <Badge tone="info">{MATCH_STATUS.PENDING}</Badge>
                </div>
              </div>
            ))}
            {queue.length > 5 && <p className="muted">เลื่อนเพื่อดูทั้งหมด {queue.length} บัญชี</p>}
          </div>
        )}
      </Card>

      {active && (
        <>
          <Card title={`ผู้ขอจับคู่: ${active.ticketNumber}`} subtitle={`ส่งข้อมูลเมื่อ ${fmtDateTime(active.submittedAtMs)} • รอนานที่สุดในคิว`}>
            <div className="detail-grid">
              <div><span>ชื่อ-นามสกุล</span><b>{active.holderSnapshot.firstName} {active.holderSnapshot.lastName}</b></div>
              <div><span>Email / เบอร์โทร</span><b>{active.holderSnapshot.email} / {active.holderSnapshot.phone}</b></div>
              <div><span>ชื่อธุรกิจ / แบนด์</span><b>{dash(active.businessName)}</b></div>
              <div><span>ตำแหน่งและบทบาท</span><b>{dash(active.positionGroup)}</b></div>
              <div><span>ประเภทธุรกิจ</span><b>{dash(active.businessCategory)}</b></div>
              <div><span>ขนาดบริษัท</span><b>{dash(active.companySize)}</b></div>
              <div><span>ธุรกิจที่สนใจ (≤3)</span><b>{active.interestedCategories.length ? active.interestedCategories.join(", ") : "ไม่ได้ระบุ"}</b></div>
              <div><span>ความต้องการทางธุรกิจ</span><b>{dash(active.businessNeed)}</b></div>
            </div>
          </Card>

          <Card
            title="ข้อมูลคู่ที่ระบบแนะนำ"
            subtitle={`จำนวนบัญชีที่ระบบแนะนำ ${suggestions.length} บัญชี • ข้อมูลที่ตรงกันจะแสดงสีเข้ม • เลือกได้ 1–3 บัญชี`}
          >
            {suggestions.length === 0 ? (
              <Empty>ไม่มีบัญชีที่ตรงตามเกณฑ์ในขณะนี้</Empty>
            ) : (
              <div className="suggest-grid">
                {suggestions.map(({ profile: c, andMatch, reasons, highlight }) => {
                  const checked = picked.includes(c.id);
                  return (
                    <div className={`suggest-card ${checked ? "selected" : ""}`} key={c.id}>
                      <div className="card-head">
                        <label className="check-inline">
                          <input type="checkbox" checked={checked} onChange={() => togglePick(c.id)} />
                          <b>{c.ticketNumber}</b> — {c.holderSnapshot.firstName} {c.holderSnapshot.lastName}
                        </label>
                        <Badge tone={andMatch ? "ok" : "info"}>{andMatch ? "ตรงทั้ง 2 เงื่อนไข (AND)" : "ตรงอย่างใดอย่างหนึ่ง (OR)"}</Badge>
                      </div>
                      <div className="muted">{reasons.join(" • ")}</div>
                      <div className="suggest-detail">
                        <div className={highlight.has("businessCategory") ? "hl" : ""}>
                          <span>ประเภทธุรกิจ:</span> <b>{dash(c.businessCategory)}</b>
                        </div>
                        <div><span>ชื่อธุรกิจ:</span> <b>{dash(c.businessName)}</b></div>
                        <div><span>ตำแหน่ง:</span> <b>{dash(c.positionGroup)}</b></div>
                        <div className={highlight.has("interestedCategories") ? "hl" : ""}>
                          <span>สนใจ:</span> <b>{c.interestedCategories.join(", ") || "ไม่ได้ระบุ"}</b>
                        </div>
                        <div className={highlight.has("businessNeed") ? "hl" : ""}>
                          <span>ความต้องการ:</span> <b>{dash(c.businessNeed)}</b>
                        </div>
                        <div className="muted">ผู้ถือตั๋ว: {c.holderSnapshot.email} • {c.holderSnapshot.phone}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {error && <p className="alert err">{error}</p>}
            <div className="actions-row">
              <span className="muted">เลือกแล้ว {picked.length}/3 บัญชี</span>
              <button className="btn btn-primary" onClick={confirm} disabled={picked.length === 0}>
                ยืนยันการจับคู่ (ส่งอีเมลทั้ง 2 ฝ่าย)
              </button>
            </div>
          </Card>
        </>
      )}
    </>
  );
}

/* =========================================================
   6.3 ประวัติการจับคู่ทางธุรกิจ (Collapse + ค้นหา + กรอง)
   ========================================================= */
export function AdminMatchHistory() {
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
    <Card
      title="ประวัติการจับคู่ทางธุรกิจ"
      subtitle={`แสดงเฉพาะบัญชีที่ยืนยันการจับคู่แล้ว ทั้งหมด ${matched.length} บัญชี (แบบย่อ/ขยาย)`}
    >
      <div className="filter-bar">
        <input
          placeholder="ค้นหาด้วยเลขที่ตั๋ว หรือชื่อผู้ถือตั๋ว"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">ทุกประเภทธุรกิจ</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {(query || category) && (
          <button className="btn btn-ghost" onClick={() => { setQuery(""); setCategory(""); }}>ล้างตัวกรอง</button>
        )}
      </div>

      {filtered.length === 0 ? (
        <Empty>ไม่พบข้อมูลที่ค้นหา</Empty>
      ) : (
        <div className="collapse-list">
          {filtered.map((p) => {
            const open = Boolean(expanded[p.id]);
            // ถ้า p จับคู่ >1 บัญชี → p คือผู้ขอจับคู่; มิฉะนั้นหาผู้ขอจับคู่ที่เลือก p
            const isRequester = (p.matchedWithTicketNumbers ?? []).length > 1;
            const requester = isRequester
              ? p
              : state.businessProfiles.find((x) => (x.matchedWithTicketNumbers ?? []).includes(p.ticketNumber));
            return (
              <div className="collapse-item" key={p.id}>
                <button className="collapse-head" onClick={() => setExpanded((e) => ({ ...e, [p.id]: !open }))}>
                  <span>{open ? "▾" : "▸"} <b>{p.ticketNumber}</b> — {p.holderSnapshot.firstName} {p.holderSnapshot.lastName}</span>
                  <span className="muted">{p.businessCategory || "ไม่ได้ระบุ"} • ยืนยันเมื่อ {fmtDateTime(p.matchedAtMs)} • จับคู่ {(p.matchedWithTicketNumbers ?? []).length} บัญชี</span>
                </button>
                {open && (
                  <div className="collapse-body">
                    <div className="detail-grid">
                      <div><span>เลขที่ตั๋วเข้างาน</span><b>{p.ticketNumber}</b></div>
                      <div><span>ผู้ถือตั๋ว</span><b>{p.holderSnapshot.firstName} {p.holderSnapshot.lastName}</b></div>
                      <div><span>ประเภทธุรกิจ</span><b>{p.businessCategory || "ไม่ได้ระบุ"}</b></div>
                      <div><span>เวลาที่ยืนยันการจับคู่</span><b>{fmtDateTime(p.matchedAtMs)}</b></div>
                      <div><span>จำนวนบัญชีที่จับคู่</span><b>{(p.matchedWithTicketNumbers ?? []).length} บัญชี</b></div>
                      <div><span>บัญชีผู้ขอจับคู่</span><b>{requester ? `${requester.ticketNumber} (${requester.holderSnapshot.firstName} ${requester.holderSnapshot.lastName})` : p.ticketNumber}</b></div>
                      <div><span>คู่ที่ถูกเลือก</span><b>{isRequester ? (p.matchedWithTicketNumbers ?? []).join(", ") : requester?.ticketNumber ?? p.ticketNumber}</b></div>
                    </div>
                    <h4>บัญชีที่ถูกเลือกจับคู่</h4>
                    <ul>
                      {(p.matchedWithTicketNumbers ?? []).map((num) => {
                        const mate = state.businessProfiles.find((x) => x.ticketNumber === num);
                        return <li key={num}>{num} — {mate ? `${mate.holderSnapshot.firstName} ${mate.holderSnapshot.lastName} / ${mate.businessName || "ไม่ได้ระบุ"} / ${mate.businessCategory || "ไม่ได้ระบุ"} / ${mate.businessNeed || "ไม่ได้ระบุ"}` : "ไม่พบข้อมูล"}</li>;
                      })}
                    </ul>
                    <Badge tone="ok">{MATCH_STATUS.MATCHED} (เปลี่ยนผลไม่ได้)</Badge>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

/* =========================================================
   6.4 จัดการแพ็กเกจตั๋วเข้างาน (Q24, Q25, Q27, Q29)
   ========================================================= */
const EMPTY_PKG: NewPackageInput = {
  name: "",
  pricePerTicket: 0,
  totalTickets: 0,
  benefits: [{ text: "", bold: false }, { text: "", bold: false }],
  isRecommended: false,
  saleStatus: "เปิดขาย",
};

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
      <Card
        title="จัดการแพ็กเกจตั๋วเข้างาน"
        subtitle="คงเหลือ = ทั้งหมด − ขายได้ · ตัดโควต้าตอน client กดยืนยันการชำระเงิน / คืนตอนปฏิเสธหรือยกเลิก · ปิดการใช้งาน → ไม่แสดงหน้า Client"
        right={<button className="btn btn-primary" onClick={openAdd}>+ เพิ่มแพ็กเกจ</button>}
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ชื่อแพ็กเกจ</th><th>ราคา/ใบ</th><th>ทั้งหมด</th><th>ขายได้</th><th>คงเหลือ</th>
                <th>สถานะการขาย</th><th>การใช้งาน</th><th>จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {state.packages.map((p) => (
                <tr key={p.id}>
                  <td><b>{p.name}</b> {p.isRecommended && <Badge tone="ok">แนะนำ</Badge>}</td>
                  <td>{fmtBaht(p.pricePerTicket)}</td>
                  <td>{p.totalTickets}</td>
                  <td>{p.soldCount}</td>
                  <td><b>{p.totalTickets - p.soldCount}</b></td>
                  <td>
                    <Toggle
                      checked={p.saleStatus === "เปิดขาย"}
                      onChange={() => actions.togglePackageSaleStatus(p.id)}
                      label={`สลับสถานะการขายของ ${p.name}`}
                      text={p.saleStatus}
                    />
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
                      <button className="btn btn-sm btn-ghost" onClick={() => setModal({ mode: "view", pkg: p })}>ดู</button>
                      {!p.isActive && (
                        <button className="btn btn-sm btn-primary" onClick={() => openEdit(p)}>แก้ไข</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted">ใช้สวิตช์ (Toggle) เพื่อเปิด/ปิดสถานะการขายและการใช้งานทันที · แพ็กเกจที่เปิดใช้งานอยู่ «ดูอย่างเดียว แก้ไม่ได้» · ต้องปิดใช้งานก่อนจึงแก้ไขได้ · ตั้ง «แพ็กเกจแนะนำ» ได้ 1 แพ็กเกจตอนเพิ่ม/แก้ไข</p>
      </Card>

      {modal && (
        <Modal
          title={
            modal.mode === "add" ? "เพิ่มแพ็กเกจตั๋วเข้างาน" :
            modal.mode === "view" ? `รายละเอียดแพ็กเกจ ${modal.pkg.name}` :
            `แก้ไขแพ็กเกจ ${modal.pkg.name} (ปิดใช้งานอยู่)`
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
                <div><span>สถานะการขาย</span><b>{modal.pkg.saleStatus}</b></div>
                <div><span>แพ็กเกจแนะนำ</span><b>{modal.pkg.isRecommended ? "ใช่" : "ไม่ใช่"}</b></div>
                <div><span>การใช้งาน</span><b>{modal.pkg.isActive ? "เปิดใช้งาน (แสดงหน้า Client)" : "ปิดใช้งาน"}</b></div>
              </div>
              <h3>สิทธิ์ที่จะได้รับ ({modal.pkg.benefits.length} รายการ)</h3>
              <ul className="benefits">
                {modal.pkg.benefits.map((b, i) => (
                  <li key={i} style={{ fontWeight: b.bold ? 700 : 400 }}>{b.bold ? "★ " : "• "}{b.text}</li>
                ))}
              </ul>
              <div className="actions-row">
                <button className="btn btn-ghost" onClick={() => setClipboardBenefits(modal.pkg.benefits.map((b) => ({ ...b })))}>
                  📋 คัดลอกสิทธิ์ทั้งหมดไปใช้ในแพ็กเกจใหม่
                </button>
                <button className="btn btn-primary" onClick={() => setModal(null)}>ปิด</button>
              </div>
            </>
          ) : (
            <>
              <div className="form-grid">
                <Field label="ชื่อแพ็กเกจ" required>
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="เช่น STANDARD" />
                </Field>
                <Field label="ราคาขายต่อใบ (บาท)" required>
                  <input type="number" min={0} value={form.pricePerTicket} onChange={(e) => setForm({ ...form, pricePerTicket: Number(e.target.value) })} />
                </Field>
                <Field label="จำนวนตั๋วทั้งหมด" required>
                  <input type="number" min={0} value={form.totalTickets} onChange={(e) => setForm({ ...form, totalTickets: Number(e.target.value) })} />
                </Field>
                <Field label="สถานะการขาย">
                  <select value={form.saleStatus} onChange={(e) => setForm({ ...form, saleStatus: e.target.value as "เปิดขาย" | "ปิดการขาย" })}>
                    <option value="เปิดขาย">เปิดขาย</option>
                    <option value="ปิดการขาย">ปิดการขาย</option>
                  </select>
                </Field>
              </div>
              <div className="divider" />
              <div className="card-head">
                <strong>สิทธิ์ที่จะได้รับ (อย่างน้อย 2 รายการ — พิมพ์อิสระ)</strong>
                <button className="btn btn-sm btn-ghost" onClick={() => setForm((f) => ({ ...f, benefits: [...f.benefits, { text: "", bold: false }] }))}>+ เพิ่มรายการ</button>
              </div>
              {form.benefits.map((b, idx) => (
                <div className="benefit-edit" key={idx}>
                  <input
                    value={b.text}
                    onChange={(e) => updateBenefit(idx, { text: e.target.value })}
                    placeholder={`สิทธิ์รายการที่ ${idx + 1}`}
                  />
                  <label className="check-inline">
                    <input type="checkbox" checked={b.bold} onChange={(e) => updateBenefit(idx, { bold: e.target.checked })} />
                    ตัวหนา (ไฮไลต์หน้า Client)
                  </label>
                  {form.benefits.length > 2 && (
                    <button className="btn btn-sm btn-ghost" onClick={() => setForm((f) => ({ ...f, benefits: f.benefits.filter((_, i) => i !== idx) }))}>✕</button>
                  )}
                </div>
              ))}
              {clipboardBenefits.length > 0 && (
                <button className="btn btn-sm btn-ghost" onClick={() => setForm((f) => ({ ...f, benefits: clipboardBenefits.map((b) => ({ ...b })) }))}>
                  📋 วางสิทธิ์ที่คัดลอกไว้ ({clipboardBenefits.length} รายการ)
                </button>
              )}
              <div className="divider" />
              <label className="check-inline">
                <input type="checkbox" checked={form.isRecommended} onChange={(e) => setForm({ ...form, isRecommended: e.target.checked })} />
                ตั้งเป็น «แพ็กเกจแนะนำ» (มีได้เพียง 1 แพ็กเกจ)
              </label>
              {error && <p className="alert err">{error}</p>}
              <div className="actions-row">
                <button className="btn btn-ghost" onClick={() => setModal(null)}>ยกเลิก</button>
                <button className="btn btn-primary" onClick={save}>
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
