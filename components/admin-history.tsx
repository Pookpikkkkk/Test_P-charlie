"use client";

import { useMemo, useState } from "react";
import { Badge, Card, Empty, Field, Modal, Toggle, statusTone } from "@/components/common";
import { IconEye, IconFileText, IconPlus, IconTrash } from "@/components/icons";
import { fmtBaht, fmtDateTime } from "@/lib/format";
import {
  ORDER_STATUS,
  STATIC_OPTIONS,
  formatInterestedCategories,
  type OrderRecord,
  type TicketHolder,
} from "@/lib/schema";
import { useApp } from "@/lib/store";

/* =========================================================
   6.5 ก. ประวัติคำสั่งซื้อ (Figma 572:1271)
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

  return (
    <>
      <div className="page-head">
        <div>
          <h1>ประวัติคำสั่งซื้อ</h1>
          <p>รายการคำสั่งซื้อทั้งหมดของลูกค้า ดูรายละเอียดและตรวจสอบสลิปได้ที่นี่</p>
        </div>
      </div>

      <div className="filter-bar">
        <input
          placeholder="ค้นหาเลขที่คำสั่งซื้อ / ชื่อผู้สั่งซื้อ"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">สถานะคำสั่งซื้อทั้งหมด</option>
          {Object.values(ORDER_STATUS).map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        {(query || status) && (
          <button type="button" className="btn btn-link" onClick={() => { setQuery(""); setStatus(""); }}>
            ล้างตัวกรอง
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <Empty>ไม่พบข้อมูลที่ค้นหา</Empty>
      ) : (
        <div className="table-surface">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>เลขที่คำสั่งซื้อ</th>
                  <th>ผู้สั่งซื้อ</th>
                  <th style={{ textAlign: "right" }}>ยอดรวม</th>
                  <th>วันที่สั่งซื้อ</th>
                  <th>สถานะ</th>
                  <th>จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => (
                  <tr key={o.id}>
                    <td><b>{o.orderNumber}</b></td>
                    <td>{o.buyer.firstName} {o.buyer.lastName}</td>
                    <td style={{ textAlign: "right" }}><b>{fmtBaht(o.totalAmount)}</b></td>
                    <td>{fmtDateTime(o.createdAtMs)}</td>
                    <td><Badge tone={statusTone(o.status)}>{o.status}</Badge></td>
                    <td>
                      <div className="row-actions">
                        {o.status === ORDER_STATUS.PAYMENT_REVIEW && (
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            onClick={() => onInspectProof(o.id)}
                          >
                            ตรวจสอบหลักฐาน
                          </button>
                        )}
                        <button
                          type="button"
                          className="icon-btn"
                          title="ดูรายละเอียด"
                          aria-label={`ดูรายละเอียด ${o.orderNumber}`}
                          onClick={() => setDetail(o)}
                        >
                          <IconEye size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {detail && (
        <Modal title={`รายละเอียดคำสั่งซื้อ ${detail.orderNumber}`} onClose={() => setDetail(null)}>
          <div style={{ marginBottom: "0.9rem" }}>
            <Badge tone={statusTone(detail.status)}>{detail.status}</Badge>
          </div>
          <div className="summary-inset" style={{ maxWidth: "none", margin: "0 0 1rem" }}>
            <div className="summary-inset-row"><span>เลขที่คำสั่งซื้อ</span><b>{detail.orderNumber}</b></div>
            <div className="summary-inset-row"><span>ผู้สั่งซื้อ</span><b>{detail.buyer.firstName} {detail.buyer.lastName}</b></div>
            <div className="summary-inset-row"><span>Email</span><b>{detail.buyer.email}</b></div>
            <div className="summary-inset-row"><span>เบอร์โทร</span><b>{detail.buyer.phone}</b></div>
            <div className="summary-inset-row"><span>ยอดรวม</span><b>{fmtBaht(detail.totalAmount)}</b></div>
            <div className="summary-inset-row"><span>วันที่สั่งซื้อ</span><b>{fmtDateTime(detail.createdAtMs)}</b></div>
            <div className="summary-inset-row">
              <span>แพ็กเกจ</span>
              <b>{detail.items.map((i) => `${i.packageName} × ${i.quantity}`).join(", ")}</b>
            </div>
            {detail.approvedAtMs && (
              <div className="summary-inset-row">
                <span>วันที่อนุมัติ / ออกตั๋ว</span>
                <b>{fmtDateTime(detail.approvedAtMs)}</b>
              </div>
            )}
          </div>
          <h3>ผู้ถือตั๋ว ({detail.ticketHolders.length} รายการ)</h3>
          <div className="scroll-tickets">
            <table>
              <thead>
                <tr><th>เลขที่ตั๋ว</th><th>ชื่อ-นามสกุล</th><th>Email</th><th>เบอร์โทร</th><th>ปีจบ</th></tr>
              </thead>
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
              <div style={{ marginTop: "1rem" }}>
                <h3>หลักฐานการชำระเงิน ({proofs.length} ครั้ง)</h3>
                {proofs.map((p) => (
                  <div className="proof-item" key={p.id}>
                    <IconFileText size={15} />
                    <span>{p.fileName} — {fmtDateTime(p.uploadedAtMs)}</span>
                    {p.reviewResult && (
                      <Badge tone={p.reviewResult === "อนุมัติ" ? "ok" : "err"}>{p.reviewResult}</Badge>
                    )}
                    {p.previewUrl && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={p.previewUrl} alt={p.fileName} className="proof-img" />
                    )}
                  </div>
                ))}
              </div>
            );
          })()}
          {detail.rejectionReason && (
            <div className="notice err"><b>เหตุผลการปฏิเสธ:</b> {detail.rejectionReason}</div>
          )}
          {detail.status === ORDER_STATUS.PAYMENT_REVIEW && (
            <div className="actions-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setDetail(null);
                  onInspectProof(detail.id);
                }}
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
      .sort((a, b) => (b.order.approvedAtMs ?? 0) - (a.order.approvedAtMs ?? 0));
  }, [state.orders, query, pkgFilter]);

  const packageNames = Array.from(new Set(state.packages.map((p) => p.name)));
  const dash = (v?: string) => (v && v.trim() ? v : "ไม่ได้ระบุ");

  return (
    <>
      <div className="page-head">
        <div>
          <h1>ประวัติตั๋วเข้างาน</h1>
          <p>เรียงวันที่ออกตั๋ว (วันที่แอดมินอนุมัติหลักฐาน) ล่าสุด → เก่าที่สุด</p>
        </div>
      </div>

      <div className="filter-bar">
        <input
          placeholder="ค้นหาเลขที่คำสั่งซื้อ / เลขที่ตั๋ว / ชื่อผู้ถือตั๋ว"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select value={pkgFilter} onChange={(e) => setPkgFilter(e.target.value)}>
          <option value="">ทุกแพ็กเกจ</option>
          {packageNames.map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
        {(query || pkgFilter) && (
          <button type="button" className="btn btn-link" onClick={() => { setQuery(""); setPkgFilter(""); }}>
            ล้างตัวกรอง
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <Empty>ไม่พบข้อมูลที่ค้นหา</Empty>
      ) : (
        <div className="table-surface">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>เลขที่ตั๋ว</th>
                  <th>เลขที่คำสั่งซื้อ</th>
                  <th>ชื่อผู้ถือตั๋ว</th>
                  <th>แพ็กเกจ</th>
                  <th>วันที่ออกตั๋ว</th>
                  <th>สถานะการจับคู่</th>
                  <th>จัดการ</th>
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
                        {profile ? (
                          <Badge tone={statusTone(profile.matchStatus)}>{profile.matchStatus}</Badge>
                        ) : (
                          <Badge tone="neutral">ยังไม่ได้กรอกข้อมูล</Badge>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="icon-btn"
                          title="ดูรายละเอียด"
                          aria-label={`ดูรายละเอียด ${holder.ticketNumber}`}
                          onClick={() => setDetail({ holder, order })}
                        >
                          <IconEye size={18} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {detail && (() => {
        const profile = state.businessProfiles.find((p) => p.ticketNumber === detail.holder.ticketNumber);
        return (
          <Modal title={`รายละเอียดตั๋ว ${detail.holder.ticketNumber}`} onClose={() => setDetail(null)}>
            <h3>รายละเอียดตั๋ว</h3>
            <div className="summary-inset" style={{ maxWidth: "none", margin: "0 0 1rem" }}>
              <div className="summary-inset-row"><span>เลขที่ตั๋ว</span><b>{detail.holder.ticketNumber}</b></div>
              <div className="summary-inset-row"><span>เลขที่คำสั่งซื้อ</span><b>{detail.order.orderNumber}</b></div>
              <div className="summary-inset-row"><span>ชื่อ-นามสกุล</span><b>{detail.holder.firstName} {detail.holder.lastName}</b></div>
              <div className="summary-inset-row"><span>Email</span><b>{detail.holder.email}</b></div>
              <div className="summary-inset-row"><span>เบอร์โทร</span><b>{detail.holder.phone}</b></div>
              <div className="summary-inset-row"><span>ปีที่จบการศึกษา</span><b>พ.ศ. {detail.holder.graduationYear}</b></div>
              <div className="summary-inset-row"><span>แพ็กเกจ</span><b>{detail.order.items.map((i) => i.packageName).join(", ")}</b></div>
              <div className="summary-inset-row"><span>วันที่ออกตั๋ว</span><b>{fmtDateTime(detail.order.approvedAtMs)}</b></div>
            </div>
            <h3>ข้อมูลคำสั่งซื้อ</h3>
            <p className="muted">
              ผู้สั่งซื้อ: {detail.order.buyer.firstName} {detail.order.buyer.lastName} ({detail.order.buyer.email} /{" "}
              {detail.order.buyer.phone}) · ยอดชำระ: <b>{fmtBaht(detail.order.totalAmount)}</b> · วันที่สั่งซื้อ:{" "}
              {fmtDateTime(detail.order.createdAtMs)}
            </p>
            <h3>ข้อมูลธุรกิจ</h3>
            {profile ? (
              <div className="summary-inset" style={{ maxWidth: "none", margin: 0 }}>
                <div className="summary-inset-row"><span>ชื่อธุรกิจ / แบรนด์</span><b>{dash(profile.businessName)}</b></div>
                <div className="summary-inset-row"><span>ตำแหน่งและบทบาท</span><b>{dash(profile.positionGroup)}</b></div>
                <div className="summary-inset-row"><span>ประเภทธุรกิจ</span><b>{dash(profile.businessCategory)}</b></div>
                <div className="summary-inset-row"><span>ขนาดบริษัท</span><b>{dash(profile.companySize)}</b></div>
                <div className="summary-inset-row"><span>ธุรกิจที่สนใจ</span><b>{formatInterestedCategories(profile.interestedCategories, profile.interestedOther).join(", ") || "ไม่ได้ระบุ"}</b></div>
                <div className="summary-inset-row"><span>ความต้องการทางธุรกิจ</span><b>{dash(profile.businessNeed)}</b></div>
                <div className="summary-inset-row"><span>วันที่ยืนยันจับคู่</span><b>{fmtDateTime(profile.matchedAtMs)}</b></div>
                <div className="summary-inset-row"><span>คู่ที่จับคู่</span><b>{(profile.matchedWithTicketNumbers ?? []).join(", ") || "-"}</b></div>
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
    <>
      <div className="page-head">
        <div>
          <h1>Master data</h1>
          <p>จัดการตัวเลือกหัวข้อ «ประเภทธุรกิจ» (ตำแหน่ง / ขนาดบริษัท / ความต้องการ / เหตุผลปฏิเสธ / ปีจบ เป็นค่าตายตัวในฟอร์ม)</p>
        </div>
      </div>

      <div className="table-surface" style={{ marginBottom: "1.25rem" }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ชื่อหัวข้อ</th>
                <th>จำนวนตัวเลือกทั้งหมด</th>
                <th>สถานะการใช้งาน</th>
                <th>จัดการ</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><b>{md.topic}</b></td>
                <td>
                  {md.options.length} ตัวเลือก ({md.options.filter((o) => o.isActive).length} เปิดใช้งาน)
                </td>
                <td>
                  <Badge tone={md.isActive ? "ok" : "neutral"}>
                    {md.isActive ? "เปิดใช้งาน" : "ปิดใช้งาน"}
                  </Badge>
                </td>
                <td>
                  <Toggle
                    checked={md.isActive}
                    onChange={() => actions.toggleMasterTopicActive()}
                    label={`สลับสถานะหัวข้อ ${md.topic}`}
                    text={md.isActive ? "เปิดหัวข้อ" : "ปิดหัวข้อ"}
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <Card
        title={`ตัวเลือกในหัวข้อ «${md.topic}»`}
        subtitle={
          md.isActive
            ? "หัวข้อเปิดอยู่ จึงเพิ่มหรือลบตัวเลือกไม่ได้ (ปิดสวิตช์หัวข้อด้านบนก่อนแก้ไข)"
            : "หัวข้อปิดอยู่ สามารถเพิ่ม ลบ และเปิด-ปิดตัวเลือกได้"
        }
      >
        <div className="option-list">
          {md.options.map((o) => (
            <div className="option-row" key={o.label}>
              <span style={{ fontWeight: 500 }}>{o.label}</span>
              <div className="row-actions">
                <Toggle
                  checked={o.isActive}
                  onChange={() => actions.toggleMasterCategoryActive(o.label)}
                  label={`สลับสถานะตัวเลือก ${o.label}`}
                  text={o.isActive ? "เปิด" : "ปิด"}
                />
                {!md.isActive && (
                  <button
                    type="button"
                    className="btn btn-sm btn-danger-outline"
                    onClick={() => actions.removeMasterCategory(o.label)}
                  >
                    <IconTrash size={14} />
                    ลบ
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {!md.isActive && (
          <div className="option-add">
            <Field label="เพิ่มตัวเลือกใหม่">
              <input
                value={newOption}
                onChange={(e) => setNewOption(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && add()}
                placeholder="ชื่อตัวเลือกประเภทธุรกิจ"
              />
            </Field>
            <button type="button" className="btn btn-primary" onClick={add}>
              <IconPlus size={16} />
              เพิ่มตัวเลือก
            </button>
            {error && <p className="alert err" role="alert">{error}</p>}
          </div>
        )}
      </Card>

      <Card title="ค่าตายตัวในฟอร์ม (ไม่ใช่ Master data)">
        <div className="detail-grid">
          <div><span>ตำแหน่งและบทบาท (5 กลุ่ม)</span><b>{STATIC_OPTIONS.positions.join(" · ")}</b></div>
          <div><span>ขนาดบริษัท (6 ช่วง)</span><b>{STATIC_OPTIONS.companySizes.join(" · ")}</b></div>
          <div><span>ความต้องการทางธุรกิจ (5 อย่าง)</span><b>{STATIC_OPTIONS.businessNeeds.join(" · ")}</b></div>
          <div><span>เหตุผลปฏิเสธการชำระเงิน (4 ข้อ)</span><b>{STATIC_OPTIONS.rejectionReasons.join(" · ")}</b></div>
          <div><span>ปีที่จบการศึกษา</span><b>ทุกปี พ.ศ. (Dropdown)</b></div>
        </div>
      </Card>
    </>
  );
}
