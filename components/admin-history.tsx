"use client";

import { useMemo, useState } from "react";
import { Badge, Card, Empty, Field, Modal, Toggle, statusTone } from "@/components/common";
import { fmtBaht, fmtDateTime } from "@/lib/format";
import { MATCH_STATUS, ORDER_STATUS, STATIC_OPTIONS, type OrderRecord, type TicketHolder } from "@/lib/schema";
import { useApp } from "@/lib/store";

/* =========================================================
   6.5 ก. ประวัติคำสั่งซื้อ (Q22b, Q23)
   ========================================================= */
export function AdminOrderHistory({ onInspectProof }: { onInspectProof: (orderId: string) => void }) {
  const { state } = useApp();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [detail, setDetail] = useState<OrderRecord | null>(null);

  const filtered = useMemo(
    () =>
      state.orders
        .filter((o) => {
          const q = query.trim().toLowerCase();
          const name = `${o.buyer.firstName} ${o.buyer.lastName}`.toLowerCase();
          const matchQ = !q || o.orderNumber.toLowerCase().includes(q) || name.includes(q);
          return matchQ && (!status || o.status === status);
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs),
    [state.orders, query, status],
  );

  const dash = (v?: string) => (v && v.trim() ? v : "ไม่ได้ระบุ");

  return (
    <>
      <Card title="ประวัติคำสั่งซื้อ" subtitle="ค้นหาด้วยเลขคำสั่งซื้อ + ชื่อผู้สั่งซื้อ และกรองตามสถานะคำสั่งซื้อ (Q23)">
        <div className="filter-bar">
          <input
            placeholder="เลขคำสั่งซื้อ หรือชื่อผู้สั่งซื้อ"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">ทุกสถานะ</option>
            {Object.values(ORDER_STATUS).map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          {(query || status) && (
            <button className="btn btn-ghost" onClick={() => { setQuery(""); setStatus(""); }}>ล้างตัวกรอง</button>
          )}
        </div>
        {filtered.length === 0 ? (
          <Empty>ไม่พบข้อมูลที่ค้นหา</Empty>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>เลขที่คำสั่งซื้อ</th><th>ผู้สั่งซื้อ</th><th>ยอดรวม</th><th>วันที่สั่งซื้อ</th><th>สถานะ</th><th>จัดการ</th></tr>
              </thead>
              <tbody>
                {filtered.map((o) => (
                  <tr key={o.id}>
                    <td><b>{o.orderNumber}</b></td>
                    <td>{o.buyer.firstName} {o.buyer.lastName}</td>
                    <td>{fmtBaht(o.totalAmount)}</td>
                    <td>{fmtDateTime(o.createdAtMs)}</td>
                    <td><Badge tone={statusTone(o.status)}>{o.status}</Badge></td>
                    <td>
                      <div className="row-actions">
                        <button className="btn btn-sm btn-ghost" onClick={() => setDetail(o)}>ดูรายละเอียด</button>
                        {o.status === ORDER_STATUS.PAYMENT_REVIEW && (
                          <button className="btn btn-sm btn-primary" onClick={() => onInspectProof(o.id)}>
                            ตรวจสอบหลักฐาน
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {detail && (
        <Modal title={`รายละเอียดคำสั่งซื้อ ${detail.orderNumber}`} onClose={() => setDetail(null)}>
          <Badge tone={statusTone(detail.status)}>{detail.status}</Badge>
          <div className="detail-grid">
            <div><span>เลขที่คำสั่งซื้อ</span><b>{detail.orderNumber}</b></div>
            <div><span>ผู้สั่งซื้อ / ผู้ติดต่อ</span><b>{detail.buyer.firstName} {detail.buyer.lastName}</b></div>
            <div><span>Email</span><b>{detail.buyer.email}</b></div>
            <div><span>เบอร์โทร</span><b>{detail.buyer.phone}</b></div>
            <div><span>ยอดรวม</span><b>{fmtBaht(detail.totalAmount)}</b></div>
            <div><span>วันที่สั่งซื้อ</span><b>{fmtDateTime(detail.createdAtMs)}</b></div>
            <div><span>ชื่อแพ็กเกจ</span><b>{detail.items.map((i) => `${i.packageName} × ${i.quantity}`).join(", ")}</b></div>
            {detail.approvedAtMs && <div><span>วันที่อนุมัติ / ออกตั๋ว</span><b>{fmtDateTime(detail.approvedAtMs)}</b></div>}
          </div>
          <h3>ผู้ถือตั๋ว ({detail.ticketHolders.length} รายการ)</h3>
          <div className="scroll-tickets">
            <table>
              <thead><tr><th>เลขที่ตั๋ว</th><th>ชื่อ-นามสกุล</th><th>Email</th><th>เบอร์โทร</th><th>ปีจบ</th></tr></thead>
              <tbody>
                {detail.ticketHolders.map((h, idx) => (
                  <tr key={idx}>
                    <td>{h.ticketNumber ?? "-"}</td>
                    <td>{h.firstName} {h.lastName}</td>
                    <td>{h.email}</td>
                    <td>{h.phone}</td>
                    <td>{h.graduationYear}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(() => {
            const proofs = state.proofs.filter((p) => p.orderId === detail.id);
            if (proofs.length === 0) return null;
            return (
              <>
                <h3>หลักฐานการชำระเงิน / ประวัติการอัปโหลด ({proofs.length} ครั้ง)</h3>
                {proofs.map((p) => (
                  <div className="proof-item" key={p.id}>
                    📎 {p.fileName} — {fmtDateTime(p.uploadedAtMs)}
                    {p.reviewResult && <Badge tone={p.reviewResult === "อนุมัติ" ? "ok" : "err"}>{p.reviewResult}</Badge>}
                    {p.previewUrl && /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={p.previewUrl} alt={p.fileName} className="proof-img" />}
                  </div>
                ))}
              </>
            );
          })()}
          {detail.rejectionReason && (
            <div className="notice err"><b>เหตุผลการปฏิเสธ:</b> {detail.rejectionReason}</div>
          )}
          {detail.status === ORDER_STATUS.PAYMENT_REVIEW && (
            <div className="actions-row">
              <button
                className="btn btn-primary"
                onClick={() => { setDetail(null); onInspectProof(detail.id); }}
              >
                ตรวจสอบหลักฐาน →
              </button>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}

/* =========================================================
   6.5 ข. ประวัติตั๋วเข้างาน
   ========================================================= */
export function AdminTicketHistory() {
  const { state } = useApp();
  const [query, setQuery] = useState("");
  const [pkgFilter, setPkgFilter] = useState("");
  const [detail, setDetail] = useState<{ holder: TicketHolder; order: OrderRecord } | null>(null);

  const rows = useMemo(() => {
    const list: Array<{ holder: TicketHolder; order: OrderRecord }> = [];
    for (const o of state.orders) {
      if (o.status !== ORDER_STATUS.PAYMENT_APPROVED) continue;
      for (const h of o.ticketHolders) {
        if (h.ticketNumber) list.push({ holder: h, order: o });
      }
    }
    return list
      .filter(({ holder, order }) => {
        const q = query.trim().toLowerCase();
        const name = `${holder.firstName} ${holder.lastName}`.toLowerCase();
        const matchQ =
          !q ||
          holder.ticketNumber?.toLowerCase().includes(q) ||
          order.orderNumber.toLowerCase().includes(q) ||
          name.includes(q);
        const matchPkg = !pkgFilter || order.items.some((i) => i.packageName === pkgFilter);
        return matchQ && matchPkg;
      })
      // วันที่ออกตั๋ว = วันที่แอดมินอนุมัติ → เรียงล่าสุด → เก่าที่สุด
      .sort((a, b) => (b.order.approvedAtMs ?? 0) - (a.order.approvedAtMs ?? 0));
  }, [state.orders, query, pkgFilter]);

  const packageNames = Array.from(new Set(state.packages.map((p) => p.name)));
  const dash = (v?: string) => (v && v.trim() ? v : "ไม่ได้ระบุ");

  return (
    <>
      <Card
        title="ประวัติตั๋วเข้างาน"
        subtitle="เรียงวันที่ออกตั๋ว (วันที่แอดมินอนุมัติหลักฐาน) ล่าสุด → เก่าที่สุด · ดูรายละเอียดได้ทุกรายการ"
      >
        <div className="filter-bar">
          <input
            placeholder="เลขที่คำสั่งซื้อ / เลขที่ตั๋ว / ชื่อผู้ถือตั๋ว"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select value={pkgFilter} onChange={(e) => setPkgFilter(e.target.value)}>
            <option value="">ทุกแพ็กเกจ</option>
            {packageNames.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          {(query || pkgFilter) && (
            <button className="btn btn-ghost" onClick={() => { setQuery(""); setPkgFilter(""); }}>ล้างตัวกรอง</button>
          )}
        </div>
        {rows.length === 0 ? (
          <Empty>ไม่พบข้อมูลที่ค้นหา</Empty>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>เลขที่ตั๋ว</th><th>เลขที่คำสั่งซื้อ</th><th>ชื่อผู้ถือตั๋ว</th>
                  <th>แพ็กเกจ</th><th>วันที่ออกตั๋ว</th><th>สถานะการจับคู่</th><th>จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ holder, order }) => {
                  const profile = state.businessProfiles.find((p) => p.ticketNumber === holder.ticketNumber);
                  return (
                    <tr key={holder.ticketNumber}>
                      <td><b>{holder.ticketNumber}</b></td>
                      <td>{order.orderNumber}</td>
                      <td>{holder.firstName} {holder.lastName}</td>
                      <td>{order.items.map((i) => i.packageName).join(", ")}</td>
                      <td>{fmtDateTime(order.approvedAtMs)}</td>
                      <td>
                        {profile
                          ? <Badge tone={statusTone(profile.matchStatus)}>{profile.matchStatus}</Badge>
                          : <Badge tone="neutral">ยังไม่ได้กรอกข้อมูล</Badge>}
                      </td>
                      <td>
                        <button className="btn btn-sm btn-ghost" onClick={() => setDetail({ holder, order })}>ดูรายละเอียด</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {detail && (() => {
        const profile = state.businessProfiles.find((p) => p.ticketNumber === detail.holder.ticketNumber);
        return (
          <Modal title={`รายละเอียดตั๋ว ${detail.holder.ticketNumber}`} onClose={() => setDetail(null)}>
            <h3>รายละเอียดตั๋ว</h3>
            <div className="detail-grid">
              <div><span>เลขที่ตั๋ว</span><b>{detail.holder.ticketNumber}</b></div>
              <div><span>เลขที่คำสั่งซื้อ</span><b>{detail.order.orderNumber}</b></div>
              <div><span>ชื่อ-นามสกุล</span><b>{detail.holder.firstName} {detail.holder.lastName}</b></div>
              <div><span>Email</span><b>{detail.holder.email}</b></div>
              <div><span>เบอร์โทร</span><b>{detail.holder.phone}</b></div>
              <div><span>ปีที่จบการศึกษา</span><b>{detail.holder.graduationYear}</b></div>
              <div><span>แพ็กเกจ</span><b>{detail.order.items.map((i) => i.packageName).join(", ")}</b></div>
              <div><span>วันที่ออกตั๋ว</span><b>{fmtDateTime(detail.order.approvedAtMs)}</b></div>
              <div><span>สถานะการจับคู่</span><b>{profile ? profile.matchStatus : "ยังไม่ได้กรอกข้อมูล"}</b></div>
            </div>
            <h3>ข้อมูลคำสั่งซื้อ</h3>
            <p>
              ผู้สั่งซื้อ: {detail.order.buyer.firstName} {detail.order.buyer.lastName} ({detail.order.buyer.email} / {detail.order.buyer.phone})<br />
              ยอดชำระ: {fmtBaht(detail.order.totalAmount)} • วันที่สั่งซื้อ: {fmtDateTime(detail.order.createdAtMs)}
            </p>
            <h3>ข้อมูลธุรกิจ</h3>
            {profile ? (
              <div className="detail-grid">
                <div><span>ชื่อธุรกิจ / แบนด์</span><b>{dash(profile.businessName)}</b></div>
                <div><span>ตำแหน่งและบทบาท</span><b>{dash(profile.positionGroup)}</b></div>
                <div><span>ประเภทธุรกิจ</span><b>{dash(profile.businessCategory)}</b></div>
                <div><span>ขนาดบริษัท</span><b>{dash(profile.companySize)}</b></div>
                <div><span>ธุรกิจที่สนใจ</span><b>{profile.interestedCategories.join(", ") || "ไม่ได้ระบุ"}</b></div>
                <div><span>ความต้องการทางธุรกิจ</span><b>{dash(profile.businessNeed)}</b></div>
                <div><span>วันที่ยืนยันจับคู่</span><b>{fmtDateTime(profile.matchedAtMs)}</b></div>
                <div><span>คู่ที่จับคู่</span><b>{(profile.matchedWithTicketNumbers ?? []).join(", ") || "-"}</b></div>
              </div>
            ) : (
              <p className="muted">ผู้ถือตั๋วนี้ยังไม่ได้กรอกข้อมูลธุรกิจ</p>
            )}
          </Modal>
        );
      })()}
    </>
  );
}

/* =========================================================
   6.6 Master data — หัวข้อเดียว "ประเภทธุรกิจ" (Q26)
   ========================================================= */
export function AdminMasterData() {
  const { state, actions } = useApp();
  const [newOption, setNewOption] = useState("");
  const [error, setError] = useState<string | null>(null);
  const md = state.masterCategories;

  function add() {
    const err = actions.addMasterCategory(newOption);
    if (err) {
      setError(err);
      return;
    }
    setNewOption("");
    setError(null);
  }

  return (
    <Card
      title="Master data"
      subtitle="มีหัวข้อเดียว: «ประเภทธุรกิจ» · ตำแหน่ง / ขนาดบริษัท / ความต้องการ / เหตุผลปฏิเสธ / ปีจบ เป็นค่าตายตัวในฟอร์ม (Q26)"
    >
      <div className="table-wrap">
        <table>
          <thead><tr><th>ชื่อหัวข้อ</th><th>จำนวนตัวเลือกทั้งหมด</th><th>สถานะการใช้งาน</th><th>จัดการ</th></tr></thead>
          <tbody>
            <tr>
              <td><b>{md.topic}</b></td>
              <td>{md.options.length} ตัวเลือก ({md.options.filter((o) => o.isActive).length} เปิดใช้งาน)</td>
              <td><Badge tone={md.isActive ? "ok" : "neutral"}>{md.isActive ? "เปิดใช้งาน" : "ปิดใช้งาน"}</Badge></td>
              <td>
                <button className="btn btn-sm btn-ghost" onClick={() => actions.toggleMasterTopicActive()}>
                  {md.isActive ? "ปิดหัวข้อ" : "เปิดหัวข้อ"}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="divider" />
      <h3>ตัวเลือกในหัวข้อ «{md.topic}»</h3>
      <p className="muted">
        ปิดตัวเลือก → ฝั่ง Client เลือกรายการนั้นใหม่ไม่ได้ แต่ข้อมูลเดิมไม่ได้รับผลกระทบ ·
        {md.isActive ? "หัวข้อเปิดอยู่ จึงเพิ่ม/ลบตัวเลือกไม่ได้ (ปิดหัวข้อก่อนแก้ไข ตาม Q26)" : "หัวข้อปิดอยู่ สามารถเพิ่ม/ลบ/เปิด-ปิดตัวเลือกได้"}
      </p>
      <div className="option-list">
        {md.options.map((o) => (
          <div className="option-row" key={o.label}>
            <span>{o.label}</span>
            <div className="row-actions">
              <Badge tone={o.isActive ? "ok" : "neutral"}>{o.isActive ? "เปิด" : "ปิด"}</Badge>
              <button className="btn btn-sm btn-ghost" onClick={() => actions.toggleMasterCategoryActive(o.label)}>
                {o.isActive ? "ปิดใช้งาน" : "เปิดใช้งาน"}
              </button>
              {!md.isActive && (
                <button className="btn btn-sm btn-danger" onClick={() => actions.removeMasterCategory(o.label)}>ลบ</button>
              )}
            </div>
          </div>
        ))}
      </div>

      {!md.isActive && (
        <div className="option-add">
          <Field label="เพิ่มตัวเลือก">
            <input value={newOption} onChange={(e) => setNewOption(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="ชื่อตัวเลือกใหม่" />
          </Field>
          <button className="btn btn-primary" onClick={add}>+ เพิ่มตัวเลือก</button>
          {error && <p className="alert err">{error}</p>}
        </div>
      )}

      <div className="divider" />
      <h3>ค่าตายตัวในฟอร์ม (ไม่ใช่ Master data)</h3>
      <div className="detail-grid">
        <div><span>ตำแหน่งและบทบาท (5 กลุ่ม)</span><b>{STATIC_OPTIONS.positions.join(" | ")}</b></div>
        <div><span>ขนาดบริษัท (6 ช่วง)</span><b>{STATIC_OPTIONS.companySizes.join(" | ")}</b></div>
        <div><span>ความต้องการทางธุรกิจ (5 อย่าง)</span><b>{STATIC_OPTIONS.businessNeeds.join(" | ")}</b></div>
        <div><span>เหตุผลปฏิเสธการชำระเงิน (4 ข้อ)</span><b>{STATIC_OPTIONS.rejectionReasons.join(" | ")}</b></div>
        <div><span>ปีที่จบการศึกษา</span><b>ทุกปี พ.ศ. (Dropdown)</b></div>
      </div>
    </Card>
  );
}
